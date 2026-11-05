import { Hono } from "hono";
import { getMtgDb } from "@repo/mtg-db";
import type { AppVariables } from "../types";

export const jobsRouter = new Hono<{ Variables: AppVariables }>();
const db = () => getMtgDb();

// GET /v1/jobs/:jobId
jobsRouter.get("/:jobId", async (c) => {
  const { jobId } = c.req.param();
  const job = await db().job.findUnique({ where: { id: jobId } });
  if (!job) return c.json({ code: "NOT_FOUND", message: `Job ${jobId} not found` }, 404);

  // For scryfall_sync jobs, include record counts from the sync record
  let syncStats: {
    new_cards: number;
    updated_cards: number;
    unchanged_cards: number;
    total_cards: number;
  } | null = null;

  if (job.type === "scryfall_sync") {
    const sync = await db().scryfallSync.findFirst({
      where: { status: { in: ["RUNNING", "COMPLETED"] } },
      orderBy: { startedAt: "desc" },
    });
    if (sync) {
      syncStats = {
        new_cards: sync.newCards,
        updated_cards: sync.updatedCards,
        unchanged_cards: sync.unchangedCards,
        total_cards: sync.newCards + sync.updatedCards + sync.unchangedCards,
      };
    }
  }

  return c.json({
    job_id: job.id,
    type: job.type,
    status: job.status,
    progress: job.progress,
    submitted_at: job.submittedAt.toISOString(),
    started_at: job.startedAt?.toISOString() ?? null,
    completed_at: job.completedAt?.toISOString() ?? null,
    error: job.errorMessage ?? null,
    result_ids: job.resultIds,
    client_id: job.clientId ?? null,
    external_reference: job.externalReference ?? null,
    sync_stats: syncStats,
  });
});

// GET /v1/jobs/:jobId/events — Server-Sent Events for job progress
jobsRouter.get("/:jobId/events", async (c) => {
  const { jobId } = c.req.param();

  const job = await db().job.findUnique({ where: { id: jobId } });
  if (!job) return c.json({ code: "NOT_FOUND", message: `Job ${jobId} not found` }, 404);

  // Return a basic SSE stream that sends current status
  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: object) => {
        controller.enqueue(
          new TextEncoder().encode(`data: ${JSON.stringify(data)}\n\n`)
        );
      };

      send({ event: "status", job_id: jobId, status: job.status, progress: job.progress });

      // Poll until terminal state
      let current = job;
      while (current.status === "PENDING" || current.status === "RUNNING") {
        await new Promise((r) => setTimeout(r, 2000));
        const updated = await db().job.findUnique({ where: { id: jobId } });
        if (!updated) break;
        current = updated;
        send({ event: "progress", job_id: jobId, status: updated.status, progress: updated.progress });
      }

      send({ event: "done", job_id: jobId, status: current.status });
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
});
