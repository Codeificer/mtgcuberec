/**
 * Cube optimization processor.
 *
 * Implements Section 8 (Cube / Deck Analysis) and Section 24.1 (Runtime Context Scoring).
 * - Parses the submitted card list
 * - Resolves oracle IDs
 * - Computes runtime cube context signals
 * - Applies context-adjusted scoring to find per-card recommendations
 * - Stores CubeRecommendationRecord rows
 */

import { getMtgDb } from "@repo/mtg-db";
import type { PairAnalysisDimensions, RuntimeCubeContext } from "@repo/mtg-types";
import { parseCardList, isViableReplacementTypeLine } from "@repo/mtg-domain";
import { scoreReplacement } from "@repo/mtg-scoring";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const j = (v: unknown) => v as any;
import type { VectorInput } from "@repo/mtg-scoring";

const db = getMtgDb();
const SCORING_VERSION = "1.0";

interface CubeOptimizePayload {
  analysisId: string;
  projectId: string;
}

async function resolveOracleId(name: string): Promise<string | null> {
  const card = await db.card.findFirst({
    where: { name: { equals: name, mode: "insensitive" } },
    select: { oracleId: true },
  });
  return card?.oracleId ?? null;
}

function buildRuntimeContext(
  cards: Array<{ keywords: string[]; colors: string[]; manaValue: number; typeLine: string }>
): RuntimeCubeContext {
  const keywordCounts: Record<string, number> = {};
  const colorDist: Record<string, number> = {};
  const manaCurve: Record<number, number> = {};

  for (const card of cards) {
    for (const kw of card.keywords) {
      keywordCounts[kw] = (keywordCounts[kw] ?? 0) + 1;
    }
    for (const c of card.colors) {
      colorDist[c] = (colorDist[c] ?? 0) + 1;
    }
    const mv = Math.round(card.manaValue);
    manaCurve[mv] = (manaCurve[mv] ?? 0) + 1;
  }

  const total = cards.length;
  const keywordDensity: Record<string, number> = {};
  for (const [kw, count] of Object.entries(keywordCounts)) {
    keywordDensity[kw] = count / total;
  }

  return {
    keyword_density: keywordDensity,
    archetype_signals: Object.keys(keywordDensity).filter((k) => keywordDensity[k] > 0.1),
    effect_family_distribution: {},
    color_distribution: colorDist,
    mana_curve: manaCurve,
    creature_types: [],
    user_tags: [],
  };
}

export async function cubeOptimizeProcessor(
  jobId: string,
  payload: unknown
): Promise<void> {
  const { analysisId, projectId } = payload as CubeOptimizePayload;

  const setProgress = (p: number) =>
    db.job.update({ where: { id: jobId }, data: { progress: p } });

  const project = await db.cubeProject.findUnique({ where: { id: projectId } });
  if (!project) throw new Error(`Project not found: ${projectId}`);

  await db.cubeAnalysis.update({
    where: { id: analysisId },
    data: { status: "RUNNING" },
  });

  // 1. Parse card list
  const entries = parseCardList(project.cardList);
  await setProgress(10);

  // 2. Resolve oracle IDs
  const resolvedCards: Array<{
    name: string;
    oracleId: string | null;
    quantity: number;
  }> = [];

  for (const entry of entries) {
    const oracleId = await resolveOracleId(entry.name);
    resolvedCards.push({ name: entry.name, oracleId, quantity: entry.quantity });
  }

  const validCards = resolvedCards.filter((c) => c.oracleId !== null) as Array<{
    name: string;
    oracleId: string;
    quantity: number;
  }>;

  await setProgress(20);

  // 3. Build runtime cube context from full card details
  const oracleIds = validCards.map((c) => c.oracleId);
  const cardDetails = await db.card.findMany({
    where: { oracleId: { in: oracleIds } },
    select: { oracleId: true, keywords: true, colors: true, manaValue: true, typeLine: true },
  });
  const typeLineByOracleId = new Map(
    cardDetails.map((card) => [card.oracleId, card.typeLine])
  );

  const cubeContext = buildRuntimeContext(cardDetails);
  await setProgress(30);

  // 4. Load scoring profile
  const activeScoringVersion = await db.scoringVersion.findFirst({ where: { isActive: true } });
  const profile = (activeScoringVersion?.vectorConfigs as unknown as Parameters<typeof scoreReplacement>[2]) ?? {
    id: "default",
    version: SCORING_VERSION,
    name: "Default",
    vectors: [
      { id: "power", version: "1.0", label: "Power", description: "", weight: 0.5, is_hard_constraint: false },
      { id: "same_color", version: "1.0", label: "Same Color", description: "", weight: 0.3, is_hard_constraint: false },
      { id: "budget", version: "1.0", label: "Budget", description: "", weight: 0.2, is_hard_constraint: false },
    ],
    color_change_penalty: 0.3,
    confidence_threshold: 0.5,
    recommendation_threshold: 40,
    max_results: 10,
  };

  // 5. For each card, find top replacement candidates and score with context
  let processed = 0;
  for (const cubeCard of validCards) {
    const edges = await db.replacementEdge.findMany({
      where: {
        sourceOracleId: cubeCard.oracleId,
        replacementScore: { gte: 30 },
        NOT: { candidateOracleId: { in: oracleIds } }, // don't recommend cards already in cube
      },
      orderBy: { replacementScore: "desc" },
      take: 20,
      include: {
        source: { select: { colors: true } },
        candidate: { select: { colors: true, keywords: true, typeLine: true } },
        pairAnalysis: true,
      },
    });

    const sourceTypeLine = typeLineByOracleId.get(cubeCard.oracleId) ?? "";
    const eligibleEdges = edges.filter((edge) =>
      isViableReplacementTypeLine(sourceTypeLine, edge.candidate.typeLine)
    );

    let rank = 1;
    for (const edge of eligibleEdges) {
      const pair = edge.pairAnalysis;
      if (!pair) continue;

      const dims: PairAnalysisDimensions = {
        functional_similarity: pair.functionalSimilarity,
        mana_efficiency_delta: pair.manaEfficiencyAtoB,
        effect_magnitude_delta: pair.effectMagnitudeAtoB,
        target_flexibility_delta: pair.targetFlexibilityAtoB,
        timing_quality_delta: pair.timingQualityAtoB,
        reliability_delta: pair.reliabilityAtoB,
        additional_upside: pair.additionalUpsideAtoB,
        drawbacks: pair.drawbacksAtoB,
        stat_quality_delta: pair.statQualityAtoB,
        keyword_quality_delta: pair.keywordQualityAtoB,
        modal_flexibility_delta: pair.modalFlexibilityAtoB,
        color_distance: pair.colorDistance,
        color_relationship: pair.colorRelationship as PairAnalysisDimensions["color_relationship"],
        confidence: pair.confidence,
      };

      const vecInput: Omit<VectorInput, "dims"> = {
        sourceColors: edge.source.colors,
        candidateColors: edge.candidate.colors,
        priceDelta: edge.priceDelta,
        sourcePriceUsd: null,
        candidatePriceUsd: null,
        sourceThemes: [],
        candidateThemes: edge.candidate.keywords,
      };

      // Apply runtime context — does NOT modify stored edge
      const contextScoring = scoreReplacement(dims, vecInput, profile, cubeContext);

      if (contextScoring.scores.replacement >= (profile.recommendation_threshold ?? 40)) {
        await db.cubeRecommendationRecord.upsert({
          where: {
            analysisId_sourceOracleId_candidateOracleId: {
              analysisId,
              sourceOracleId: cubeCard.oracleId,
              candidateOracleId: edge.candidateOracleId,
            },
          },
          create: {
            analysisId,
            sourceOracleId: cubeCard.oracleId,
            candidateOracleId: edge.candidateOracleId,
            scores: j(contextScoring.scores),
            classification: contextScoring.classification,
            priceDelta: edge.priceDelta,
            confidence: contextScoring.confidence,
            reason: j(contextScoring.reason),
            contextBonuses: j(contextScoring.contextBonuses),
            rank,
          },
          update: {
            scores: j(contextScoring.scores),
            rank,
          },
        });
        rank++;
      }
    }

    processed++;
    if (processed % 10 === 0) {
      await setProgress(30 + Math.round((processed / validCards.length) * 65));
    }
  }

  await db.cubeAnalysis.update({
    where: { id: analysisId },
    data: {
      status: "COMPLETED",
      completedAt: new Date(),
      runtimeContext: j(cubeContext),
    },
  });

  console.log(
    `[CubeOptimize] Analysis ${analysisId}: processed ${processed}/${validCards.length} cards`
  );
}
