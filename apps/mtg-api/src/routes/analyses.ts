import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { CubeAnalysisRequestSchema, AnalysisDecisionSchema } from "@repo/mtg-domain";
import { z } from "zod";
import { getMtgDb } from "@repo/mtg-db";
import type { AppVariables } from "../types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const j = (v: unknown) => v as any;

export const analysesRouter = new Hono<{ Variables: AppVariables }>();
const db = () => getMtgDb();

// POST /v1/analyses/cube — submit async cube analysis
analysesRouter.post(
  "/cube",
  zValidator("json", CubeAnalysisRequestSchema),
  async (c) => {
    const body = c.req.valid("json");
    const clientId = c.get("clientId");
    const idempotencyKey = c.req.header("Idempotency-Key");

    // Create cube project and job
    const project = await db().cubeProject.create({
      data: {
        name: "Cube Analysis",
        clientId,
        cardList: body.card_list,
        cubeSize: body.cube_size,
        sections: j(body.sections ?? null),
        targetColors: body.target_colors ?? [],
        excludedColors: body.excluded_colors ?? [],
        budgetCeiling: body.budget_ceiling,
        totalBudgetCeiling: body.total_budget_ceiling,
        themeTags: body.theme_tags ?? [],
        lockedOracleIds: body.locked_card_oracle_ids ?? [],
        requiredOracleIds: body.required_card_oracle_ids ?? [],
        scoringProfile: j(body.scoring_profile),
      },
    });

    const analysis = await db().cubeAnalysis.create({
      data: {
        projectId: project.id,
        status: "PENDING",
        clientId,
        scoringProfile: j(body.scoring_profile ?? {}),
        componentVersions: {},
        externalReference: idempotencyKey,
      },
    });

    const job = await db().job.create({
      data: {
        type: "cube_optimize",
        status: "PENDING",
        payload: { analysisId: analysis.id, projectId: project.id },
        clientId,
        externalReference: idempotencyKey,
      },
    });

    await db().cubeAnalysis.update({
      where: { id: analysis.id },
      data: { jobId: job.id },
    });

    return c.json(
      {
        analysis_id: analysis.id,
        job_id: job.id,
        status: "PENDING",
        submitted_at: analysis.submittedAt.toISOString(),
      },
      202
    );
  }
);

// GET /v1/analyses/:analysisId
analysesRouter.get("/:analysisId", async (c) => {
  const { analysisId } = c.req.param();
  const analysis = await db().cubeAnalysis.findUnique({
    where: { id: analysisId },
    include: { _count: { select: { recommendations: true } } },
  });

  if (!analysis)
    return c.json({ code: "NOT_FOUND", message: `Analysis ${analysisId} not found` }, 404);

  return c.json({
    analysis_id: analysis.id,
    status: analysis.status,
    total_cards: 0,
    recommended_changes: analysis._count.recommendations,
    submitted_at: analysis.submittedAt.toISOString(),
    completed_at: analysis.completedAt?.toISOString() ?? null,
  });
});

// GET /v1/analyses/:analysisId/recommendations
analysesRouter.get("/:analysisId/recommendations", async (c) => {
  const { analysisId } = c.req.param();
  const page = parseInt(c.req.query("page") ?? "1", 10);
  const pageSize = Math.min(parseInt(c.req.query("page_size") ?? "20", 10), 100);
  const skip = (page - 1) * pageSize;

  const [recs, total] = await Promise.all([
    db().cubeRecommendationRecord.findMany({
      where: { analysisId },
      orderBy: [{ sourceOracleId: "asc" }, { rank: "asc" }],
      skip,
      take: pageSize,
    }),
    db().cubeRecommendationRecord.count({ where: { analysisId } }),
  ]);

  return c.json({
    items: recs,
    total,
    page,
    page_size: pageSize,
    has_next: skip + pageSize < total,
  });
});

// POST /v1/analyses/:analysisId/decisions
const decisionsBodySchema = z.object({
  decisions: z.array(AnalysisDecisionSchema),
});

analysesRouter.post(
  "/:analysisId/decisions",
  zValidator("json", decisionsBodySchema),
  async (c) => {
    const { analysisId } = c.req.param();
    const { decisions } = c.req.valid("json");

    let accepted = 0, rejected = 0, pinned = 0;

    for (const d of decisions) {
      await db().cubeRecommendationRecord.updateMany({
        where: { id: d.recommendation_id, analysisId },
        data: {
          decision: d.decision,
          decisionNote: d.note,
          decisionAt: new Date(),
        },
      });
      if (d.decision === "ACCEPTED") accepted++;
      else if (d.decision === "REJECTED") rejected++;
      else if (d.decision === "PINNED") pinned++;
    }

    return c.json({ accepted, rejected, pinned });
  }
);

// POST /v1/analyses/:analysisId/rerun
analysesRouter.post("/:analysisId/rerun", async (c) => {
  const { analysisId } = c.req.param();
  const clientId = c.get("clientId");

  const existing = await db().cubeAnalysis.findUnique({ where: { id: analysisId } });
  if (!existing)
    return c.json({ code: "NOT_FOUND", message: "Analysis not found" }, 404);

  const newAnalysis = await db().cubeAnalysis.create({
    data: {
      projectId: existing.projectId,
      status: "PENDING",
      clientId,
      scoringProfile: j(existing.scoringProfile),
      componentVersions: {},
    },
  });

  const job = await db().job.create({
    data: {
      type: "cube_optimize",
      status: "PENDING",
      payload: { analysisId: newAnalysis.id, projectId: existing.projectId },
      clientId,
    },
  });

  return c.json(
    {
      analysis_id: newAnalysis.id,
      job_id: job.id,
      status: "PENDING",
      submitted_at: newAnalysis.submittedAt.toISOString(),
    },
    202
  );
});
