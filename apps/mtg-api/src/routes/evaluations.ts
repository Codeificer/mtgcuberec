/**
 * Evaluations API routes (Spec §14)
 *
 * POST /v1/evaluations/sync                — sync/normalize evaluation dataset
 * GET  /v1/evaluations                     — list latest persisted datasets
 * POST /v1/evaluations/:id/prepare         — prepare dataset missing pairs
 * POST /v1/evaluations/:id/runs            — submit evaluation run (one or more variants)
 * GET  /v1/evaluations/runs/:runId         — run status & summary
 * GET  /v1/evaluations/runs/:runId/cases   — run case results & diffs
 * GET  /v1/evaluations/runs/:runId/compare — compare baseline vs candidate
 * GET  /v1/evaluations/:id                 — get dataset + recent runs
 */

import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { getMtgDb } from "@repo/mtg-db";
import {
  requireReplacementScoringStrategy,
  requireReplacementModifierStrategy,
  computeStrategyFingerprint,
  canonicalJson,
  sha256Hex,
  extractCreatureTypes,
  inferArchetypeSignals,
  inferEffectFamilies,
  manaCurveBucket,
} from "@repo/mtg-scoring";
import type { AppVariables } from "../types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const j = (v: unknown) => v as any;

export const evaluationsRouter = new Hono<{ Variables: AppVariables }>();
const db = () => getMtgDb();
const EVALUATION_OUTPUT_SCHEMA_VERSION = "evaluation-ranking-context-v8";
const AUTOMATIC_DECK_REPLACEMENT_CASE_TYPE = "deck_replacement";

function evaluationComparisonCounts(summary: unknown) {
  if (!summary || typeof summary !== "object" || Array.isArray(summary)) {
    return null;
  }

  const comparison = Object.values(summary).find(
    (value) =>
      value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      ("improvedCount" in value ||
        "unchangedCount" in value ||
        "regressedCount" in value),
  ) as Record<string, unknown> | undefined;

  if (!comparison) return null;

  const count = (value: unknown) =>
    typeof value === "number" && Number.isFinite(value)
      ? Math.max(0, Math.trunc(value))
      : 0;

  return {
    improved: count(comparison.improvedCount),
    unchanged: count(comparison.unchangedCount),
    regressed: count(comparison.regressedCount),
  };
}

function evaluationExpectationCounts(
  run: any,
  cases: Array<{ id: string; metadata: unknown }>,
) {
  if (!run) return null;
  const comparisonEntry = Object.entries(run.comparisonSummary ?? {}).find(
    ([, value]) =>
      value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      "caseDeltas" in value,
  ) as [string, { caseDeltas?: Record<string, any> }] | undefined;
  const comparison = comparisonEntry?.[1];
  if (!comparison?.caseDeltas) return null;
  const baselineVariant = run.variants?.find(
    (variant: any) => variant.variantKey === run.baselineVariantKey,
  );
  const candidateVariant = run.variants?.find(
    (variant: any) => variant.variantKey === comparisonEntry?.[0],
  );
  const baselineResults = new Map(
    (baselineVariant?.caseResults ?? []).map((result: any) => [
      result.evaluationCaseId,
      result,
    ]),
  );
  const candidateResults = new Map(
    (candidateVariant?.caseResults ?? []).map((result: any) => [
      result.evaluationCaseId,
      result,
    ]),
  );
  let expected = 0;
  let unexpected = 0;
  let unvalidated = 0;
  for (const evaluationCase of cases) {
    const assessment = buildChangeAssessment(
      evaluationCase,
      baselineResults.get(evaluationCase.id) ?? null,
      candidateResults.get(evaluationCase.id) ?? null,
      comparison.caseDeltas[evaluationCase.id],
    );
    if (assessment.matchesExpectation === null) {
      unvalidated++;
    } else if (assessment.matchesExpectation) expected++;
    else unexpected++;
  }
  return { expected, unexpected, unvalidated };
}

type ExpectedChange = "improved" | "maintained" | "unchanged" | "regressed";

function rankingCandidates(result: any) {
  const candidates = result?.output?.diagnostics?.rankingContext?.candidates;
  return Array.isArray(candidates) ? candidates : [];
}

function observedChange(delta: any, baselineRank: number | null | undefined) {
  if (delta?.verdict === "unchanged" && baselineRank === 1) {
    return "maintained" as const;
  }
  return (delta?.verdict ?? "unchanged") as ExpectedChange | "input_missing";
}

function expectedChangeForCase(
  evaluationCase: { metadata: unknown },
  baselineRank: number | null | undefined,
) {
  const metadata =
    evaluationCase.metadata &&
    typeof evaluationCase.metadata === "object" &&
    !Array.isArray(evaluationCase.metadata)
      ? (evaluationCase.metadata as Record<string, unknown>)
      : {};
  const stored = metadata.expectedChange ?? metadata.expected_change;
  const expected = [
    "improved",
    "maintained",
    "unchanged",
    "regressed",
  ].includes(String(stored))
    ? (String(stored) as ExpectedChange)
    : baselineRank === 1
      ? "maintained"
      : "unchanged";
  const reason = String(
    metadata.expectedChangeReason ?? metadata.expected_change_reason ?? "",
  ).trim();
  return { expected, reason };
}

function crossingNames(
  baselineResult: any,
  candidateResult: any,
  direction: "above" | "below",
) {
  const baselineRank = baselineResult?.rank;
  const candidateRank = candidateResult?.rank;
  if (typeof baselineRank !== "number" || typeof candidateRank !== "number") {
    return [];
  }
  const baselineById = new Map(
    rankingCandidates(baselineResult).map((candidate: any) => [
      candidate.candidateOracleId,
      candidate,
    ]),
  );
  return rankingCandidates(candidateResult)
    .filter((candidate: any) => {
      const prior = baselineById.get(candidate.candidateOracleId) as
        { rank?: number } | undefined;
      if (typeof prior?.rank !== "number") return false;
      return direction === "above"
        ? prior.rank >= baselineRank && candidate.rank < candidateRank
        : prior.rank <= baselineRank && candidate.rank > candidateRank;
    })
    .sort((left: any, right: any) => left.rank - right.rank)
    .slice(0, 3)
    .map((candidate: any) => String(candidate.candidateName));
}

function competingMovers(
  baselineResult: any,
  candidateResult: any,
  targetRank: number | null,
  direction: "improved" | "regressed",
) {
  if (typeof targetRank !== "number") return [];
  const baselineById = new Map(
    rankingCandidates(baselineResult).map((candidate: any) => [
      candidate.candidateOracleId,
      candidate,
    ]),
  );

  return rankingCandidates(candidateResult)
    .map((candidate: any) => {
      const prior = baselineById.get(candidate.candidateOracleId) as
        { rank?: number; score?: number } | undefined;
      const rankMovement =
        typeof prior?.rank === "number" && typeof candidate.rank === "number"
          ? prior.rank - candidate.rank
          : 0;
      const scoreMovement =
        typeof prior?.score === "number" && typeof candidate.score === "number"
          ? candidate.score - prior.score
          : 0;
      return { candidate, rankMovement, scoreMovement };
    })
    .filter(({ candidate, rankMovement, scoreMovement }) => {
      if (candidate.isTarget || typeof candidate.rank !== "number")
        return false;
      return direction === "improved"
        ? candidate.rank < targetRank && (rankMovement > 0 || scoreMovement > 0)
        : candidate.rank > targetRank &&
            (rankMovement < 0 || scoreMovement < 0);
    })
    .sort((left, right) =>
      direction === "improved"
        ? right.rankMovement - left.rankMovement ||
          right.scoreMovement - left.scoreMovement
        : left.rankMovement - right.rankMovement ||
          left.scoreMovement - right.scoreMovement,
    )
    .slice(0, 3)
    .map(({ candidate, rankMovement, scoreMovement }) => ({
      name: String(candidate.candidateName),
      rankMovement,
      scoreMovement,
    }));
}

function buildChangeAssessment(
  evaluationCase: { metadata: unknown },
  baselineResult: any,
  candidateResult: any,
  delta: any,
) {
  const { expected, reason } = expectedChangeForCase(
    evaluationCase,
    baselineResult?.rank,
  );
  const observed = observedChange(delta, baselineResult?.rank);
  const rankDelta =
    typeof baselineResult?.rank === "number" &&
    typeof candidateResult?.rank === "number"
      ? baselineResult.rank - candidateResult.rank
      : null;
  const scoreDelta =
    typeof baselineResult?.score === "number" &&
    typeof candidateResult?.score === "number"
      ? candidateResult.score - baselineResult.score
      : null;
  const competingImprovers = competingMovers(
    baselineResult,
    candidateResult,
    candidateResult?.rank ?? null,
    "improved",
  );
  const competingRegressors = competingMovers(
    baselineResult,
    candidateResult,
    candidateResult?.rank ?? null,
    "regressed",
  );
  const directionalEffectMatches =
    (expected === "improved" &&
      (((observed === "unchanged" || observed === "maintained") &&
        ((typeof scoreDelta === "number" && scoreDelta > 0) ||
          competingImprovers.length > 0)) ||
        (observed === "regressed" &&
          typeof scoreDelta === "number" &&
          scoreDelta > 0 &&
          competingImprovers.length > 0))) ||
    (expected === "regressed" &&
      observed === "unchanged" &&
      ((typeof scoreDelta === "number" && scoreDelta < 0) ||
        competingRegressors.length > 0));
  const matchesExpectation =
    observed === "input_missing"
      ? null
      : observed === expected || directionalEffectMatches;

  let evidence: string;
  if (observed === "improved" && rankDelta && rankDelta > 0) {
    const crossed = crossingNames(baselineResult, candidateResult, "below");
    evidence = `Rose ${rankDelta} position${rankDelta === 1 ? "" : "s"}${crossed.length ? `, moving above ${crossed.join(", ")}` : ""}.`;
  } else if (observed === "regressed" && rankDelta && rankDelta < 0) {
    const crossed = crossingNames(baselineResult, candidateResult, "above");
    evidence = `Dropped ${Math.abs(rankDelta)} position${rankDelta === -1 ? "" : "s"}${crossed.length ? ` because ${crossed.join(", ")} moved above it` : ""}${scoreDelta && scoreDelta > 0 ? `, even though the intended modifier increased its score +${scoreDelta}` : ""}.`;
  } else if (observed === "maintained") {
    evidence = scoreDelta
      ? `Maintained the best possible rank at #1 while the score changed ${scoreDelta > 0 ? "+" : ""}${scoreDelta}.`
      : "Maintained the best possible rank at #1.";
  } else if (observed === "unchanged") {
    const competitors =
      expected === "regressed" ? competingRegressors : competingImprovers;
    const competitionReason = competitors.length
      ? ` because ${competitors
          .map(({ name, rankMovement, scoreMovement }) => {
            const movements = [
              rankMovement
                ? `${Math.abs(rankMovement)} rank${Math.abs(rankMovement) === 1 ? "" : "s"}`
                : null,
              scoreMovement
                ? `${scoreMovement > 0 ? "+" : ""}${scoreMovement} score`
                : null,
            ].filter(Boolean);
            return `${name} moved ${movements.join(" and ")}`;
          })
          .join(", ")}`
      : "";
    evidence = `Held rank #${candidateResult?.rank ?? baselineResult?.rank ?? "—"}${scoreDelta ? ` while the score changed ${scoreDelta > 0 ? "+" : ""}${scoreDelta}` : ""}${competitionReason}.`;
  } else {
    evidence =
      "The change could not be assessed because required scoring input was missing.";
  }

  const expectation = reason
    ? `Expected ${expected}: ${reason}`
    : `Expected ${expected}.`;
  const verdict =
    matchesExpectation === null
      ? "Not validated"
      : matchesExpectation
        ? "Matches expectation"
        : `Unexpected ${observed}`;

  return {
    expectedChange: expected,
    expectedReason: reason || null,
    observedChange: observed,
    matchesExpectation,
    expectationMatchBasis:
      matchesExpectation === null
        ? null
        : observed === expected
          ? "observed_change"
          : directionalEffectMatches
            ? "valid_directional_effect"
            : "mismatch",
    statement: `${verdict}. ${evidence} ${expectation}`,
  };
}

function evaluationRunSetup(run: {
  baselineVariantKey: string;
  mode: string;
  thresholds: unknown;
  runtimeContext: unknown;
  variants: Array<{
    variantKey: string;
    strategyKey: string;
    config: unknown;
  }>;
}) {
  const runtimeContext = (run.runtimeContext ?? {}) as Record<string, unknown>;
  const contextCards = Array.isArray(runtimeContext.context_cards)
    ? runtimeContext.context_cards
    : Array.isArray(runtimeContext.ability_synergy_context_cards)
      ? runtimeContext.ability_synergy_context_cards
      : [];

  return {
    baseline_variant_key: run.baselineVariantKey,
    mode: run.mode,
    variants: run.variants.map((variant) => {
      const storedConfig =
        variant.config &&
        typeof variant.config === "object" &&
        !Array.isArray(variant.config)
          ? (variant.config as Record<string, unknown>)
          : {};
      const { __modifiers, ...config } = storedConfig;
      const modifiers = Array.isArray(__modifiers)
        ? __modifiers
            .filter(
              (modifier): modifier is Record<string, unknown> =>
                Boolean(modifier) &&
                typeof modifier === "object" &&
                !Array.isArray(modifier),
            )
            .map((modifier) => ({
              strategy_key: String(modifier.strategy_key ?? ""),
              config:
                modifier.config &&
                typeof modifier.config === "object" &&
                !Array.isArray(modifier.config)
                  ? modifier.config
                  : {},
            }))
            .filter((modifier) => modifier.strategy_key)
        : [];

      return {
        variant_key: variant.variantKey,
        strategy_key: variant.strategyKey,
        config,
        modifiers,
      };
    }),
    thresholds: run.thresholds ?? { score: 60, rank: 10 },
    context_cards: contextCards
      .map((card) => {
        if (!card || typeof card !== "object" || Array.isArray(card))
          return null;
        const value = card as Record<string, unknown>;
        const oracleId = String(value.oracle_id ?? "");
        if (!oracleId) return null;
        return {
          oracle_id: oracleId,
          quantity: Math.max(1, Number(value.quantity) || 1),
        };
      })
      .filter(Boolean),
    context_card_oracle_ids: contextCards
      .map((card) =>
        card && typeof card === "object" && !Array.isArray(card)
          ? String((card as Record<string, unknown>).oracle_id ?? "")
          : "",
      )
      .filter(Boolean),
    force_recompute: false,
  };
}

function resolveComparisonVariants<T extends { variantKey: string }>(
  variants: readonly T[],
  configuredBaselineKey: string,
  requestedBaselineKey?: string,
  requestedCandidateKey?: string,
): { baseline: T; candidate: T } | null {
  const baselineKey = requestedBaselineKey ?? configuredBaselineKey;
  const baseline = variants.find(
    (variant) => variant.variantKey === baselineKey,
  );
  if (!baseline) return null;

  const candidate = requestedCandidateKey
    ? variants.find((variant) => variant.variantKey === requestedCandidateKey)
    : variants.find((variant) => variant.variantKey !== baseline.variantKey);

  if (!candidate || candidate.variantKey === baseline.variantKey) return null;
  return { baseline, candidate };
}

// GET /v1/evaluations — list the latest revision of each persisted dataset
evaluationsRouter.get("/", async (c) => {
  const datasets = await db().evaluationDataset.findMany({
    orderBy: [{ updatedAt: "desc" }, { revision: "desc" }],
    include: {
      _count: { select: { cases: true, runs: true } },
      cases: { orderBy: { createdAt: "asc" } },
    },
  });

  const latestByExternalKey = new Map<string, (typeof datasets)[number]>();
  for (const dataset of datasets) {
    const key = dataset.externalKey ?? dataset.id;
    const current = latestByExternalKey.get(key);
    if (!current || dataset.revision > current.revision) {
      latestByExternalKey.set(key, dataset);
    }
  }

  return c.json({
    items: [...latestByExternalKey.values()].map((dataset) => ({
      id: dataset.id,
      external_key: dataset.externalKey,
      name: dataset.name,
      revision: dataset.revision,
      source_type: dataset.sourceType,
      schema_version: dataset.schemaVersion,
      content_hash: dataset.contentHash,
      total_cases: dataset._count.cases,
      runs_count: dataset._count.runs,
      created_at: dataset.createdAt,
      updated_at: dataset.updatedAt,
      cases: dataset.cases.map((evaluationCase) => ({
        external_case_key: evaluationCase.externalCaseKey,
        case_type: evaluationCase.caseType,
        source_name: evaluationCase.sourceName,
        candidate_name: evaluationCase.candidateName,
        expected_label: evaluationCase.expectedLabel,
        include_in_strict_training: evaluationCase.includeInStrictTraining,
        expected_classification_set: evaluationCase.expectedClassificationSet,
        relevance_grade: evaluationCase.relevanceGrade,
        notes: evaluationCase.notes,
        metadata: evaluationCase.metadata,
        resolution_status: evaluationCase.resolutionStatus,
      })),
    })),
  });
});

// GET /v1/evaluations/:id/history — immutable dataset revisions and their diffs
evaluationsRouter.get("/:id/history", async (c) => {
  const { id } = c.req.param();
  const current = await db().evaluationDataset.findUnique({ where: { id } });
  if (!current) {
    return c.json(
      { code: "NOT_FOUND", message: `Dataset ${id} not found` },
      404,
    );
  }

  const revisions = await db().evaluationDataset.findMany({
    where: current.externalKey ? { externalKey: current.externalKey } : { id },
    orderBy: { revision: "asc" },
    include: { cases: { orderBy: { createdAt: "asc" } } },
  });

  const items = revisions.map((dataset, index) => {
    const previous = revisions[index - 1];
    const previousCases = new Map(
      (previous?.cases ?? []).map((evaluationCase) => [
        evaluationCase.externalCaseKey,
        evaluationCase,
      ]),
    );
    const currentCases = new Map(
      dataset.cases.map((evaluationCase) => [
        evaluationCase.externalCaseKey,
        evaluationCase,
      ]),
    );
    const changes: string[] = [];
    let addedCount = 0;
    let removedCount = 0;
    let changedCount = 0;

    if (!previous) {
      changes.push(
        `Created with ${dataset.cases.length} case${dataset.cases.length === 1 ? "" : "s"}.`,
      );
    } else {
      for (const [caseKey, evaluationCase] of currentCases) {
        const priorCase = previousCases.get(caseKey);
        if (!priorCase) {
          addedCount++;
          changes.push(
            `Added ${evaluationCase.sourceName} → ${evaluationCase.candidateName}.`,
          );
          continue;
        }
        const changedFields: string[] = [];
        if (priorCase.sourceName !== evaluationCase.sourceName)
          changedFields.push("source card");
        if (priorCase.candidateName !== evaluationCase.candidateName)
          changedFields.push("candidate card");
        if (priorCase.expectedLabel !== evaluationCase.expectedLabel)
          changedFields.push("expected label");
        if (
          priorCase.includeInStrictTraining !==
          evaluationCase.includeInStrictTraining
        ) {
          changedFields.push("strict-training flag");
        }
        if (
          canonicalJson(priorCase.expectedClassificationSet) !==
          canonicalJson(evaluationCase.expectedClassificationSet)
        ) {
          changedFields.push("expected classifications");
        }
        if (priorCase.relevanceGrade !== evaluationCase.relevanceGrade) {
          changedFields.push("relevance grade");
        }
        if (priorCase.notes !== evaluationCase.notes)
          changedFields.push("notes");
        if (
          canonicalJson(priorCase.metadata) !==
          canonicalJson(evaluationCase.metadata)
        ) {
          changedFields.push("metadata");
        }
        if (priorCase.resolutionStatus !== evaluationCase.resolutionStatus) {
          changedFields.push("resolution status");
        }

        if (changedFields.length > 0) {
          changedCount++;
          const priorPair = `${priorCase.sourceName} → ${priorCase.candidateName}`;
          const currentPair = `${evaluationCase.sourceName} → ${evaluationCase.candidateName}`;
          const pairDescription =
            priorPair === currentPair
              ? currentPair
              : `${priorPair} to ${currentPair}`;
          changes.push(
            `Updated ${pairDescription}: ${changedFields.join(", ")}.`,
          );
        }
      }
      for (const [caseKey, evaluationCase] of previousCases) {
        if (!currentCases.has(caseKey)) {
          removedCount++;
          changes.push(
            `Removed ${evaluationCase.sourceName} → ${evaluationCase.candidateName}.`,
          );
        }
      }
    }

    return {
      id: dataset.id,
      dataset_id: dataset.id,
      external_key: dataset.externalKey,
      name: dataset.name,
      revision: dataset.revision,
      source_type: dataset.sourceType,
      schema_version: dataset.schemaVersion,
      content_hash: dataset.contentHash,
      created_at: dataset.createdAt,
      total_cases: dataset.cases.length,
      added_count: addedCount,
      removed_count: removedCount,
      changed_count: changedCount,
      changes,
      cases: dataset.cases.map((evaluationCase) => ({
        external_case_key: evaluationCase.externalCaseKey,
        source_name: evaluationCase.sourceName,
        candidate_name: evaluationCase.candidateName,
        expected_label: evaluationCase.expectedLabel,
        include_in_strict_training: evaluationCase.includeInStrictTraining,
        expected_classification_set: evaluationCase.expectedClassificationSet,
        relevance_grade: evaluationCase.relevanceGrade,
        notes: evaluationCase.notes,
        metadata: evaluationCase.metadata,
        resolution_status: evaluationCase.resolutionStatus,
      })),
    };
  });

  return c.json({ current_dataset_id: current.id, items: items.reverse() });
});

// GET /v1/evaluations/suites — reusable evaluation setups tied to datasets
evaluationsRouter.get("/suites", async (c) => {
  const datasetId = c.req.query("dataset_id");
  const suites = await db().evaluationSuite.findMany({
    where: datasetId ? { datasetId } : undefined,
    orderBy: { updatedAt: "desc" },
    include: {
      dataset: {
        select: {
          id: true,
          name: true,
          externalKey: true,
          revision: true,
          cases: { select: { id: true, metadata: true } },
        },
      },
      runs: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: {
          id: true,
          status: true,
          createdAt: true,
          completedAt: true,
          comparisonSummary: true,
          baselineVariantKey: true,
          variants: {
            select: {
              variantKey: true,
              caseResults: {
                select: {
                  evaluationCaseId: true,
                  rank: true,
                  score: true,
                  output: true,
                },
              },
            },
          },
        },
      },
      _count: { select: { runs: true } },
    },
  });

  return c.json({
    items: suites.map((suite) => ({
      id: suite.id,
      dataset_id: suite.datasetId,
      dataset: {
        id: suite.dataset.id,
        name: suite.dataset.name,
        external_key: suite.dataset.externalKey,
        revision: suite.dataset.revision,
      },
      name: suite.name,
      description: suite.description,
      setup: suite.setup,
      source_run_id: suite.sourceRunId,
      runs_count: suite._count.runs,
      latest_run: suite.runs[0]
        ? {
            id: suite.runs[0].id,
            status: suite.runs[0].status,
            createdAt: suite.runs[0].createdAt,
            completedAt: suite.runs[0].completedAt,
            comparison_counts: evaluationComparisonCounts(
              suite.runs[0].comparisonSummary,
            ),
            expectation_counts: evaluationExpectationCounts(
              suite.runs[0],
              suite.dataset.cases,
            ),
          }
        : null,
      created_at: suite.createdAt,
      updated_at: suite.updatedAt,
    })),
  });
});

// GET /v1/evaluations/suites/:suiteId/runs — complete timestamped run history
evaluationsRouter.get("/suites/:suiteId/runs", async (c) => {
  const { suiteId } = c.req.param();
  const suite = await db().evaluationSuite.findUnique({
    where: { id: suiteId },
    include: {
      dataset: {
        select: { cases: { select: { id: true, metadata: true } } },
      },
      runs: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          status: true,
          progress: true,
          errorMessage: true,
          createdAt: true,
          startedAt: true,
          completedAt: true,
          comparisonSummary: true,
          baselineVariantKey: true,
          variants: {
            select: {
              variantKey: true,
              caseResults: {
                select: {
                  evaluationCaseId: true,
                  rank: true,
                  score: true,
                  output: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!suite) {
    return c.json(
      { code: "SUITE_NOT_FOUND", message: "Test suite not found." },
      404,
    );
  }

  return c.json({
    suite_id: suite.id,
    suite_name: suite.name,
    items: suite.runs.map((run) => ({
      id: run.id,
      status: run.status,
      progress: run.progress,
      error_message: run.errorMessage,
      created_at: run.createdAt,
      started_at: run.startedAt,
      completed_at: run.completedAt,
      comparison_counts: evaluationComparisonCounts(run.comparisonSummary),
      expectation_counts: evaluationExpectationCounts(run, suite.dataset.cases),
    })),
  });
});

// GET /v1/evaluations/suite-groups — ordered groups of reusable suites
evaluationsRouter.get("/suite-groups", async (c) => {
  const datasetId = c.req.query("dataset_id");
  const compact = c.req.query("compact") === "true";
  const groups = await db().evaluationSuiteGroup.findMany({
    where: datasetId ? { datasetId } : undefined,
    orderBy: { updatedAt: "desc" },
    include: {
      dataset: {
        select: { id: true, name: true, externalKey: true, revision: true },
      },
      members: {
        orderBy: { position: "asc" },
        include: {
          suite: {
            include: {
              dataset: {
                select: {
                  id: true,
                  name: true,
                  externalKey: true,
                  revision: true,
                  cases: { select: { id: true, metadata: true } },
                },
              },
              runs: {
                orderBy: { createdAt: "desc" },
                take: 1,
                select: {
                  id: true,
                  status: true,
                  createdAt: true,
                  completedAt: true,
                  comparisonSummary: true,
                  baselineVariantKey: true,
                  variants: {
                    select: {
                      variantKey: true,
                      caseResults: {
                        select: {
                          evaluationCaseId: true,
                          rank: true,
                          score: true,
                          output: true,
                        },
                      },
                    },
                  },
                },
              },
              _count: { select: { runs: true } },
            },
          },
        },
      },
      childMemberships: {
        orderBy: { position: "asc" },
        select: { childGroupId: true },
      },
      parentMemberships: {
        select: { parentGroupId: true },
      },
    },
  });

  const serializeSuite = (
    suite: (typeof groups)[number]["members"][number]["suite"],
  ) => ({
    id: suite.id,
    dataset_id: suite.datasetId,
    dataset: {
      id: suite.dataset.id,
      name: suite.dataset.name,
      external_key: suite.dataset.externalKey,
      revision: suite.dataset.revision,
    },
    name: suite.name,
    description: suite.description,
    setup: suite.setup,
    source_run_id: suite.sourceRunId,
    runs_count: suite._count.runs,
    latest_run: suite.runs[0]
      ? {
          id: suite.runs[0].id,
          status: suite.runs[0].status,
          createdAt: suite.runs[0].createdAt,
          completedAt: suite.runs[0].completedAt,
          comparison_counts: evaluationComparisonCounts(
            suite.runs[0].comparisonSummary,
          ),
          expectation_counts: evaluationExpectationCounts(
            suite.runs[0],
            suite.dataset.cases,
          ),
        }
      : null,
    created_at: suite.createdAt,
    updated_at: suite.updatedAt,
  });
  const serializedSuitesById = new Map(
    groups.flatMap((group) =>
      group.members.map(
        ({ suite }) => [suite.id, serializeSuite(suite)] as const,
      ),
    ),
  );
  const groupMap = new Map(groups.map((group) => [group.id, group]));
  const resolveGroup = (groupId: string, path = new Set<string>()): any => {
    const group = groupMap.get(groupId);
    if (!group || path.has(groupId)) return null;
    const nextPath = new Set(path).add(groupId);
    const children = group.childMemberships
      .map(({ childGroupId }) => resolveGroup(childGroupId, nextPath))
      .filter(Boolean);
    const suiteMap = new Map<string, ReturnType<typeof serializeSuite>>();
    for (const { suite } of group.members)
      suiteMap.set(suite.id, serializeSuite(suite));
    for (const child of children) {
      const childSuites = compact
        ? child.suite_ids
            .map((suiteId: string) => serializedSuitesById.get(suiteId))
            .filter(Boolean)
        : child.suites;
      for (const suite of childSuites) suiteMap.set(suite.id, suite);
    }
    const suites = [...suiteMap.values()];
    const comparisonCounts = { improved: 0, unchanged: 0, regressed: 0 };
    const expectationCounts = { expected: 0, unexpected: 0, unvalidated: 0 };
    for (const suite of suites) {
      const comparison = suite.latest_run?.comparison_counts;
      if (comparison) {
        comparisonCounts.improved += comparison.improved;
        comparisonCounts.unchanged += comparison.unchanged;
        comparisonCounts.regressed += comparison.regressed;
      }
      const expectation = suite.latest_run?.expectation_counts;
      if (expectation) {
        expectationCounts.expected += expectation.expected;
        expectationCounts.unexpected += expectation.unexpected;
        expectationCounts.unvalidated += expectation.unvalidated;
      }
    }
    const serialized = {
      id: group.id,
      dataset_id: group.datasetId,
      dataset: {
        id: group.dataset.id,
        name: group.dataset.name,
        external_key: group.dataset.externalKey,
        revision: group.dataset.revision,
      },
      name: group.name,
      description: group.description,
      direct_suites: group.members.map(({ suite }) => serializeSuite(suite)),
      suites,
      children,
      parent_group_ids: group.parentMemberships.map(
        ({ parentGroupId }) => parentGroupId,
      ),
      comparison_counts: comparisonCounts,
      expectation_counts: expectationCounts,
      created_at: group.createdAt,
      updated_at: group.updatedAt,
    };
    if (!compact) return serialized;
    return {
      ...serialized,
      direct_suites: undefined,
      suites: undefined,
      direct_suite_ids: group.members.map(({ suite }) => suite.id),
      suite_ids: suites.map((suite) => suite.id),
    };
  };

  return c.json({
    items: (compact
      ? groups.filter((group) => group.parentMemberships.length === 0)
      : groups
    ).map((group) => resolveGroup(group.id)),
  });
});

const suiteGroupMutationSchema = z
  .object({
    dataset_id: z.string().min(1).optional(),
    name: z.string().trim().min(1).max(120),
    description: z.string().trim().max(500).optional(),
    suite_ids: z.array(z.string().min(1)).max(100).default([]),
    child_group_ids: z.array(z.string().min(1)).max(50).default([]),
  })
  .refine((body) => body.suite_ids.length + body.child_group_ids.length > 0, {
    message: "Select at least one suite or nested group.",
  });

// POST /v1/evaluations/suite-groups — create a group from existing suites
evaluationsRouter.post(
  "/suite-groups",
  zValidator("json", suiteGroupMutationSchema),
  async (c) => {
    const { dataset_id, name, description, suite_ids, child_group_ids } =
      c.req.valid("json");
    const uniqueSuiteIds = [...new Set(suite_ids)];
    const uniqueChildGroupIds = [...new Set(child_group_ids)];
    const suites = await db().evaluationSuite.findMany({
      where: { id: { in: uniqueSuiteIds } },
      select: { id: true, datasetId: true },
    });
    if (suites.length !== uniqueSuiteIds.length) {
      return c.json(
        {
          code: "SUITE_NOT_FOUND",
          message: "One or more selected test suites do not exist.",
        },
        400,
      );
    }
    const childGroups = await db().evaluationSuiteGroup.findMany({
      where: { id: { in: uniqueChildGroupIds } },
      select: { id: true, datasetId: true },
    });
    if (childGroups.length !== uniqueChildGroupIds.length) {
      return c.json(
        {
          code: "SUITE_GROUP_NOT_FOUND",
          message: "One or more selected nested groups do not exist.",
        },
        400,
      );
    }
    const ownerDatasetId =
      dataset_id ?? suites[0]?.datasetId ?? childGroups[0]?.datasetId;
    if (!ownerDatasetId) {
      return c.json(
        {
          code: "DATASET_REQUIRED",
          message: "A dataset could not be inferred for this group.",
        },
        400,
      );
    }

    const existing = await db().evaluationSuiteGroup.findUnique({
      where: { datasetId_name: { datasetId: ownerDatasetId, name } },
    });
    if (existing) {
      return c.json(
        {
          code: "SUITE_GROUP_NAME_EXISTS",
          message: `A suite group named "${name}" already exists for this dataset.`,
        },
        409,
      );
    }

    const group = await db().evaluationSuiteGroup.create({
      data: {
        datasetId: ownerDatasetId,
        name,
        description: description || null,
        members: {
          create: uniqueSuiteIds.map((suiteId, position) => ({
            suiteId,
            position,
          })),
        },
        childMemberships: {
          create: uniqueChildGroupIds.map((childGroupId, position) => ({
            childGroupId,
            position,
          })),
        },
      },
      include: {
        members: {
          orderBy: { position: "asc" },
          include: { suite: true },
        },
        childMemberships: true,
      },
    });

    return c.json(
      {
        id: group.id,
        dataset_id: group.datasetId,
        name: group.name,
        description: group.description,
        suites: group.members.map(({ suite }) => suite),
        child_group_ids: group.childMemberships.map(
          ({ childGroupId }) => childGroupId,
        ),
        created_at: group.createdAt,
        updated_at: group.updatedAt,
      },
      201,
    );
  },
);

// PATCH /v1/evaluations/suite-groups/:groupId — edit membership and metadata
evaluationsRouter.patch(
  "/suite-groups/:groupId",
  zValidator("json", suiteGroupMutationSchema),
  async (c) => {
    const { groupId } = c.req.param();
    const { name, description, suite_ids, child_group_ids } =
      c.req.valid("json");
    const current = await db().evaluationSuiteGroup.findUnique({
      where: { id: groupId },
    });
    if (!current) {
      return c.json(
        {
          code: "SUITE_GROUP_NOT_FOUND",
          message: "Test suite group not found.",
        },
        404,
      );
    }

    const uniqueSuiteIds = [...new Set(suite_ids)];
    const uniqueChildGroupIds = [...new Set(child_group_ids)];
    if (uniqueChildGroupIds.includes(groupId)) {
      return c.json(
        {
          code: "SUITE_GROUP_CYCLE",
          message: "A group cannot contain itself.",
        },
        400,
      );
    }
    const [suites, childGroups, allLinks] = await Promise.all([
      db().evaluationSuite.findMany({
        where: { id: { in: uniqueSuiteIds } },
        select: { id: true },
      }),
      db().evaluationSuiteGroup.findMany({
        where: { id: { in: uniqueChildGroupIds } },
        select: { id: true },
      }),
      db().evaluationSuiteGroupChild.findMany({
        select: { parentGroupId: true, childGroupId: true },
      }),
    ]);
    if (suites.length !== uniqueSuiteIds.length) {
      return c.json(
        {
          code: "SUITE_NOT_FOUND",
          message: "One or more selected test suites do not exist.",
        },
        400,
      );
    }
    if (childGroups.length !== uniqueChildGroupIds.length) {
      return c.json(
        {
          code: "SUITE_GROUP_NOT_FOUND",
          message: "One or more selected nested groups do not exist.",
        },
        400,
      );
    }

    const childrenByParent = new Map<string, string[]>();
    for (const link of allLinks) {
      const children = childrenByParent.get(link.parentGroupId) ?? [];
      children.push(link.childGroupId);
      childrenByParent.set(link.parentGroupId, children);
    }
    const reachesCurrentGroup = (startId: string) => {
      const pending = [startId];
      const visited = new Set<string>();
      while (pending.length > 0) {
        const next = pending.pop()!;
        if (next === groupId) return true;
        if (visited.has(next)) continue;
        visited.add(next);
        pending.push(...(childrenByParent.get(next) ?? []));
      }
      return false;
    };
    if (uniqueChildGroupIds.some(reachesCurrentGroup)) {
      return c.json(
        {
          code: "SUITE_GROUP_CYCLE",
          message: "That nested-group selection would create a cycle.",
        },
        400,
      );
    }

    const duplicate = await db().evaluationSuiteGroup.findFirst({
      where: {
        datasetId: current.datasetId,
        name,
        id: { not: groupId },
      },
      select: { id: true },
    });
    if (duplicate) {
      return c.json(
        {
          code: "SUITE_GROUP_NAME_EXISTS",
          message: `A suite group named "${name}" already exists for this dataset.`,
        },
        409,
      );
    }

    const group = await db().evaluationSuiteGroup.update({
      where: { id: groupId },
      data: {
        name,
        description: description || null,
        members: {
          deleteMany: {},
          create: uniqueSuiteIds.map((suiteId, position) => ({
            suiteId,
            position,
          })),
        },
        childMemberships: {
          deleteMany: {},
          create: uniqueChildGroupIds.map((childGroupId, position) => ({
            childGroupId,
            position,
          })),
        },
      },
      include: { members: true, childMemberships: true },
    });

    return c.json({
      id: group.id,
      dataset_id: group.datasetId,
      name: group.name,
      description: group.description,
      suite_ids: group.members.map(({ suiteId }) => suiteId),
      child_group_ids: group.childMemberships.map(
        ({ childGroupId }) => childGroupId,
      ),
      updated_at: group.updatedAt,
    });
  },
);

// POST /v1/evaluations/runs/:runId/suites — save a completed run setup as a suite
evaluationsRouter.post(
  "/runs/:runId/suites",
  zValidator(
    "json",
    z.object({
      name: z.string().trim().min(1).max(120),
      description: z.string().trim().max(500).optional(),
    }),
  ),
  async (c) => {
    const { runId } = c.req.param();
    const { name, description } = c.req.valid("json");
    const run = await db().evaluationRun.findUnique({
      where: { id: runId },
      include: { variants: true },
    });
    if (!run) {
      return c.json(
        { code: "NOT_FOUND", message: `Run ${runId} not found` },
        404,
      );
    }
    if (!["COMPLETED", "PARTIAL", "FAILED"].includes(run.status)) {
      return c.json(
        {
          code: "RUN_NOT_FINISHED",
          message: "Finish the test run before saving it as a suite.",
        },
        409,
      );
    }

    const existing = await db().evaluationSuite.findUnique({
      where: { datasetId_name: { datasetId: run.datasetId, name } },
    });
    if (existing) {
      return c.json(
        {
          code: "SUITE_NAME_EXISTS",
          message: `A suite named "${name}" already exists for this dataset.`,
        },
        409,
      );
    }

    const suite = await db().evaluationSuite.create({
      data: {
        datasetId: run.datasetId,
        name,
        description: description || null,
        sourceRunId: run.id,
        setup: j(evaluationRunSetup(run)),
      },
      include: {
        dataset: {
          select: { id: true, name: true, externalKey: true, revision: true },
        },
      },
    });
    await db().evaluationRun.update({
      where: { id: run.id },
      data: { suiteId: suite.id },
    });

    return c.json(
      {
        id: suite.id,
        dataset_id: suite.datasetId,
        dataset: suite.dataset,
        name: suite.name,
        description: suite.description,
        setup: suite.setup,
        source_run_id: suite.sourceRunId,
        runs_count: 1,
        latest_run: {
          id: run.id,
          status: run.status,
          createdAt: run.createdAt,
          completedAt: run.completedAt,
        },
        created_at: suite.createdAt,
        updated_at: suite.updatedAt,
      },
      201,
    );
  },
);

// POST /v1/evaluations/sync — synchronize a validation dataset snapshot
evaluationsRouter.post(
  "/sync",
  zValidator(
    "json",
    z.object({
      external_key: z.string().min(1),
      name: z.string().min(1),
      source_type: z.enum(["INLINE", "CSV", "MANUAL"]).default("MANUAL"),
      schema_version: z.string().default("validation-dataset-v1"),
      cases: z.array(
        z.object({
          external_case_key: z.string().min(1),
          source_name: z.string().min(1),
          candidate_name: z.string().min(1),
          source_oracle_id: z.string().optional(),
          candidate_oracle_id: z.string().optional(),
          expected_label: z.enum([
            "strict",
            "strict_with_type_caveat",
            "strict_contextual",
            "near_strict",
            "equivalent_reference",
            "not_strict_reference",
          ]),
          include_in_strict_training: z.boolean().default(false),
          expected_classification_set: z.array(z.string()).default([]),
          relevance_grade: z.number().int().min(0).max(3).default(0),
          notes: z.string().optional(),
          metadata: z.record(z.unknown()).default({}),
        }),
      ),
    }),
  ),
  async (c) => {
    const {
      external_key,
      name,
      source_type,
      schema_version,
      cases: inputCases,
    } = c.req.valid("json");
    const clientId = c.get("clientId");

    // Canonical content hash
    const normalizedCasesForHash = inputCases.map((cas) => ({
      external_case_key: cas.external_case_key,
      source_name: cas.source_name.trim().toLowerCase(),
      candidate_name: cas.candidate_name.trim().toLowerCase(),
      expected_label: cas.expected_label,
      include_in_strict_training: cas.include_in_strict_training,
      expected_classification_set: [...cas.expected_classification_set].sort(),
      relevance_grade: cas.relevance_grade,
      expected_change:
        cas.metadata.expectedChange ?? cas.metadata.expected_change ?? null,
      expected_change_reason:
        cas.metadata.expectedChangeReason ??
        cas.metadata.expected_change_reason ??
        null,
    }));
    const contentHash = `sha256:${sha256Hex(canonicalJson(normalizedCasesForHash))}`;

    // Check if exact snapshot exists
    const existing = await db().evaluationDataset.findUnique({
      where: {
        externalKey_contentHash: {
          externalKey: external_key,
          contentHash,
        },
      },
      include: {
        cases: true,
      },
    });

    if (existing) {
      const resolvedCount = existing.cases.filter(
        (cas) => cas.resolutionStatus === "RESOLVED",
      ).length;
      return c.json({
        dataset_id: existing.id,
        external_key: existing.externalKey,
        revision: existing.revision,
        content_hash: existing.contentHash,
        reused: true,
        total_cases: existing.cases.length,
        resolved_cases: resolvedCount,
        unresolved_cases: existing.cases.length - resolvedCount,
      });
    }

    // Determine revision number for this externalKey
    const latestRevisionDataset = await db().evaluationDataset.findFirst({
      where: { externalKey: external_key },
      orderBy: { revision: "desc" },
    });
    const revision = (latestRevisionDataset?.revision ?? 0) + 1;

    // Batched card resolution
    const cardNames = new Set<string>();
    for (const cas of inputCases) {
      cardNames.add(cas.source_name.trim());
      cardNames.add(cas.candidate_name.trim());
    }

    const cards = await db().card.findMany({
      where: {
        name: { in: Array.from(cardNames), mode: "insensitive" },
      },
    });

    const cardMap = new Map<string, string>();
    for (const card of cards) {
      cardMap.set(card.name.toLowerCase(), card.oracleId);
    }

    const resolvedCasesData = inputCases.map((cas) => {
      const srcNameLower = cas.source_name.trim().toLowerCase();
      const candNameLower = cas.candidate_name.trim().toLowerCase();
      const sourceOracleId =
        cas.source_oracle_id ?? cardMap.get(srcNameLower) ?? null;
      const candidateOracleId =
        cas.candidate_oracle_id ?? cardMap.get(candNameLower) ?? null;
      const resolutionStatus =
        sourceOracleId && candidateOracleId ? "RESOLVED" : "NOT_FOUND";

      return {
        externalCaseKey: cas.external_case_key,
        caseType: "replacement",
        sourceName: cas.source_name,
        candidateName: cas.candidate_name,
        sourceOracleId,
        candidateOracleId,
        resolutionStatus,
        expectedLabel: cas.expected_label,
        expectedClassificationSet: cas.expected_classification_set,
        relevanceGrade: cas.relevance_grade,
        includeInStrictTraining: cas.include_in_strict_training,
        notes: cas.notes,
        metadata: cas.metadata as any,
      };
    });

    const dataset = await db().evaluationDataset.create({
      data: {
        externalKey: external_key,
        name,
        revision,
        sourceType: source_type,
        schemaVersion: schema_version,
        contentHash,
        createdById: clientId,
        cases: {
          create: resolvedCasesData,
        },
      },
      include: {
        cases: true,
      },
    });

    const resolvedCount = dataset.cases.filter(
      (cas) => cas.resolutionStatus === "RESOLVED",
    ).length;

    return c.json(
      {
        dataset_id: dataset.id,
        external_key: dataset.externalKey,
        revision: dataset.revision,
        content_hash: dataset.contentHash,
        reused: false,
        total_cases: dataset.cases.length,
        resolved_cases: resolvedCount,
        unresolved_cases: dataset.cases.length - resolvedCount,
      },
      201,
    );
  },
);

// POST /v1/evaluations/:id/prepare — queue missing pair analyses
evaluationsRouter.post(
  "/:id/prepare",
  zValidator(
    "json",
    z.object({
      required_analysis_version: z.string().default("1.0"),
      queue_missing_pairs: z.boolean().default(true),
    }),
  ),
  async (c) => {
    const { id } = c.req.param();
    const { required_analysis_version, queue_missing_pairs } =
      c.req.valid("json");
    const clientId = c.get("clientId");

    const dataset = await db().evaluationDataset.findUnique({
      where: { id },
      include: { cases: true },
    });

    if (!dataset) {
      return c.json(
        { code: "NOT_FOUND", message: `Dataset ${id} not found` },
        404,
      );
    }

    const activePrepareJobs = await db().job.findMany({
      where: {
        type: "evaluation_prepare",
        status: { in: ["PENDING", "RUNNING"] },
      },
      orderBy: { submittedAt: "desc" },
      take: 100,
    });
    const existingJob = activePrepareJobs.find((candidate) => {
      const payload = candidate.payload as Record<string, unknown> | null;
      return payload?.datasetId === id;
    });
    if (existingJob) {
      return c.json({
        job_id: existingJob.id,
        status: existingJob.status,
        dataset_id: id,
        cases_count: dataset.cases.length,
        reused: true,
      });
    }

    const job = await db().job.create({
      data: {
        type: "evaluation_prepare",
        status: "PENDING",
        payload: j({
          datasetId: id,
          required_analysis_version,
          queue_missing_pairs,
        }),
        clientId,
      },
    });

    return c.json(
      {
        job_id: job.id,
        status: "PENDING",
        dataset_id: id,
        cases_count: dataset.cases.length,
      },
      202,
    );
  },
);

// POST /v1/evaluations/:id/runs — submit an evaluation run (1–10 variants)
evaluationsRouter.post(
  "/:id/runs",
  zValidator(
    "json",
    z.object({
      baseline_variant_key: z.string().min(1),
      mode: z.enum(["RANKING", "PAIR_ONLY"]).default("RANKING"),
      variants: z
        .array(
          z.object({
            variant_key: z.string().min(1),
            strategy_key: z.string().min(1),
            config: z.record(z.unknown()).default({}),
            modifiers: z
              .array(
                z.object({
                  strategy_key: z.string().min(1),
                  config: z.record(z.unknown()).default({}),
                }),
              )
              .max(10)
              .default([]),
          }),
        )
        .min(1)
        .max(10),
      thresholds: z
        .object({
          score: z.number().default(60),
          rank: z.number().default(10),
        })
        .default({ score: 60, rank: 10 }),
      candidate_policy: z
        .object({
          max_candidates_per_source: z.number().default(500),
        })
        .default({ max_candidates_per_source: 500 }),
      context_card_oracle_ids: z.array(z.string().min(1)).max(200).default([]),
      locked_card_oracle_ids: z.array(z.string().min(1)).max(20).default([]),
      context_cards: z
        .array(
          z.object({
            oracle_id: z.string().min(1),
            quantity: z.number().int().min(1).max(99).default(1),
          }),
        )
        .max(500)
        .default([]),
      suite_id: z.string().min(1).optional(),
      force_recompute: z.boolean().default(false),
    }),
  ),
  async (c) => {
    const { id } = c.req.param();
    const {
      baseline_variant_key,
      mode,
      variants: inputVariants,
      thresholds,
      candidate_policy,
      context_card_oracle_ids,
      locked_card_oracle_ids,
      context_cards,
      suite_id,
      force_recompute,
    } = c.req.valid("json");
    const clientId = c.get("clientId");

    const dataset = await db().evaluationDataset.findUnique({
      where: { id },
      include: { cases: true },
    });
    if (!dataset) {
      return c.json(
        { code: "NOT_FOUND", message: `Dataset ${id} not found` },
        404,
      );
    }

    if (suite_id) {
      const suite = await db().evaluationSuite.findUnique({
        where: { id: suite_id },
      });
      if (!suite || suite.datasetId !== id) {
        return c.json(
          {
            code: "INVALID_SUITE",
            message:
              "The selected suite does not belong to this evaluation dataset.",
          },
          400,
        );
      }
    }

    // Validate variant keys uniqueness
    const variantKeys = new Set<string>();
    for (const v of inputVariants) {
      if (variantKeys.has(v.variant_key)) {
        return c.json(
          {
            code: "INVALID_REQUEST",
            message: `Duplicate variant_key: "${v.variant_key}"`,
          },
          400,
        );
      }
      variantKeys.add(v.variant_key);
    }

    if (!variantKeys.has(baseline_variant_key)) {
      return c.json(
        {
          code: "INVALID_REQUEST",
          message: `baseline_variant_key "${baseline_variant_key}" not found in variants`,
        },
        400,
      );
    }

    // Validate and build strategy fingerprints
    const validatedVariants: Array<{
      variantKey: string;
      strategyKey: string;
      strategyFamily: string;
      strategyVersion: string;
      strategyFingerprint: string;
      configHash: string;
      config: Record<string, unknown>;
      modifiers: Array<{
        strategyKey: string;
        strategyFingerprint: string;
        config: Record<string, unknown>;
      }>;
      runtimeContextKeys: readonly string[];
    }> = [];

    for (const v of inputVariants) {
      let strategy;
      try {
        strategy = requireReplacementScoringStrategy(v.strategy_key);
      } catch (err) {
        return c.json(
          {
            code: "UNKNOWN_SCORING_STRATEGY",
            message: `Unknown strategy key: "${v.strategy_key}"`,
          },
          400,
        );
      }

      const parseResult = strategy.configSchema.safeParse(v.config);
      if (!parseResult.success) {
        return c.json(
          {
            code: "INVALID_CONFIG",
            message: `Invalid configuration for strategy "${v.strategy_key}"`,
            errors: parseResult.error.format(),
          },
          400,
        );
      }

      const validatedConfig = parseResult.data as Record<string, unknown>;
      const baseStrategyFingerprint = computeStrategyFingerprint(
        strategy.meta.key,
        strategy.meta.inputContractVersion,
        validatedConfig,
      );
      const seenModifierKeys = new Set<string>();
      const validatedModifiers: Array<{
        strategyKey: string;
        strategyFingerprint: string;
        config: Record<string, unknown>;
        runtimeContextKeys: readonly string[];
      }> = [];
      for (const modifierInput of v.modifiers) {
        if (seenModifierKeys.has(modifierInput.strategy_key)) {
          return c.json(
            {
              code: "DUPLICATE_MODIFIER_STRATEGY",
              message: `Modifier "${modifierInput.strategy_key}" is selected more than once for variant "${v.variant_key}"`,
            },
            400,
          );
        }
        seenModifierKeys.add(modifierInput.strategy_key);

        let modifier;
        try {
          modifier = requireReplacementModifierStrategy(
            modifierInput.strategy_key,
          );
        } catch {
          return c.json(
            {
              code: "UNKNOWN_MODIFIER_STRATEGY",
              message: `Unknown modifier strategy key: "${modifierInput.strategy_key}"`,
            },
            400,
          );
        }
        const modifierParseResult = modifier.configSchema.safeParse(
          modifierInput.config,
        );
        if (!modifierParseResult.success) {
          return c.json(
            {
              code: "INVALID_MODIFIER_CONFIG",
              message: `Invalid configuration for modifier "${modifierInput.strategy_key}" on variant "${v.variant_key}"`,
              errors: modifierParseResult.error.format(),
            },
            400,
          );
        }
        const modifierConfig = modifierParseResult.data as Record<
          string,
          unknown
        >;
        validatedModifiers.push({
          strategyKey: modifier.meta.key,
          strategyFingerprint: computeStrategyFingerprint(
            modifier.meta.key,
            modifier.meta.inputContractVersion,
            modifierConfig,
          ),
          config: modifierConfig,
          runtimeContextKeys: modifier.meta.runtimeContextKeys ?? [],
        });
      }

      const persistedConfig = {
        ...validatedConfig,
        __modifiers: validatedModifiers.map((modifier) => ({
          strategy_key: modifier.strategyKey,
          config: modifier.config,
        })),
      };
      const configHash = sha256Hex(canonicalJson(persistedConfig));
      const strategyFingerprint = sha256Hex(
        canonicalJson({
          baseStrategyFingerprint,
          modifiers: validatedModifiers.map((modifier) => ({
            strategyKey: modifier.strategyKey,
            strategyFingerprint: modifier.strategyFingerprint,
          })),
        }),
      );

      validatedVariants.push({
        variantKey: v.variant_key,
        strategyKey: strategy.meta.key,
        strategyFamily: strategy.meta.family,
        strategyVersion: strategy.meta.version,
        strategyFingerprint,
        configHash,
        config: persistedConfig,
        modifiers: validatedModifiers.map((modifier) => ({
          strategyKey: modifier.strategyKey,
          strategyFingerprint: modifier.strategyFingerprint,
          config: modifier.config,
        })),
        runtimeContextKeys: Array.from(
          new Set([
            ...(strategy.meta.runtimeContextKeys ?? []),
            ...validatedModifiers.flatMap(
              (modifier) => modifier.runtimeContextKeys,
            ),
          ]),
        ),
      });
    }

    const needsKeywordSynergies = validatedVariants.some((variant) =>
      variant.runtimeContextKeys.includes("keyword_synergies"),
    );
    const needsAbilitySynergyContextCards = validatedVariants.some((variant) =>
      variant.runtimeContextKeys.includes("ability_synergy_context_cards"),
    );
    const deckContextKeys = new Set([
      "context_cards",
      "mana_curve",
      "effect_family_distribution",
      "color_distribution",
      "archetype_signals",
      "creature_types",
      "keyword_density",
      "user_tags",
    ]);
    const hasAutomaticDeckReplacementCase = dataset.cases.some(
      (evaluationCase) =>
        evaluationCase.caseType === AUTOMATIC_DECK_REPLACEMENT_CASE_TYPE,
    );
    const needsDeckContext =
      hasAutomaticDeckReplacementCase ||
      validatedVariants.some((variant) =>
        variant.runtimeContextKeys.some((key) => deckContextKeys.has(key)),
      );
    let runtimeContext: Record<string, unknown> | null = null;
    let runtimeContextHash: string | null = null;
    if (
      needsKeywordSynergies ||
      needsAbilitySynergyContextCards ||
      needsDeckContext
    ) {
      const contextCardQuantities = new Map<string, number>();
      for (const contextCard of context_cards) {
        contextCardQuantities.set(
          contextCard.oracle_id,
          Math.min(
            99,
            (contextCardQuantities.get(contextCard.oracle_id) ?? 0) +
              contextCard.quantity,
          ),
        );
      }
      for (const oracleId of context_card_oracle_ids) {
        if (!contextCardQuantities.has(oracleId)) {
          contextCardQuantities.set(oracleId, 1);
        }
      }
      const uniqueContextCardIds = [...contextCardQuantities.keys()].sort();
      const [storedSynergies, contextCards] = await Promise.all([
        needsKeywordSynergies
          ? db().keywordAbilitySynergy.findMany({
              where: { isActive: true },
              include: { abilityOne: true, abilityTwo: true },
              orderBy: { pairKey: "asc" },
            })
          : Promise.resolve([]),
        (needsAbilitySynergyContextCards || needsDeckContext) &&
        uniqueContextCardIds.length > 0
          ? db().card.findMany({
              where: { oracleId: { in: uniqueContextCardIds } },
              select: {
                oracleId: true,
                name: true,
                keywords: true,
                oracleText: true,
                dataVersion: true,
                manaValue: true,
                colorIdentity: true,
                typeLine: true,
                power: true,
                toughness: true,
              },
              orderBy: { oracleId: "asc" },
            })
          : Promise.resolve([]),
      ]);

      if (
        (needsAbilitySynergyContextCards || needsDeckContext) &&
        contextCards.length !== uniqueContextCardIds.length
      ) {
        const foundIds = new Set(contextCards.map((card) => card.oracleId));
        const missingIds = uniqueContextCardIds.filter(
          (id) => !foundIds.has(id),
        );
        return c.json(
          {
            code: "CONTEXT_CARD_NOT_FOUND",
            message: `Context cards not found: ${missingIds.join(", ")}`,
          },
          400,
        );
      }

      const totalCards = contextCards.reduce(
        (total, card) =>
          total + (contextCardQuantities.get(card.oracleId) ?? 1),
        0,
      );
      const keywordCounts: Record<string, number> = {};
      const effectFamilyDistribution: Record<string, number> = {};
      const colorDistribution: Record<string, number> = {};
      const manaCurve: Record<number, number> = {};
      const creatureTypes: string[] = [];
      const archetypeSignals = new Set<string>();
      const hydratedContextCards = contextCards.map((card) => {
        const quantity = contextCardQuantities.get(card.oracleId) ?? 1;
        for (const keyword of card.keywords) {
          const normalized = keyword.trim().toLowerCase();
          keywordCounts[normalized] =
            (keywordCounts[normalized] ?? 0) + quantity;
        }
        for (const family of inferEffectFamilies({
          typeLine: card.typeLine,
          oracleText: card.oracleText,
          keywords: card.keywords,
        })) {
          effectFamilyDistribution[family] =
            (effectFamilyDistribution[family] ?? 0) + quantity;
        }
        for (const signal of inferArchetypeSignals({
          typeLine: card.typeLine,
          oracleText: card.oracleText,
          keywords: card.keywords,
        })) {
          archetypeSignals.add(signal);
        }
        const colors =
          card.colorIdentity.length > 0 ? card.colorIdentity : ["C"];
        const colorShare = quantity / colors.length;
        for (const color of colors) {
          colorDistribution[color] =
            (colorDistribution[color] ?? 0) + colorShare;
        }
        const bucket = manaCurveBucket(card.manaValue);
        manaCurve[bucket] = (manaCurve[bucket] ?? 0) + quantity;
        for (const creatureType of extractCreatureTypes(card.typeLine)) {
          for (let copy = 0; copy < quantity; copy += 1)
            creatureTypes.push(creatureType);
        }
        return {
          oracle_id: card.oracleId,
          name: card.name,
          keywords: card.keywords,
          oracle_text: card.oracleText ?? "",
          data_version: card.dataVersion,
          quantity,
          mana_value: card.manaValue,
          color_identity: card.colorIdentity,
          type_line: card.typeLine,
          power: card.power,
          toughness: card.toughness,
        };
      });

      runtimeContext = {
        keyword_density: Object.fromEntries(
          Object.entries(keywordCounts).map(([keyword, count]) => [
            keyword,
            totalCards > 0 ? count / totalCards : 0,
          ]),
        ),
        archetype_signals: [...archetypeSignals].sort(),
        effect_family_distribution: effectFamilyDistribution,
        color_distribution: colorDistribution,
        mana_curve: manaCurve,
        creature_types: creatureTypes.sort(),
        user_tags: [],
        locked_card_oracle_ids: [...new Set(locked_card_oracle_ids)].sort(),
        context_cards: hydratedContextCards,
        keyword_synergies: storedSynergies.map((synergy) => ({
          id: synergy.id,
          ability_one: synergy.abilityOne.name,
          ability_two: synergy.abilityTwo.name,
          description: synergy.description,
          weight: synergy.weight,
        })),
        ability_synergy_context_cards: hydratedContextCards,
      };
      runtimeContextHash = sha256Hex(canonicalJson(runtimeContext));
    }

    // Calculate requestHash
    const requestHashPayload = {
      evaluationOutputSchemaVersion: EVALUATION_OUTPUT_SCHEMA_VERSION,
      datasetContentHash: dataset.contentHash,
      baselineVariantKey: baseline_variant_key,
      mode,
      thresholds,
      candidatePolicy: candidate_policy,
      runtimeContextHash,
      variants: validatedVariants.map((v) => ({
        variantKey: v.variantKey,
        strategyFingerprint: v.strategyFingerprint,
      })),
    };
    const requestHash = sha256Hex(canonicalJson(requestHashPayload));

    // Never enqueue duplicate work for an identical run that is already
    // waiting or executing. `force_recompute` bypasses completed-run reuse,
    // but it should not create parallel copies of the same active request.
    const activeRun = await db().evaluationRun.findFirst({
      where: {
        datasetId: id,
        requestHash,
        status: { in: ["PENDING", "RUNNING"] },
      },
      orderBy: { createdAt: "desc" },
    });
    if (activeRun) {
      return c.json(
        {
          run_id: activeRun.id,
          status: activeRun.status,
          reused: true,
        },
        202,
      );
    }

    // Check for identical completed run
    if (!force_recompute) {
      const existingRun = await db().evaluationRun.findFirst({
        where: {
          datasetId: id,
          requestHash,
          status: "COMPLETED",
        },
        include: {
          variants: true,
        },
      });

      if (existingRun) {
        return c.json(
          {
            run_id: existingRun.id,
            status: existingRun.status,
            reused: true,
            summary: existingRun.comparisonSummary,
          },
          200,
        );
      }
    }

    // Create new evaluation run and variant records
    const run = await db().evaluationRun.create({
      data: {
        datasetId: id,
        datasetContentHash: dataset.contentHash,
        status: "PENDING",
        mode,
        baselineVariantKey: baseline_variant_key,
        requestHash,
        thresholds: thresholds as any,
        runtimeContext: j(runtimeContext),
        runtimeContextHash,
        suiteId: suite_id ?? null,
        variants: {
          create: validatedVariants.map((v) => ({
            variantKey: v.variantKey,
            strategyKey: v.strategyKey,
            strategyFamily: v.strategyFamily,
            strategyVersion: v.strategyVersion,
            strategyFingerprint: v.strategyFingerprint,
            configHash: v.configHash,
            config: v.config as any,
            status: "PENDING",
          })),
        },
      },
      include: {
        variants: true,
      },
    });

    // Enqueue evaluation_run job
    const job = await db().job.create({
      data: {
        type: "evaluation_run",
        status: "PENDING",
        payload: j({ runId: run.id }),
        clientId,
      },
    });

    return c.json(
      {
        run_id: run.id,
        job_id: job.id,
        status: "PENDING",
        reused: false,
      },
      202,
    );
  },
);

// GET /v1/evaluations/runs/:runId — run status & summary
evaluationsRouter.get("/runs/:runId", async (c) => {
  const { runId } = c.req.param();

  const run = await db().evaluationRun.findUnique({
    where: { id: runId },
    include: {
      dataset: {
        select: {
          id: true,
          name: true,
          externalKey: true,
          revision: true,
          contentHash: true,
        },
      },
      suite: {
        select: {
          id: true,
          name: true,
          description: true,
        },
      },
      variants: true,
    },
  });

  if (!run) {
    return c.json(
      { code: "NOT_FOUND", message: `Run ${runId} not found` },
      404,
    );
  }

  return c.json({
    ...run,
    setup: evaluationRunSetup(run),
  });
});

// GET /v1/evaluations/runs/:runId/cases — case results with filtering
evaluationsRouter.get("/runs/:runId/cases", async (c) => {
  const { runId } = c.req.param();
  const baselineKey = c.req.query("baseline_variant_key");
  const candidateKey = c.req.query("candidate_variant_key");
  const changeFilter = c.req.query("change");
  const labelFilter = c.req.query("label");
  const search = c.req.query("search")?.toLowerCase();

  const run = await db().evaluationRun.findUnique({
    where: { id: runId },
    include: {
      dataset: {
        include: { cases: true },
      },
      variants: {
        include: { caseResults: true },
      },
    },
  });

  if (!run) {
    return c.json(
      { code: "NOT_FOUND", message: `Run ${runId} not found` },
      404,
    );
  }

  const isStandaloneRun = run.variants.length === 1 && !candidateKey;
  const standaloneBaseline = isStandaloneRun
    ? run.variants.find(
        (variant) =>
          variant.variantKey === (baselineKey ?? run.baselineVariantKey),
      )
    : null;
  const comparisonVariants = isStandaloneRun
    ? null
    : resolveComparisonVariants(
        run.variants,
        run.baselineVariantKey,
        baselineKey,
        candidateKey,
      );
  if (
    (!isStandaloneRun && !comparisonVariants) ||
    (isStandaloneRun && !standaloneBaseline)
  ) {
    return c.json(
      {
        code: "INVALID_COMPARISON_VARIANTS",
        message: isStandaloneRun
          ? "The requested variant was not found in this run."
          : "Baseline and candidate must identify two different variants in this run.",
      },
      400,
    );
  }
  const baselineVariant = standaloneBaseline ?? comparisonVariants!.baseline;
  const candidateVariant = comparisonVariants?.candidate ?? null;

  const orderedVariants = [
    baselineVariant,
    ...run.variants.filter(
      (variant) =>
        variant.variantKey !== baselineVariant.variantKey &&
        variant.variantKey === candidateVariant?.variantKey,
    ),
    ...run.variants.filter(
      (variant) =>
        variant.variantKey !== baselineVariant.variantKey &&
        variant.variantKey !== candidateVariant?.variantKey,
    ),
  ];
  const comparisonCandidateVariants = orderedVariants.filter(
    (variant) => variant.variantKey !== baselineVariant.variantKey,
  );
  const resultsMapsByVariant = new Map(
    orderedVariants.map((variant) => [
      variant.variantKey,
      new Map(
        variant.caseResults.map((result) => [result.evaluationCaseId, result]),
      ),
    ]),
  );
  const deltasByCandidateVariant = new Map(
    comparisonCandidateVariants.map((variant) => [
      variant.variantKey,
      ((run.comparisonSummary as any)?.[variant.variantKey]?.caseDeltas ??
        {}) as Record<string, unknown>,
    ]),
  );

  const baseResultsMap = new Map(
    baselineVariant?.caseResults.map((cr) => [cr.evaluationCaseId, cr]) ?? [],
  );
  const candResultsMap = new Map(
    candidateVariant?.caseResults.map((cr) => [cr.evaluationCaseId, cr]) ?? [],
  );

  const comparisonSummary = candidateVariant
    ? (run.comparisonSummary as any)?.[candidateVariant.variantKey]
    : null;
  const caseDeltas = comparisonSummary?.caseDeltas ?? {};

  let items = run.dataset.cases.map((cas) => {
    const baseRes = baseResultsMap.get(cas.id);
    const candRes = candResultsMap.get(cas.id);
    const delta = candidateVariant
      ? (caseDeltas[cas.id] ?? {
          verdict: "unchanged",
          reasons: [],
          scoreDelta: null,
          rankDelta: null,
        })
      : null;
    const resultsByVariant = Object.fromEntries(
      orderedVariants.map((variant) => [
        variant.variantKey,
        resultsMapsByVariant.get(variant.variantKey)?.get(cas.id) ?? null,
      ]),
    );
    const comparisonDeltasByVariant = Object.fromEntries(
      comparisonCandidateVariants.map((variant) => [
        variant.variantKey,
        deltasByCandidateVariant.get(variant.variantKey)?.[cas.id] ?? {
          verdict: "unchanged",
          reasons: [],
          scoreDelta: null,
          rankDelta: null,
        },
      ]),
    );
    const changeAssessmentsByVariant = Object.fromEntries(
      comparisonCandidateVariants.map((variant) => {
        const candidateResult =
          resultsMapsByVariant.get(variant.variantKey)?.get(cas.id) ?? null;
        const variantDelta = comparisonDeltasByVariant[variant.variantKey];
        return [
          variant.variantKey,
          buildChangeAssessment(
            cas,
            baseRes ?? null,
            candidateResult,
            variantDelta,
          ),
        ];
      }),
    );
    const changeAssessment = candidateVariant
      ? changeAssessmentsByVariant[candidateVariant.variantKey]
      : null;

    return {
      caseId: cas.id,
      caseType: cas.caseType,
      lastRunAt: (run.completedAt ?? run.createdAt).toISOString(),
      externalCaseKey: cas.externalCaseKey,
      sourceName: cas.sourceName,
      candidateName: cas.candidateName,
      expectedLabel: cas.expectedLabel,
      expectedClassificationSet: cas.expectedClassificationSet,
      relevanceGrade: cas.relevanceGrade,
      includeInStrictTraining: cas.includeInStrictTraining,
      notes: cas.notes,
      metadata: cas.metadata,
      baselineResult: baseRes ?? null,
      candidateResult: candRes ?? null,
      delta,
      expectedChange: changeAssessment?.expectedChange ?? null,
      expectedChangeReason: changeAssessment?.expectedReason ?? null,
      changeAssessment,
      resultsByVariant,
      deltasByVariant: comparisonDeltasByVariant,
      changeAssessmentsByVariant,
    };
  });

  if (labelFilter) {
    items = items.filter((item) => item.expectedLabel === labelFilter);
  }

  if (changeFilter) {
    items = items.filter((item) => item.delta?.verdict === changeFilter);
  }

  if (search) {
    items = items.filter(
      (item) =>
        item.sourceName.toLowerCase().includes(search) ||
        item.candidateName.toLowerCase().includes(search),
    );
  }

  return c.json({
    runId,
    createdAt: run.createdAt.toISOString(),
    completedAt: run.completedAt?.toISOString() ?? null,
    baselineVariantKey: baselineVariant?.variantKey,
    candidateVariantKey: candidateVariant?.variantKey ?? null,
    variantKeys: orderedVariants.map((variant) => variant.variantKey),
    candidateVariantKeys: comparisonCandidateVariants.map(
      (variant) => variant.variantKey,
    ),
    total: items.length,
    items,
  });
});

// GET /v1/evaluations/runs/:runId/compare — compare baseline vs candidate
evaluationsRouter.get("/runs/:runId/compare", async (c) => {
  const { runId } = c.req.param();
  const baselineKey = c.req.query("baseline");
  const candidateKey = c.req.query("candidate");

  const run = await db().evaluationRun.findUnique({
    where: { id: runId },
    include: {
      variants: true,
    },
  });

  if (!run) {
    return c.json(
      { code: "NOT_FOUND", message: `Run ${runId} not found` },
      404,
    );
  }

  const comparisonVariants = resolveComparisonVariants(
    run.variants,
    run.baselineVariantKey,
    baselineKey,
    candidateKey,
  );
  if (!comparisonVariants) {
    return c.json(
      {
        code: "INVALID_COMPARISON_VARIANTS",
        message:
          "Baseline and candidate must identify two different variants in this run.",
      },
      400,
    );
  }
  const baseline = comparisonVariants.baseline.variantKey;
  const candidate = comparisonVariants.candidate.variantKey;

  const comparison = (run.comparisonSummary as any)?.[candidate ?? ""] ?? null;

  return c.json({
    runId,
    baselineVariantKey: baseline,
    candidateVariantKey: candidate,
    comparison,
  });
});

// GET /v1/evaluations/:id — get dataset with cases and recent runs
evaluationsRouter.get("/:id", async (c) => {
  const { id } = c.req.param();

  const dataset = await db().evaluationDataset.findUnique({
    where: { id },
    include: {
      _count: { select: { cases: true, runs: true } },
      cases: { take: 50 },
      runs: {
        orderBy: { createdAt: "desc" },
        take: 10,
        include: { variants: true },
      },
    },
  });

  if (!dataset) {
    return c.json(
      { code: "NOT_FOUND", message: `Evaluation dataset ${id} not found` },
      404,
    );
  }

  return c.json(dataset);
});
