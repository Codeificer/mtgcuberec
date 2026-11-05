/**
 * Video Render Worker — Entry Point
 *
 * This worker polls the core-rec database for VideoRender records
 * in PENDING status and processes them using FFmpeg.
 *
 * Architecture notes:
 *   - Uses core-rec's DATABASE_URL (not MTG_DATABASE_URL)
 *   - Polls every POLL_INTERVAL_MS (default: 2000)
 *   - Respects VIDEO_RENDER_CONCURRENCY (default: 2)
 *   - Each render runs with a timeout (VIDEO_RENDER_TIMEOUT_MS, default: 120s)
 *   - Failed renders preserve error info and can be retried
 *   - Temp files are always cleaned up
 *
 * Environment variables:
 *   DATABASE_URL                    — core-rec database connection
 *   VIDEO_RENDER_CONCURRENCY        — max parallel renders (default: 2)
 *   VIDEO_RENDER_TIMEOUT_MS         — per-render timeout (default: 120000)
 *   VIDEO_RENDER_TEMP_PATH          — temp dir for in-progress frames
 *   VIDEO_RENDER_OUTPUT_PATH        — local output before upload
 *   FFMPEG_PATH                     — ffmpeg binary path (default: "ffmpeg")
 *   R2_BUCKET / R2_ENDPOINT / etc.  — storage config (same as core-rec)
 *   WORKER_POLL_INTERVAL_MS         — poll interval (default: 2000)
 */

import * as path from "path";
import * as os from "os";
import * as fs from "fs";
import { getCoreDb } from "@repo/core-db";
import { renderVideoComposition } from "./renderer";

// ─── Config ───────────────────────────────────────────────────────────────────

const POLL_INTERVAL_MS = parseInt(
  process.env.WORKER_POLL_INTERVAL_MS ?? "2000",
  10
);
const CONCURRENCY = parseInt(
  process.env.VIDEO_RENDER_CONCURRENCY ?? "2",
  10
);
const LOG_LINES = parseInt(process.env.WORKER_LOG_LINES ?? "30", 10);

// ─── Database ─────────────────────────────────────────────────────────────────

const db = getCoreDb();

// ─── Circular Terminal Log ────────────────────────────────────────────────────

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
  process.stdout.write("\x1B[H\x1B[J");
  process.stdout.write(logBuffer.join("\n") + "\n");
}

// ─── State ────────────────────────────────────────────────────────────────────

let running = 0;
const runningRenderIds = new Set<string>();

// ─── Job Lifecycle ────────────────────────────────────────────────────────────

async function claimRender(): Promise<{
  id: string;
  compositionId: string;
  composition: Record<string, unknown>;
} | null> {
  // Atomic claim: find PENDING render not already claimed, set to RUNNING
  return db.$transaction(async (tx) => {
    const render = await tx.videoRender.findFirst({
      where: {
        status: "PENDING",
        id: { notIn: Array.from(runningRenderIds) },
      },
      orderBy: { createdAt: "asc" },
      include: {
        composition: {
          select: { compositionJson: true, id: true },
        },
      },
    });

    if (!render) return null;

    await tx.videoRender.update({
      where: { id: render.id },
      data: {
        status: "RUNNING",
        startedAt: new Date(),
        progressStage: "queued",
        progressPct: 0,
      },
    });

    return {
      id: render.id,
      compositionId: render.compositionId,
      composition: render.composition.compositionJson as Record<string, unknown>,
    };
  });
}

async function updateProgress(
  renderId: string,
  stage: string,
  pct: number
): Promise<void> {
  try {
    await db.videoRender.update({
      where: { id: renderId },
      data: {
        progressStage: stage,
        progressPct: Math.min(100, Math.max(0, Math.round(pct))),
      },
    });
  } catch {
    // Non-fatal — progress updates are best-effort
  }
}

async function markCompleted(
  renderId: string,
  result: {
    outputUrl: string;
    outputKey: string;
    fileSizeBytes: number;
    durationSeconds: number;
  }
): Promise<void> {
  await db.videoRender.update({
    where: { id: renderId },
    data: {
      status: "COMPLETED",
      outputUrl: result.outputUrl,
      outputKey: result.outputKey,
      fileSizeBytes: result.fileSizeBytes,
      durationSeconds: result.durationSeconds,
      progressStage: "completed",
      progressPct: 100,
      completedAt: new Date(),
    },
  });
}

async function markFailed(
  renderId: string,
  userMessage: string,
  devDetails: string
): Promise<void> {
  await db.videoRender.update({
    where: { id: renderId },
    data: {
      status: "FAILED",
      errorMessage: userMessage,
      errorDetails: devDetails.slice(0, 10000), // truncate very long FFmpeg output
      progressStage: "failed",
      completedAt: new Date(),
    },
  });
}

// ─── Process a Single Render ──────────────────────────────────────────────────

async function processRender(renderId: string, composition: Record<string, unknown>): Promise<void> {
  runningRenderIds.add(renderId);
  running++;

  workerLog(`[render:${renderId}] starting`);

  try {
    const result = await renderVideoComposition(
      renderId,
      composition,
      db,
      async (stage: string, pct: number) => {
        workerLog(`[render:${renderId}] ${stage} ${pct}%`);
        await updateProgress(renderId, stage, pct);
      }
    );

    await markCompleted(renderId, result);
    workerLog(
      `[render:${renderId}] completed — ${result.fileSizeBytes} bytes, ${result.durationSeconds.toFixed(1)}s`
    );
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    const devDetails = err instanceof Error ? (err.stack ?? errMsg) : errMsg;

    workerLog(`[render:${renderId}] FAILED: ${errMsg}`);

    // Produce a user-friendly error message
    let userMessage = "Video generation failed. Please try again.";
    if (errMsg.includes("image")) {
      userMessage =
        "Video generation failed because one or more card images could not be loaded.";
    } else if (errMsg.includes("ffmpeg") || errMsg.includes("FFmpeg")) {
      userMessage = "Video encoding failed. Please try again.";
    } else if (errMsg.includes("timeout")) {
      userMessage =
        "Video generation timed out. Your video is too long or complex.";
    } else if (errMsg.includes("validation") || errMsg.includes("composition")) {
      userMessage = "The video composition is invalid. Please edit and try again.";
    }

    await markFailed(renderId, userMessage, devDetails);
  } finally {
    runningRenderIds.delete(renderId);
    running--;
  }
}

// ─── Main Poll Loop ───────────────────────────────────────────────────────────

async function pollAndProcess(): Promise<void> {
  if (running >= CONCURRENCY) return;

  const available = CONCURRENCY - running;

  for (let i = 0; i < available; i++) {
    try {
      const job = await claimRender();
      if (!job) break;

      // Run asynchronously — don't await (allows parallel renders up to CONCURRENCY)
      void processRender(job.id, job.composition);
    } catch (err) {
      workerLog(`[poll] error claiming render: ${String(err)}`);
      break;
    }
  }
}

// ─── Orphan Recovery ──────────────────────────────────────────────────────────
//
// On startup, any RUNNING renders that were abandoned by a previous process
// are reset to PENDING so they can be retried.

async function recoverOrphanedRenders(): Promise<void> {
  const count = await db.videoRender.updateMany({
    where: { status: "RUNNING" },
    data: {
      status: "PENDING",
      progressStage: "queued",
      progressPct: 0,
      startedAt: null,
    },
  });

  if (count.count > 0) {
    workerLog(`[startup] recovered ${count.count} orphaned render(s) → PENDING`);
  }
}

// ─── Periodic Temp Cleanup ────────────────────────────────────────────────────
//
// Clean up any stale temp directories from previous crashes.

async function cleanupStaleTempDirs(): Promise<void> {
  const tempBase =
    process.env.VIDEO_RENDER_TEMP_PATH ?? path.join(os.tmpdir(), "mtg-video-renders");
  if (!fs.existsSync(tempBase)) return;

  const cutoff = Date.now() - 24 * 60 * 60 * 1000; // older than 24h

  try {
    const entries = fs.readdirSync(tempBase);
    for (const entry of entries) {
      const entryPath = path.join(tempBase, entry);
      const stat = fs.statSync(entryPath);
      if (stat.isDirectory() && stat.mtimeMs < cutoff) {
        fs.rmSync(entryPath, { recursive: true, force: true });
        workerLog(`[cleanup] removed stale temp dir: ${entry}`);
      }
    }
  } catch {
    // Best-effort
  }
}

// ─── Entry Point ─────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  workerLog(`[startup] video-render-worker starting (concurrency=${CONCURRENCY})`);

  await recoverOrphanedRenders();
  await cleanupStaleTempDirs();

  workerLog(`[startup] polling every ${POLL_INTERVAL_MS}ms`);

  setInterval(() => {
    void pollAndProcess().catch((err) => {
      workerLog(`[poll] unexpected error: ${String(err)}`);
    });
  }, POLL_INTERVAL_MS);

  // Also run immediately
  void pollAndProcess();

  // Cleanup stale temp dirs once per hour
  setInterval(() => void cleanupStaleTempDirs(), 60 * 60 * 1000);
}

main().catch((err) => {
  console.error("[fatal]", err);
  process.exit(1);
});
