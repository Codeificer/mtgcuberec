/**
 * MTG Analysis Worker — entry point
 *
 * This process runs independently from the API and core-rec.
 * It polls the jobs table and dispatches work to specialized processors.
 *
 * Job types:
 *   scryfall_sync          — fetch + diff Scryfall bulk data
 *   ingest_set             — enqueue parse jobs for a specific set
 *   parse_card             — deterministic semantic parse + queue embed
 *   embed_card             — generate embedding + ANN candidate retrieval + queue pairs
 *   analyze_pair           — compute atomic dimensions + directional edges
 *   recalculate_rankings   — recompute edge scores from stored pair data (no re-parse)
 *   cube_optimize          — run cube analysis with runtime context
 *   reprocess_cards        — re-parse specific cards (targeted reprocessing)
 *   new_card_impact        — reverse-impact: find existing cards impacted by a new card
 *
 * Scoring and modifier registries are loaded when this process starts.
 */

import { logError } from "./error-log"; // must be first — patches console.error before Prisma loads
import { getMtgDb } from "@repo/mtg-db";
import type { AnalysisJobType } from "@repo/mtg-types";
import { scryfallSyncProcessor } from "./processors/scryfall-sync";
import { setIngestionProcessor } from "./processors/set-ingestion";
import { cardParseProcessor } from "./processors/card-parse";
import { embedCardProcessor } from "./processors/embed-card";
import { pairAnalysisProcessor } from "./processors/pair-analysis";
import { rankingProcessor } from "./processors/ranking";
import { cubeOptimizeProcessor } from "./processors/cube-optimize";
import { newCardImpactProcessor } from "./processors/new-card-impact";
import { fireWebhook } from "./webhook-dispatcher";

const db = getMtgDb();

const POLL_INTERVAL_MS = parseInt(
  process.env.WORKER_POLL_INTERVAL_MS ?? "500",
  10,
);
const CONCURRENCY = parseInt(process.env.WORKER_CONCURRENCY ?? "50", 10);
const RECONNECT_MAX_ATTEMPTS = parseInt(
  process.env.WORKER_RECONNECT_MAX_ATTEMPTS ?? "20",
  10,
);
const RECONNECT_BASE_MS = parseInt(
  process.env.WORKER_RECONNECT_BASE_MS ?? "2000",
  10,
);
const LOG_LINES = parseInt(process.env.WORKER_LOG_LINES ?? "40", 10);

/**
 * How often (ms) to scan for FAILED jobs and requeue them.
 * Set to 0 to disable auto-retry entirely.
 * Override via WORKER_RETRY_INTERVAL_MS env var.
 */
const RETRY_INTERVAL_MS = parseInt(
  process.env.WORKER_RETRY_INTERVAL_MS ?? "60000",
  10,
);

/**
 * Job types that must NEVER be auto-retried.
 * Override via WORKER_NO_RETRY_TYPES env var as a comma-separated list.
 */
const NO_RETRY_TYPES: Set<string> = new Set(
  (process.env.WORKER_NO_RETRY_TYPES ?? "scryfall_sync")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
);

// ── Circular terminal log ─────────────────────────────────────────────────────
// Keeps only the last LOG_LINES lines in memory and redraws in-place,
// so the terminal buffer never grows unboundedly during long runs.
const logBuffer: string[] = [];
let logRedrawScheduled = false;

function workerLog(line: string): void {
  logBuffer.push(`${new Date().toISOString().slice(11, 23)}  ${line}`);
  if (logBuffer.length > LOG_LINES) logBuffer.shift();
  if (!logRedrawScheduled) {
    logRedrawScheduled = true;
    setImmediate(flushLog);
  }
}

function flushLog(): void {
  logRedrawScheduled = false;
  // Move cursor to top-left and clear to end-of-screen (works in any ANSI terminal)
  process.stdout.write("\x1B[H\x1B[J");
  process.stdout.write(logBuffer.join("\n") + "\n");
}

type JobProcessor = (jobId: string, payload: unknown) => Promise<void>;

import {
  evaluationRunProcessor,
  evaluationPrepareProcessor,
} from "./processors/evaluation-run";

const PROCESSORS: Partial<Record<AnalysisJobType, JobProcessor>> = {
  scryfall_sync: scryfallSyncProcessor,
  ingest_set: setIngestionProcessor,
  parse_card: cardParseProcessor,
  embed_card: embedCardProcessor,
  analyze_pair: pairAnalysisProcessor,
  recalculate_rankings: rankingProcessor,
  cube_optimize: cubeOptimizeProcessor,
  reprocess_cards: cardParseProcessor,
  new_card_impact: newCardImpactProcessor,
  evaluation_run: evaluationRunProcessor,
  evaluation_prepare: evaluationPrepareProcessor,
};

/**
 * Slot reservation table — guaranteed minimum concurrent slots per job type.
 *
 * Pipeline stages must all make progress simultaneously. Without reservations,
 * a flood of parse_card jobs starves embed_card indefinitely because the poll
 * query is ordered by submittedAt and parse jobs are always older.
 *
 * Reserved slots are filled first each poll tick. Remaining (flex) slots go to
 * the oldest PENDING job of any type — so spare capacity is never wasted.
 *
 * Total reserved slots must be < CONCURRENCY so flex slots always exist.
 * Override via WORKER_SLOT_RESERVATIONS env var as JSON, e.g.:
 *   WORKER_SLOT_RESERVATIONS='{"embed_card":4,"analyze_pair":4,"parse_card":6}'
 */
const DEFAULT_SLOT_RESERVATIONS: Record<string, number> = {
  scryfall_sync: 1,
  parse_card: 2,
  new_card_impact: 1,
  embed_card: 2,
  analyze_pair: 38, // bulk of the work — saturate DB write throughput
  recalculate_rankings: 1,
  cube_optimize: 1,
  evaluation_run: 2,
  evaluation_prepare: 1,
};

const SLOT_RESERVATIONS: Record<string, number> = process.env
  .WORKER_SLOT_RESERVATIONS
  ? JSON.parse(process.env.WORKER_SLOT_RESERVATIONS)
  : DEFAULT_SLOT_RESERVATIONS;

/**
 * Hard cap on how many jobs of a given type may run simultaneously.
 *
 * Unlike slot reservations (which guarantee a minimum), this is a ceiling.
 * Jobs that would exceed the cap are simply skipped in the dispatch loop —
 * they stay PENDING and will be picked up once a running slot frees.
 *
 * recalculate_rankings scans the entire pairAnalysis table; running more than
 * one concurrently multiplies heap usage linearly and OOMs the process.
 * Override via WORKER_MAX_CONCURRENCY_BY_TYPE env var as JSON.
 */
// recalculate_rankings jobs are scoped to a specific oracle_ids list — they are NOT
// full-table scans. However, all jobs write to replacement_edges via INSERT … ON CONFLICT,
// and running too many concurrently causes row-lock storms on that table.
// 50 concurrent writers balances throughput vs contention with the larger batch size.
// Override via WORKER_MAX_CONCURRENCY_BY_TYPE if you see lock waits return.
const DEFAULT_MAX_CONCURRENCY_BY_TYPE: Record<string, number> = {
  recalculate_rankings: 50,
  evaluation_run: 2,
  evaluation_prepare: 1,
};

const MAX_CONCURRENCY_BY_TYPE: Record<string, number> = process.env
  .WORKER_MAX_CONCURRENCY_BY_TYPE
  ? JSON.parse(process.env.WORKER_MAX_CONCURRENCY_BY_TYPE)
  : DEFAULT_MAX_CONCURRENCY_BY_TYPE;

// Per-type running counts so we know how many reserved slots are already filled
const runningByType: Record<string, number> = {};
let running = 0;
/** True while a reconnect loop is in progress — poll ticks are skipped. */
let reconnecting = false;

/**
 * Pending job counts per type, refreshed each poll tick.
 * Used to skip reserved-slot queries for types with no work queued,
 * and to redistribute freed slots to types that do have work.
 */
const pendingCountByType: Record<string, number> = {};

/** How many more of this type can start given its reservation and current count. */
function reservedSlotsAvailable(type: string): number {
  // If this type has no pending work, its reserved slots are freed for others.
  if ((pendingCountByType[type] ?? 1) === 0) return 0;
  const reserved = SLOT_RESERVATIONS[type] ?? 0;
  const current = runningByType[type] ?? 0;
  return Math.max(0, reserved - current);
}

/**
 * Refresh pending counts for all reserved types in a single query.
 * Called once per poll tick before slot calculation so the counts are fresh.
 */
async function refreshPendingCounts(): Promise<void> {
  const types = Object.keys(SLOT_RESERVATIONS);
  const rows = await db.job.groupBy({
    by: ["type"],
    where: { status: "PENDING", type: { in: types } },
    _count: { _all: true },
  });
  // Zero out all first, then fill in what came back
  for (const type of types) pendingCountByType[type] = 0;
  for (const row of rows) pendingCountByType[row.type] = row._count._all;
}

async function pollAndProcess(): Promise<void> {
  if (running >= CONCURRENCY) return;
  if (reconnecting) return; // a reconnect loop is already running — skip this tick

  try {
    await pollAndProcessInner();
  } catch (err) {
    if (isConnectionError(err)) {
      triggerReconnect();
    } else {
      logError({ level: "error", msg: "Poll tick threw unexpectedly", err });
    }
  }
}

async function pollAndProcessInner(): Promise<void> {
  const available = CONCURRENCY - running;

  // Refresh pending counts once per tick so slot redistribution is accurate
  await refreshPendingCounts();

  // ── Phase 1: fill reserved slots ────────────────────────────────────────────
  // For each type that has unfilled reserved slots AND pending work, fetch jobs.
  // Types with no pending work return 0 from reservedSlotsAvailable() so their
  // slots flow naturally into the flex pool below.
  const reservedJobs: Array<{ id: string; type: string; payload: unknown }> =
    [];

  for (const [type] of Object.entries(SLOT_RESERVATIONS)) {
    const needed = Math.min(
      reservedSlotsAvailable(type),
      available - reservedJobs.length,
    );
    if (needed <= 0) continue;

    const jobs = await db.job.findMany({
      where: { status: "PENDING", type },
      // Interactive validation runs should not sit behind an older bulk batch.
      // Other pipeline work remains FIFO.
      orderBy: { submittedAt: type === "evaluation_run" ? "desc" : "asc" },
      take: needed,
      select: { id: true, type: true, payload: true },
    });
    reservedJobs.push(...jobs);
  }

  // ── Phase 2: fill remaining flex slots with oldest pending (any type) ───────
  const flexAvailable = available - reservedJobs.length;
  const reservedIds = reservedJobs.map((j) => j.id);
  const reservedCountsByType = reservedJobs.reduce<Record<string, number>>(
    (counts, job) => {
      counts[job.type] = (counts[job.type] ?? 0) + 1;
      return counts;
    },
    {},
  );
  const saturatedTypes = Object.entries(MAX_CONCURRENCY_BY_TYPE)
    .filter(
      ([type, maximum]) =>
        (runningByType[type] ?? 0) + (reservedCountsByType[type] ?? 0) >=
        maximum,
    )
    .map(([type]) => type);

  const flexJobs =
    flexAvailable > 0
      ? await db.job.findMany({
          where: {
            status: "PENDING",
            id: reservedIds.length > 0 ? { notIn: reservedIds } : undefined,
            type:
              saturatedTypes.length > 0 ? { notIn: saturatedTypes } : undefined,
          },
          orderBy: { submittedAt: "asc" },
          take: flexAvailable,
          select: { id: true, type: true, payload: true },
        })
      : [];

  // ── Deduplicate (a reserved job could appear in flex if not filtered) ───────
  const seen = new Set<string>();
  const allJobs = [...reservedJobs, ...flexJobs].filter((j) => {
    if (seen.has(j.id)) return false;
    seen.add(j.id);
    return true;
  });

  for (const job of allJobs) {
    const processor = PROCESSORS[job.type as AnalysisJobType];
    if (!processor) {
      logError({
        level: "warn",
        msg: `Unknown job type: ${job.type}`,
        jobId: job.id,
        jobType: job.type,
      });
      await db.job.update({
        where: { id: job.id },
        data: {
          status: "FAILED",
          errorMessage: `Unknown job type: ${job.type}`,
        },
      });
      continue;
    }

    // Enforce hard concurrency cap for types that carry large memory footprints
    const maxForType = MAX_CONCURRENCY_BY_TYPE[job.type];
    if (
      maxForType !== undefined &&
      (runningByType[job.type] ?? 0) >= maxForType
    ) {
      continue; // leave PENDING — will be retried next poll tick
    }

    running++;
    runningByType[job.type] = (runningByType[job.type] ?? 0) + 1;
    processJob(job.id, job.type, job.payload as unknown, processor).finally(
      () => {
        running--;
        runningByType[job.type] = Math.max(
          0,
          (runningByType[job.type] ?? 1) - 1,
        );
      },
    );
  }
}

/**
 * Reconnect with exponential backoff.
 *
 * Keeps retrying until the DB accepts connections or RECONNECT_MAX_ATTEMPTS
 * is exhausted. Sets `reconnecting = true` for the duration so poll ticks
 * are skipped rather than piling up.
 *
 * Returns true on success, false if all attempts failed.
 */
async function reconnectDb(): Promise<boolean> {
  if (reconnecting) return false; // already looping — don't start a second loop
  reconnecting = true;
  logError({
    level: "warn",
    msg: `DB connection lost — starting reconnect loop (max ${RECONNECT_MAX_ATTEMPTS} attempts)`,
  });

  try {
    await db.$disconnect();
  } catch {
    // ignore disconnect errors — the connection is already gone
  }

  for (let attempt = 1; attempt <= RECONNECT_MAX_ATTEMPTS; attempt++) {
    const delayMs = Math.min(RECONNECT_BASE_MS * 2 ** (attempt - 1), 60_000);
    console.log(
      `[Worker] Reconnect attempt ${attempt}/${RECONNECT_MAX_ATTEMPTS} (waiting ${delayMs}ms)...`,
    );
    await sleep(delayMs);

    try {
      await db.$connect();
      // Verify the connection is actually usable (DB may accept TCP but still be in recovery)
      await db.$queryRaw`SELECT 1`;
      console.log(`[Worker] DB reconnected on attempt ${attempt}.`);

      // Reset any jobs that were RUNNING when the connection was lost —
      // they never got a chance to mark themselves COMPLETED or FAILED.
      await rescueOrphanedJobs();

      reconnecting = false;
      return true;
    } catch {
      // Swallow per-attempt errors — Prisma already emits prisma:error lines
      // for each failed connect attempt, which the error-log interceptor captures.
      // We only log to the error file if the entire loop exhausts.
      try {
        await db.$disconnect();
      } catch {
        /* ignore */
      }
    }
  }

  logError({
    level: "error",
    msg: `DB reconnect failed after ${RECONNECT_MAX_ATTEMPTS} attempts — giving up`,
  });
  reconnecting = false;
  return false;
}

/**
 * Reset RUNNING jobs back to PENDING so they are retried after a DB restart.
 * These are jobs that were mid-flight when the connection was lost and never
 * had a chance to write a terminal state.
 */
async function rescueOrphanedJobs(): Promise<void> {
  try {
    const result = await db.job.updateMany({
      where: { status: "RUNNING" },
      data: {
        status: "PENDING",
        errorMessage: "Worker lost DB connection mid-job — requeued",
      },
    });
    if (result.count > 0) {
      logError({
        level: "warn",
        msg: `Rescued ${result.count} orphaned RUNNING jobs → PENDING`,
      });
    }
  } catch (e) {
    logError({ level: "error", msg: "Failed to rescue orphaned jobs", err: e });
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isConnectionError(err: unknown): boolean {
  const code = (err as { code?: string })?.code;
  const msg = err instanceof Error ? err.message : String(err);
  return (
    code === "P1017" || // server closed the connection mid-session
    code === "P1001" || // can't reach database server (DB down / not started)
    code === "P2024" || // connection pool timeout — pool exhausted
    msg.includes("Server has closed the connection") ||
    msg.includes("Can't reach database server") ||
    msg.includes("Connection refused") ||
    msg.includes(
      "Timed out fetching a new connection from the connection pool",
    ) ||
    msg.includes("the database system is not yet accepting connections") ||
    msg.includes("the database system is in recovery mode") ||
    msg.includes("the database system is starting up") ||
    msg.includes("the database system is shutting down")
  );
}

async function processJob(
  jobId: string,
  type: string,
  payload: unknown,
  processor: JobProcessor,
): Promise<void> {
  workerLog(`[Worker] Starting job ${jobId} (${type})`);

  // Mark job RUNNING
  try {
    await db.job.update({
      where: { id: jobId },
      data: { status: "RUNNING", startedAt: new Date() },
    });
  } catch (startErr) {
    if (isConnectionError(startErr)) {
      // Don't log — job will be requeued and may succeed on retry.
      triggerReconnect();
      return;
    }
    throw startErr;
  }

  try {
    await processor(jobId, payload);

    await db.job.update({
      where: { id: jobId },
      data: { status: "COMPLETED", completedAt: new Date(), progress: 100 },
    });

    // Fire webhook events for job-type-specific completion signals (§15.5)
    if (type === "scryfall_sync") {
      fireWebhook("set.ingestion.completed", { job_id: jobId });
    } else if (type === "cube_optimize") {
      const jobRecord = await db.job.findUnique({
        where: { id: jobId },
        select: { payload: true },
      });
      const p = jobRecord?.payload as { analysisId?: string } | null;
      if (p?.analysisId) {
        fireWebhook("analysis.completed", {
          analysis_id: p.analysisId,
          job_id: jobId,
        });
      }
    } else if (type === "recalculate_rankings") {
      fireWebhook("card.rankings.updated", { job_id: jobId });
    }

    workerLog(`[Worker] Completed job ${jobId} (${type})`);
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    // Strip null bytes — PostgreSQL rejects \0 in text columns
    const msg = rawMsg.replace(/\0/g, "").slice(0, 2000);

    if (isConnectionError(err)) {
      // Don't log as an error — the job will be requeued by rescueOrphanedJobs()
      // and if it succeeds on retry there is nothing to report.
      triggerReconnect();
      return;
    }

    logError({ level: "error", msg: `Job failed`, jobId, jobType: type, err });

    try {
      const current = await db.job.findUnique({ where: { id: jobId } });
      if (current && current.retryCount < current.maxRetries) {
        await db.job.update({
          where: { id: jobId },
          data: {
            status: "PENDING",
            retryCount: { increment: 1 },
            errorMessage: msg,
          },
        });
      } else {
        const completedAt = new Date();
        await db.job.update({
          where: { id: jobId },
          data: { status: "FAILED", errorMessage: msg, completedAt },
        });

        if (type === "evaluation_run") {
          const runId =
            payload && typeof payload === "object" && "runId" in payload
              ? String((payload as { runId: unknown }).runId)
              : null;
          if (runId) {
            await db.$transaction([
              db.evaluationRun.updateMany({
                where: { id: runId, status: { not: "COMPLETED" } },
                data: {
                  status: "FAILED",
                  errorMessage: msg,
                  completedAt,
                },
              }),
              db.evaluationVariantResult.updateMany({
                where: {
                  runId,
                  status: { in: ["PENDING", "RUNNING"] },
                },
                data: {
                  status: "FAILED",
                  errorMessage: msg,
                  completedAt,
                },
              }),
            ]);
          }
        }
      }
    } catch (updateErr) {
      logError({
        level: "error",
        msg: "Could not update job state after failure",
        jobId,
        jobType: type,
        err: updateErr,
      });
    }
  }
}

/** Fire-and-forget: start the reconnect loop if one isn't already running. */
function triggerReconnect(): void {
  if (!reconnecting) {
    reconnectDb().catch((e) =>
      logError({
        level: "error",
        msg: "Reconnect loop threw unexpectedly",
        err: e,
      }),
    );
  }
}

// ── Auto-retry loop ───────────────────────────────────────────────────────────

/**
 * Requeue FAILED jobs so they get another attempt.
 *
 * Only requeues jobs that have not yet exhausted their maxRetries budget —
 * jobs at maxRetries stay FAILED so they surface in monitoring.
 *
 * Types in NO_RETRY_TYPES are never touched (default: scryfall_sync).
 */
async function requeueFailedJobs(): Promise<void> {
  if (reconnecting) return;
  try {
    // Use raw SQL to compare retryCount < maxRetries (two columns — Prisma
    // updateMany can't express a column-to-column comparison in `where`).
    const result = await db.$executeRaw`
      UPDATE jobs
      SET    status = 'PENDING', "errorMessage" = NULL
      WHERE  status = 'FAILED'
        AND  type != ALL(${[...NO_RETRY_TYPES]}::text[])
        AND  "retryCount" < "maxRetries"
    `;
    const count = result as unknown as number;
    if (count > 0) {
      workerLog(`[Worker] Auto-retried ${count} FAILED jobs`);
    }
  } catch (err) {
    logError({ level: "warn", msg: "Auto-retry sweep failed", err });
  }
}

// ── Main loop ─────────────────────────────────────────────────────────────────

workerLog(
  `[Worker] MTG Analysis Worker starting (concurrency=${CONCURRENCY}, poll=${POLL_INTERVAL_MS}ms)`,
);
workerLog(`[Worker] Slot reservations: ${JSON.stringify(SLOT_RESERVATIONS)}`);
workerLog(
  `[Worker] Auto-retry interval: ${RETRY_INTERVAL_MS}ms, no-retry types: ${[...NO_RETRY_TYPES].join(", ")}`,
);

// On startup, wait for the DB to be reachable before rescuing orphaned jobs
// and starting the poll loop. If the DB is down at launch, reconnectDb() will
// retry with backoff rather than crashing immediately.
async function startup(): Promise<void> {
  try {
    await db.$connect();
    await db.$queryRaw`SELECT 1`;
  } catch {
    workerLog(
      "[Worker] DB not reachable at startup — waiting for connection...",
    );
    const ok = await reconnectDb();
    if (!ok) {
      logError({
        level: "error",
        msg: "Could not connect to DB at startup — exiting",
      });
      process.exit(1);
    }
  }
  await rescueOrphanedJobs();
  setInterval(() => {
    pollAndProcess();
  }, POLL_INTERVAL_MS);
  if (RETRY_INTERVAL_MS > 0) {
    setInterval(() => {
      requeueFailedJobs();
    }, RETRY_INTERVAL_MS);
  }
}

startup().catch((e) => {
  logError({ level: "error", msg: "Startup threw unexpectedly", err: e });
  process.exit(1);
});

// Graceful shutdown
process.on("SIGTERM", async () => {
  workerLog("[Worker] Received SIGTERM, shutting down...");
  await db.$disconnect();
  process.exit(0);
});
