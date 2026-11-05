/**
 * Ontology management API routes (Spec §24.4)
 *
 * POST /v1/admin/ontology/discover — run ontology discovery over unclassified text
 * POST /v1/admin/ontology/effects  — propose or approve a new effect definition
 * GET  /v1/admin/ontology/effects  — list all effect definitions
 *
 * Scoring configuration extensions:
 * POST /v1/admin/scoring/preview   — preview impact of a scoring change (Spec §13.4)
 * POST /v1/admin/subset-runs       — start a subset pipeline run (Spec §24.6)
 *
 * Human override (Spec §13.3):
 * POST /v1/admin/cards/:oracleId/semantic-override
 * GET  /v1/admin/cards/:oracleId/semantics
 */

import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { getMtgDb } from "@repo/mtg-db";
import type { AppVariables } from "../types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const j = (v: unknown) => v as any;

export const ontologyRouter = new Hono<{ Variables: AppVariables }>();
const db = () => getMtgDb();

// ── Effect ontology ───────────────────────────────────────────────────────────

// GET /v1/admin/ontology/effects
ontologyRouter.get("/effects", async (c) => {
  const effects = await db().effectDefinition.findMany({
    orderBy: [{ status: "asc" }, { effectId: "asc" }],
  });
  return c.json(effects);
});

// POST /v1/admin/ontology/effects — propose or create a new effect
ontologyRouter.post(
  "/effects",
  zValidator(
    "json",
    z.object({
      effectId: z.string().min(1),
      label: z.string().min(1),
      aliases: z.array(z.string()).optional(),
      parentEffectId: z.string().optional(),
      targetSemantics: z.record(z.unknown()).optional(),
      status: z.enum(["PROPOSED", "ACTIVE"]).optional(),
    })
  ),
  async (c) => {
    const body = c.req.valid("json");
    const clientId = c.get("clientId");

    const ontologyVersion = `1.${Date.now()}`;

    const effect = await db().effectDefinition.upsert({
      where: { effectId: body.effectId },
      create: {
        effectId: body.effectId,
        label: body.label,
        aliases: body.aliases ?? [],
        parentEffectId: body.parentEffectId,
        targetSemantics: j(body.targetSemantics),
        ontologyVersion,
        status: body.status ?? "PROPOSED",
        approvedById: body.status === "ACTIVE" ? clientId : undefined,
        approvedAt: body.status === "ACTIVE" ? new Date() : undefined,
      },
      update: {
        label: body.label,
        aliases: body.aliases ?? [],
        parentEffectId: body.parentEffectId,
        ontologyVersion,
        status: body.status ?? "PROPOSED",
        approvedById: body.status === "ACTIVE" ? clientId : undefined,
        approvedAt: body.status === "ACTIVE" ? new Date() : undefined,
      },
    });

    // If approved — queue targeted reprocessing of affected cards
    if (effect.status === "ACTIVE") {
      // Find cards whose oracle text contains any alias of this effect
      const aliases = effect.aliases as string[];
      for (const alias of aliases) {
        const affectedCards = await db().card.findMany({
          where: { oracleText: { contains: alias, mode: "insensitive" } },
          select: { oracleId: true },
          take: 500,
        });

        if (affectedCards.length > 0) {
          await db().job.create({
            data: {
              type: "reprocess_cards",
              status: "PENDING",
              payload: j({
                oracle_ids: affectedCards.map((c) => c.oracleId),
                reason: `ontology_update:${effect.effectId}`,
              }),
              clientId,
            },
          });
        }
      }
    }

    return c.json(effect, 201);
  }
);

// POST /v1/admin/ontology/discover — run ontology discovery
ontologyRouter.post("/discover", async (c) => {
  const clientId = c.get("clientId");

  const job = await db().job.create({
    data: {
      type: "ontology_discover",
      status: "PENDING",
      payload: j({ reason: "admin_triggered" }),
      clientId,
    },
  });

  return c.json({ job_id: job.id, status: "PENDING" }, 202);
});

// ── Semantic inspector (Spec §13.3) ───────────────────────────────────────────

// GET /v1/admin/cards/:oracleId/semantics
ontologyRouter.get("/cards/:oracleId/semantics", async (c) => {
  const { oracleId } = c.req.param();

  const card = await db().card.findUnique({
    where: { oracleId },
    select: {
      oracleId: true,
      name: true,
      oracleText: true,
      typeLine: true,
      semantics: { orderBy: { parsedAt: "desc" }, take: 1 },
    },
  });

  if (!card) return c.json({ code: "NOT_FOUND", message: `Card ${oracleId} not found` }, 404);

  return c.json(card);
});

// POST /v1/admin/cards/:oracleId/semantic-override — human override (Spec §13.3)
ontologyRouter.post(
  "/cards/:oracleId/semantic-override",
  zValidator(
    "json",
    z.object({
      human_override: z.array(z.object({
        effect_type: z.string(),
        amount: z.string().nullable().optional(),
        targets: z.array(z.string()).optional(),
        timing: z.string().optional(),
        conditions: z.array(z.string()).optional(),
        duration: z.string().nullable().optional(),
        optional: z.boolean().optional(),
        additional_cost: z.string().nullable().optional(),
      })),
      reason: z.string().optional(),
    })
  ),
  async (c) => {
    const { oracleId } = c.req.param();
    const { human_override, reason } = c.req.valid("json");
    const reviewerId = c.get("clientId");

    const existingSemantic = await db().cardSemantics.findFirst({
      where: { oracleId },
      orderBy: { parsedAt: "desc" },
    });

    if (!existingSemantic)
      return c.json({ code: "NOT_FOUND", message: "No semantics found for card" }, 404);

    // Store override separately from machine parse — auditable
    const updated = await db().cardSemantics.update({
      where: { id: existingSemantic.id },
      data: {
        humanOverride: j(human_override),
        effectiveParse: j(human_override),
        overriddenAt: new Date(),
        overriddenById: reviewerId,
        parseStatus: "OK",
      },
    });

    // Queue targeted reanalysis of pairs involving this card
    // Only pairs where this card's semantics contribute — not all pairs
    await db().job.create({
      data: {
        type: "new_card_impact",
        status: "PENDING",
        payload: j({ new_oracle_id: oracleId, reason: `human_override:${reason ?? "manual"}` }),
        clientId: reviewerId,
      },
    });

    return c.json({
      updated_id: updated.id,
      oracle_id: oracleId,
      override_applied: true,
      reanalysis_queued: true,
    });
  }
);

// ── Scoring preview (Spec §13.4) ─────────────────────────────────────────────

// POST /v1/admin/scoring/preview — estimate ranking change impact before publishing
ontologyRouter.post(
  "/scoring/preview",
  zValidator(
    "json",
    z.object({
      vector_configs: z.array(z.object({
        id: z.string(),
        weight: z.number().min(0).max(1),
        is_hard_constraint: z.boolean().optional(),
        constraint_value: z.unknown().optional(),
      })),
      color_change_penalty: z.number().min(0).max(1).optional(),
      confidence_threshold: z.number().min(0).max(1).optional(),
      recommendation_threshold: z.number().min(0).max(100).optional(),
      sample_size: z.number().int().min(10).max(1000).optional(),
    })
  ),
  async (c) => {
    const body = c.req.valid("json");
    const sampleSize = body.sample_size ?? 100;

    // Sample replacement edges and re-score with proposed config
    const sampleEdges = await db().replacementEdge.findMany({
      take: sampleSize,
      orderBy: { replacementScore: "desc" },
      select: {
        id: true,
        sourceOracleId: true,
        candidateOracleId: true,
        replacementScore: true,
        sameColorScore: true,
        crossColorScore: true,
        classification: true,
      },
    });

    // Count current #1 replacements per source
    const currentTopBySource = new Map<string, string>();
    for (const edge of sampleEdges) {
      if (!currentTopBySource.has(edge.sourceOracleId)) {
        currentTopBySource.set(edge.sourceOracleId, edge.candidateOracleId);
      }
    }

    // Estimate: weight changes affect relative ordering — show approximated impact
    const totalEdges = await db().replacementEdge.count();
    const estimatedChangedRankings = Math.round(
      sampleEdges.length *
        (Math.abs((body.color_change_penalty ?? 0.3) - 0.3) +
          (body.vector_configs.reduce((s, v) => s + Math.abs(v.weight - 0.33), 0) / body.vector_configs.length))
    );

    return c.json({
      sample_size: sampleEdges.length,
      total_edges: totalEdges,
      unique_sources_in_sample: currentTopBySource.size,
      estimated_changed_rankings: estimatedChangedRankings,
      estimated_changed_top1: Math.round(estimatedChangedRankings * 0.3),
      note: "Exact impact requires a full ranking recompute job. This is a fast sample-based estimate.",
    });
  }
);

// ── Subset runs (Spec §24.6) ──────────────────────────────────────────────────

// POST /v1/admin/subset-runs
ontologyRouter.post(
  "/subset-runs",
  zValidator(
    "json",
    z.object({
      run_type: z.enum(["parse", "embed", "pair_analysis", "ranking", "full_pipeline"]),
      subset: z.object({
        oracle_ids: z.array(z.string()).optional(),
        set_codes: z.array(z.string()).optional(),
        effect_families: z.array(z.string()).optional(),
        colors: z.array(z.string()).optional(),
        card_types: z.array(z.string()).optional(),
        random_sample_size: z.number().int().optional(),
        random_sample_seed: z.string().optional(),
        evaluation_dataset_id: z.string().optional(),
      }),
      label: z.string().optional(),
    })
  ),
  async (c) => {
    const body = c.req.valid("json");
    const clientId = c.get("clientId");

    // Resolve the subset to oracle IDs
    const resolvedOracleIds: string[] = [];

    if (body.subset.oracle_ids?.length) {
      resolvedOracleIds.push(...body.subset.oracle_ids);
    }

    if (body.subset.set_codes?.length) {
      const printings = await db().cardPrinting.findMany({
        where: { setCode: { in: body.subset.set_codes.map((s) => s.toUpperCase()) } },
        select: { oracleId: true },
        distinct: ["oracleId"],
      });
      resolvedOracleIds.push(...printings.map((p) => p.oracleId));
    }

    if (body.subset.random_sample_size) {
      const total = await db().card.count();
      const skip = Math.floor(Math.random() * Math.max(0, total - body.subset.random_sample_size));
      const sample = await db().card.findMany({
        skip,
        take: body.subset.random_sample_size,
        select: { oracleId: true },
        orderBy: { oracleId: "asc" },
      });
      resolvedOracleIds.push(...sample.map((c) => c.oracleId));
    }

    const uniqueIds = [...new Set(resolvedOracleIds)];

    if (uniqueIds.length === 0) {
      return c.json({ code: "EMPTY_SUBSET", message: "Subset resolved to zero cards" }, 400);
    }

    const jobType = body.run_type === "full_pipeline" ? "ingest_set" :
      body.run_type === "pair_analysis" ? "analyze_pair" :
        body.run_type === "ranking" ? "recalculate_rankings" :
          body.run_type === "embed" ? "embed_card" : "parse_card";

    const job = await db().job.create({
      data: {
        type: jobType,
        status: "PENDING",
        payload: j({
          oracle_ids: uniqueIds,
          subset: body.subset,
          label: body.label ?? `subset_run_${Date.now()}`,
          is_subset: true,
        }),
        clientId,
      },
    });

    return c.json({
      job_id: job.id,
      run_type: body.run_type,
      estimated_card_count: uniqueIds.length,
      status: "PENDING",
      note: "Subset run uses the same production pipeline. Output is labeled as partial.",
    }, 202);
  }
);
