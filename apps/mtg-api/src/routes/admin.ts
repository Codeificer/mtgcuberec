import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { getMtgDb } from "@repo/mtg-db";
import type { AppVariables } from "../types";
import type { AnalysisJobType } from "@repo/mtg-types";

export const adminRouter = new Hono<{ Variables: AppVariables }>();
const db = () => getMtgDb();

// POST /v1/admin/sets/:setCode/ingest — enqueue set ingestion
adminRouter.post("/sets/:setCode/ingest", async (c) => {
  const { setCode } = c.req.param();
  const clientId = c.get("clientId");

  const job = await db().job.create({
    data: {
      type: "ingest_set",
      status: "PENDING",
      payload: { setCode: setCode.toUpperCase() },
      clientId,
    },
  });

  return c.json({ job_id: job.id, status: "PENDING" }, 202);
});

// POST /v1/admin/cards/reprocess — reprocess specific cards
adminRouter.post(
  "/cards/reprocess",
  zValidator(
    "json",
    z.object({ oracle_ids: z.array(z.string()).min(1), reason: z.string().optional() })
  ),
  async (c) => {
    const { oracle_ids, reason } = c.req.valid("json");
    const clientId = c.get("clientId");

    const job = await db().job.create({
      data: {
        type: "reprocess_cards",
        status: "PENDING",
        payload: { oracle_ids, reason },
        clientId,
      },
    });

    return c.json({ job_id: job.id, affected_count: oracle_ids.length }, 202);
  }
);

// POST /v1/admin/jobs/analyze-pair — enqueue a single analyze_pair job
adminRouter.post(
  "/jobs/analyze-pair",
  zValidator(
    "json",
    z.object({
      card_a_oracle_id: z.string().min(1),
      card_b_oracle_id: z.string().min(1),
    })
  ),
  async (c) => {
    const { card_a_oracle_id, card_b_oracle_id } = c.req.valid("json");
    const clientId = c.get("clientId");

    const job = await db().job.create({
      data: {
        type: "analyze_pair",
        status: "PENDING",
        payload: { card_a_oracle_id, card_b_oracle_id },
        clientId,
      },
    });

    return c.json({ job_id: job.id, status: "PENDING" }, 202);
  }
);

// POST /v1/admin/jobs/analyze-pairs — batch enqueue analyze_pair jobs
adminRouter.post(
  "/jobs/analyze-pairs",
  zValidator(
    "json",
    z.object({
      pairs: z.array(
        z.object({ card_a_oracle_id: z.string().min(1), card_b_oracle_id: z.string().min(1) })
      ).min(1).max(500),
    })
  ),
  async (c) => {
    const { pairs } = c.req.valid("json");
    const clientId = c.get("clientId");

    const jobs = await db().job.createMany({
      data: pairs.map((p) => ({
        type: "analyze_pair",
        status: "PENDING",
        payload: p,
        clientId: clientId ?? null,
      })),
      skipDuplicates: false,
    });

    return c.json({ submitted: jobs.count }, 202);
  }
);

// POST /v1/admin/rankings/recalculate — recompute affected rankings
adminRouter.post(
  "/rankings/recalculate",
  zValidator(
    "json",
    z.object({ oracle_ids: z.array(z.string()).optional(), scoring_version: z.string().optional() })
  ),
  async (c) => {
    const body = c.req.valid("json");
    const clientId = c.get("clientId");

    const job = await db().job.create({
      data: {
        type: "recalculate_rankings",
        status: "PENDING",
        payload: body,
        clientId,
      },
    });

    return c.json({ job_id: job.id }, 202);
  }
);

// POST /v1/admin/scryfall/sync — trigger Scryfall bulk data sync
adminRouter.post("/scryfall/sync", async (c) => {
  const clientId = c.get("clientId");

  const job = await db().job.create({
    data: {
      type: "scryfall_sync",
      status: "PENDING",
      payload: { bulkDataType: "oracle_cards" },
      clientId,
    },
  });

  return c.json({ job_id: job.id, status: "PENDING" }, 202);
});

// GET /v1/admin/scryfall/sync/:jobId/diff — view what changed in a sync
adminRouter.get("/scryfall/sync/:jobId/diff", async (c) => {
  const { jobId } = c.req.param();

  const job = await db().job.findUnique({ where: { id: jobId } });
  if (!job) return c.json({ code: "NOT_FOUND", message: "Job not found" }, 404);

  const changeLogs = await db().cardFieldChangeLog.findMany({
    where: { syncJobId: jobId },
    orderBy: { recordedAt: "desc" },
    take: 100,
  });

  return c.json({ job_id: jobId, changes: changeLogs });
});

import {
  listReplacementModifierStrategies,
  listReplacementScoringStrategies,
} from "@repo/mtg-scoring";

// GET /v1/admin/scoring/strategies — list registered scoring strategies
adminRouter.get("/scoring/strategies", async (c) => {
  const items = listReplacementScoringStrategies();
  const modifier_items = listReplacementModifierStrategies();
  return c.json({ items, modifier_items });
});

// GET /v1/admin/scoring/versions — list scoring versions
adminRouter.get("/scoring/versions", async (c) => {
  const versions = await db().scoringVersion.findMany({
    orderBy: { createdAt: "desc" },
  });
  return c.json(versions);
});

// POST /v1/admin/scoring/versions/:versionId/activate — publish a scoring version
adminRouter.post("/scoring/versions/:versionId/activate", async (c) => {
  const { versionId } = c.req.param();

  await db().scoringVersion.updateMany({
    where: { isActive: true },
    data: { isActive: false },
  });

  const updated = await db().scoringVersion.update({
    where: { id: versionId },
    data: { isActive: true, publishedAt: new Date() },
  });

  return c.json(updated);
});

// GET /v1/admin/review/queue — fetch open review items
adminRouter.get("/review/queue", async (c) => {
  const page = parseInt(c.req.query("page") ?? "1", 10);
  const pageSize = Math.min(parseInt(c.req.query("page_size") ?? "20", 10), 50);
  const skip = (page - 1) * pageSize;
  const itemType = c.req.query("type");

  const where: Record<string, unknown> = { status: "OPEN" };
  if (itemType) where["itemType"] = itemType;

  const [items, total] = await Promise.all([
    db().reviewItem.findMany({
      where,
      orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
      skip,
      take: pageSize,
    }),
    db().reviewItem.count({ where }),
  ]);

  return c.json({
    items,
    total,
    page,
    page_size: pageSize,
    has_next: skip + pageSize < total,
  });
});


// GET /v1/admin/jobs — list recent jobs for the admin dashboard feed
adminRouter.get("/jobs", async (c) => {
  const limit = Math.min(parseInt(c.req.query("limit") ?? "50", 10), 200);
  const type = c.req.query("type"); // optional filter by job type
  const status = c.req.query("status"); // optional filter by status

  const where: Record<string, unknown> = {};
  if (type) where["type"] = type;
  if (status) where["status"] = status;

  const jobs = await db().job.findMany({
    where,
    orderBy: { submittedAt: "desc" },
    take: limit,
    select: {
      id: true,
      type: true,
      status: true,
      progress: true,
      submittedAt: true,
      startedAt: true,
      completedAt: true,
      errorMessage: true,
      clientId: true,
    },
  });

  return c.json({
    jobs: jobs.map((j) => ({
      job_id: j.id,
      type: j.type,
      status: j.status,
      progress: j.progress,
      submitted_at: j.submittedAt.toISOString(),
      started_at: j.startedAt?.toISOString() ?? null,
      completed_at: j.completedAt?.toISOString() ?? null,
      error: j.errorMessage ?? null,
      client_id: j.clientId ?? null,
    })),
    total: jobs.length,
  });
});

// GET /v1/admin/dashboard — pipeline stats for the admin dashboard
adminRouter.get("/dashboard", async (c) => {
  const JOB_TYPES = ["parse_card", "embed_card", "analyze_pair", "recalculate_rankings"] as const satisfies readonly AnalysisJobType[];

  const [jobRows, cardCount, reviewCount, scoringVersions] = await Promise.all([
    db().$queryRaw<Array<{ type: string; status: string; count: bigint }>>`
      SELECT type, status, COUNT(*) as count
      FROM jobs
      WHERE type = ANY(${JOB_TYPES as unknown as string[]})
      GROUP BY type, status
    `,
    db().card.count(),
    db().reviewItem.count({ where: { status: "OPEN" } }),
    db().scoringVersion.findFirst({ where: { isActive: true } }),
  ]);

  // Build per-type counts
  const pipeline: Record<string, { pending: number; running: number; completed: number; failed: number }> = {};
  for (const type of JOB_TYPES) {
    pipeline[type] = { pending: 0, running: 0, completed: 0, failed: 0 };
  }
  for (const row of jobRows) {
    if (pipeline[row.type]) {
      const key = row.status.toLowerCase() as keyof typeof pipeline[string];
      if (key in pipeline[row.type]) {
        pipeline[row.type][key] = Number(row.count);
      }
    }
  }

  return c.json({
    total_cards: cardCount,
    review_queue_open: reviewCount,
    scoring_version: scoringVersions?.version ?? null,
    pipeline,
  });
});


// POST /v1/admin/review/:itemId/resolve — submit a human review decision
adminRouter.post(
  "/review/:itemId/resolve",
  zValidator(
    "json",
    z.object({
      decision: z.enum(["CONFIRMED", "CHANGED", "NOT_UPGRADE", "UNSURE"]),
      new_classification: z.string().optional(),
      disagreement_reason: z.string().optional(),
      notes: z.string().optional(),
    })
  ),
  async (c) => {
    const { itemId } = c.req.param();
    const body = c.req.valid("json");
    const reviewerId = c.get("clientId");

    const item = await db().reviewItem.findUnique({ where: { id: itemId } });
    if (!item) return c.json({ code: "NOT_FOUND", message: "Review item not found" }, 404);

    const review = await db().humanReview.create({
      data: {
        reviewItemId: itemId,
        reviewerId,
        decision: body.decision,
        newClassification: body.new_classification,
        disagreementReason: body.disagreement_reason,
        notes: body.notes,
      },
    });

    await db().reviewItem.update({
      where: { id: itemId },
      data: { status: "RESOLVED", resolvedAt: new Date() },
    });

    return c.json(review);
  }
);

// GET /v1/clients/:clientId/usage
adminRouter.get("/clients/:clientId/usage", async (c) => {
  const { clientId } = c.req.param();

  const jobCount = await db().job.count({ where: { clientId } });
  const analysisCount = await db().cubeAnalysis.count({ where: { clientId } });

  return c.json({ client_id: clientId, job_count: jobCount, analysis_count: analysisCount });
});

// ── Webhook subscriptions (§15.5) ─────────────────────────────────────────────

// POST /v1/webhooks — register a webhook subscription
adminRouter.post(
  "/webhooks",
  zValidator(
    "json",
    z.object({
      url: z.string().url(),
      event_types: z.array(z.string()).min(1),
      secret: z.string().min(16),
    })
  ),
  async (c) => {
    const { url, event_types, secret } = c.req.valid("json");
    const clientId = c.get("clientId");

    const { createHash } = await import("crypto");
    const secretHash = createHash("sha256").update(secret).digest("hex");

    const sub = await db().webhookSubscription.create({
      data: { clientId, url, eventTypes: event_types, secretHash },
    });

    return c.json({ id: sub.id, url: sub.url, event_types: sub.eventTypes }, 201);
  }
);

// GET /v1/webhooks — list subscriptions for authenticated client
adminRouter.get("/webhooks", async (c) => {
  const clientId = c.get("clientId");
  const subs = await db().webhookSubscription.findMany({
    where: { clientId, isActive: true },
    select: { id: true, url: true, eventTypes: true, isActive: true, createdAt: true },
  });
  return c.json(subs);
});

// DELETE /v1/webhooks/:id — deactivate a subscription
adminRouter.delete("/webhooks/:id", async (c) => {
  const { id } = c.req.param();
  const clientId = c.get("clientId");

  await db().webhookSubscription.updateMany({
    where: { id, clientId },
    data: { isActive: false },
  });

  return c.json({ deactivated: true });
});
