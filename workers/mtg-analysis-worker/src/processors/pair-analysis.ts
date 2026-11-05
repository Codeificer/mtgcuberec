/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Pair analysis processor.
 *
 * Implements Section 6 (Similarity, Pair Analysis, and Scoring).
 * - Loads two cards' effective semantics
 * - Computes atomic dimension deltas (deterministic)
 * - Stores PairAnalysis record (reusable, direction-independent)
 * - Creates two directional ReplacementEdge records (A→B and B→A)
 *
 * Concurrency note: Both the PairAnalysis and ReplacementEdge upserts use
 * raw `INSERT … ON CONFLICT DO UPDATE` so that concurrent workers processing
 * the same canonical pair (duplicate jobs) never race on a unique constraint.
 * Prisma's upsert() is two round-trips (SELECT + INSERT/UPDATE) and is NOT
 * safe under concurrent inserts against a unique index.
 */

import { getMtgDb } from "@repo/mtg-db";
import type { PairAnalysisDimensions } from "@repo/mtg-types";
import {
  colorRelationship,
  colorDistance,
  derivePowerScore,
  isViableReplacementTypeLine,
} from "@repo/mtg-domain";
import { scoreReplacement } from "@repo/mtg-scoring";
import type { VectorInput } from "@repo/mtg-scoring";

const db = getMtgDb();
const ANALYSIS_VERSION = "1.0";
const PARSER_VERSION = "1.0";
const SCORING_VERSION = "1.0";

// ── Scoring profile cache ─────────────────────────────────────────────────────
// The active scoring profile is fetched once per process lifetime.
// It almost never changes during a run, and fetching it per-pair wastes a DB
// round-trip on every one of the millions of analyze_pair jobs.
let _scoringProfileCache: Awaited<ReturnType<typeof fetchDefaultScoringProfile>> | null = null;

async function fetchDefaultScoringProfile() {
  const active = await db.scoringVersion.findFirst({ where: { isActive: true } });
  if (active) {
    return active.vectorConfigs as unknown as Parameters<typeof scoreReplacement>[2];
  }
  return {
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
    max_results: 20,
  };
}

async function getDefaultScoringProfile() {
  if (!_scoringProfileCache) {
    _scoringProfileCache = await fetchDefaultScoringProfile();
  }
  return _scoringProfileCache;
}

interface PairAnalysisPayload {
  card_a_oracle_id: string;
  card_b_oracle_id: string;
}

function parsePairAnalysisPayload(payload: unknown): PairAnalysisPayload {
  const input =
    payload && typeof payload === "object"
      ? (payload as Record<string, unknown>)
      : {};

  // Accept the incorrectly-cased fields emitted by older evaluation_prepare
  // jobs so any jobs that were already queued can still be processed.
  const cardA = input.card_a_oracle_id ?? input.cardA_oracle_id;
  const cardB = input.card_b_oracle_id ?? input.cardB_oracle_id;
  const missing: string[] = [];
  if (typeof cardA !== "string" || cardA.trim().length === 0) {
    missing.push("card_a_oracle_id");
  }
  if (typeof cardB !== "string" || cardB.trim().length === 0) {
    missing.push("card_b_oracle_id");
  }
  if (missing.length > 0) {
    throw new Error(
      `Invalid analyze_pair payload: missing or invalid ${missing.join(", ")}`
    );
  }

  return {
    card_a_oracle_id: (cardA as string).trim(),
    card_b_oracle_id: (cardB as string).trim(),
  };
}

interface ParsedEffect {
  effect_type: string;
  amount: string | null;
  targets: string[];
  timing: string;
  optional: boolean;
}

function safeEffects(parse: unknown): ParsedEffect[] {
  if (!Array.isArray(parse)) return [];
  return parse as ParsedEffect[];
}

function effectMagnitudeDelta(aEffects: ParsedEffect[], bEffects: ParsedEffect[]): number {
  // Simple: compare first damage effect amounts
  const aDamage = aEffects.find((e) => e.effect_type === "DAMAGE");
  const bDamage = bEffects.find((e) => e.effect_type === "DAMAGE");
  if (aDamage && bDamage) {
    const aAmt = parseInt(aDamage.amount ?? "0", 10) || 0;
    const bAmt = parseInt(bDamage.amount ?? "0", 10) || 0;
    return (bAmt - aAmt) * 10; // normalize to approx ±20 range
  }
  return 0;
}

function targetFlexibilityDelta(aEffects: ParsedEffect[], bEffects: ParsedEffect[]): number {
  const flexScore = (effects: ParsedEffect[]) => {
    const targets = effects.flatMap((e) => e.targets);
    if (targets.some((t) => t.includes("planeswalker"))) return 30;
    if (targets.some((t) => t.includes("player"))) return 20;
    if (targets.some((t) => t.includes("permanent"))) return 25;
    if (targets.some((t) => t.includes("creature"))) return 15;
    return 10;
  };
  return flexScore(bEffects) - flexScore(aEffects);
}

function timingDelta(aEffects: ParsedEffect[], bEffects: ParsedEffect[]): number {
  const score = (effects: ParsedEffect[]) => {
    const t = effects[0]?.timing ?? "sorcery";
    if (t === "instant") return 20;
    if (t === "etb") return 15;
    if (t === "triggered") return 12;
    if (t === "activated") return 10;
    if (t === "sorcery") return 5;
    return 8;
  };
  return score(bEffects) - score(aEffects);
}

function functionalSimilarity(
  aEffects: ParsedEffect[],
  bEffects: ParsedEffect[]
): number {
  if (aEffects.length === 0 && bEffects.length === 0) return 80; // both vanilla
  if (aEffects.length === 0 || bEffects.length === 0) return 20;

  const aTypes = new Set(aEffects.map((e) => e.effect_type));
  const bTypes = new Set(bEffects.map((e) => e.effect_type));

  const intersection = [...aTypes].filter((t) => bTypes.has(t)).length;
  const union = new Set([...aTypes, ...bTypes]).size;

  return Math.round((intersection / union) * 100);
}

function manaEfficiencyDelta(
  aManaValue: number,
  bManaValue: number,
  aEffectCount: number,
  bEffectCount: number
): number {
  // Positive = B is more mana efficient
  if (aManaValue === 0 && bManaValue === 0) return 0;
  const aEff = aManaValue > 0 ? aEffectCount / aManaValue : aEffectCount;
  const bEff = bManaValue > 0 ? bEffectCount / bManaValue : bEffectCount;
  return Math.round((bEff - aEff) * 20);
}

function statDelta(
  aPower: string | null, aToughness: string | null,
  bPower: string | null, bToughness: string | null
): number {
  const numPow = (s: string | null) => (s && s !== "*" ? parseInt(s, 10) || 0 : 0);
  const aScore = numPow(aPower) + numPow(aToughness);
  const bScore = numPow(bPower) + numPow(bToughness);
  return (bScore - aScore) * 3;
}

function computeConfidence(
  statusA: string,
  statusB: string,
  similarity: number
): number {
  if (statusA === "NEEDS_REVIEW" || statusB === "NEEDS_REVIEW") return 0.4;
  if (statusA === "PARTIAL" || statusB === "PARTIAL") return 0.65;
  if (similarity < 30) return 0.5;
  return 0.92;
}

export async function pairAnalysisProcessor(
  _jobId: string,
  payload: unknown
): Promise<void> {
  const { card_a_oracle_id, card_b_oracle_id } = parsePairAnalysisPayload(payload);

  // Canonical ordering (lexicographic)
  const [canonA, canonB] =
    card_a_oracle_id < card_b_oracle_id
      ? [card_a_oracle_id, card_b_oracle_id]
      : [card_b_oracle_id, card_a_oracle_id];

  const [cardA, cardB] = await Promise.all([
    db.card.findUnique({ where: { oracleId: canonA }, include: { semantics: { orderBy: { parsedAt: "desc" }, take: 1 } } }),
    db.card.findUnique({ where: { oracleId: canonB }, include: { semantics: { orderBy: { parsedAt: "desc" }, take: 1 } } }),
  ]);

  if (!cardA || !cardB) throw new Error(`Cards not found: ${canonA}, ${canonB}`);

  const semA = cardA.semantics[0];
  const semB = cardB.semantics[0];

  const effectsA = safeEffects(semA?.effectiveParse);
  const effectsB = safeEffects(semB?.effectiveParse);
  const statusA = semA?.parseStatus ?? "NEEDS_REVIEW";
  const statusB = semB?.parseStatus ?? "NEEDS_REVIEW";

  // Compute atomic dimensions (A→B direction)
  const manaAtoB = manaEfficiencyDelta(cardA.manaValue, cardB.manaValue, effectsA.length, effectsB.length);
  const effectMagAtoB = effectMagnitudeDelta(effectsA, effectsB);
  const targetFlexAtoB = targetFlexibilityDelta(effectsA, effectsB);
  const timingAtoB = timingDelta(effectsA, effectsB);
  const statAtoB = statDelta(cardA.power, cardA.toughness, cardB.power, cardB.toughness);
  const similarity = functionalSimilarity(effectsA, effectsB);
  const colDist = colorDistance(cardA.colors, cardB.colors);
  const colRel = colorRelationship(cardA.colors, cardB.colors);
  const confidence = computeConfidence(statusA, statusB, similarity);

  const pairData = {
    cardAOracleId: canonA,
    cardBOracleId: canonB,
    functionalSimilarity: similarity,
    // A→B
    manaEfficiencyAtoB: manaAtoB,
    effectMagnitudeAtoB: effectMagAtoB,
    targetFlexibilityAtoB: targetFlexAtoB,
    timingQualityAtoB: timingAtoB,
    reliabilityAtoB: 0,
    additionalUpsideAtoB: 0,
    drawbacksAtoB: 0,
    statQualityAtoB: statAtoB,
    keywordQualityAtoB: 0,
    modalFlexibilityAtoB: 0,
    // B→A (reversed)
    manaEfficiencyBtoA: -manaAtoB,
    effectMagnitudeBtoA: -effectMagAtoB,
    targetFlexibilityBtoA: -targetFlexAtoB,
    timingQualityBtoA: -timingAtoB,
    reliabilityBtoA: 0,
    additionalUpsideBtoA: 0,
    drawbacksBtoA: 0,
    statQualityBtoA: -statAtoB,
    keywordQualityBtoA: 0,
    modalFlexibilityBtoA: 0,
    // Shared
    colorDistance: colDist,
    colorRelationship: colRel,
    confidence,
    parserVersion: PARSER_VERSION,
    analysisVersion: ANALYSIS_VERSION,
    needsReview: confidence < 0.5,
  };

  // Atomic upsert — safe under concurrent duplicate jobs on the same pair.
  // Prisma's upsert() does SELECT + INSERT/UPDATE in two round-trips, which
  // races against a @@unique constraint when two workers start simultaneously.
  const [pair] = await db.$queryRawUnsafe<Array<{ id: string; needs_review: boolean }>>(
    `INSERT INTO pair_analyses (
       id,
       "cardAOracleId", "cardBOracleId",
       "functionalSimilarity",
       "manaEfficiencyAtoB",    "effectMagnitudeAtoB",   "targetFlexibilityAtoB",
       "timingQualityAtoB",     "reliabilityAtoB",        "additionalUpsideAtoB",
       "drawbacksAtoB",         "statQualityAtoB",        "keywordQualityAtoB",
       "modalFlexibilityAtoB",
       "manaEfficiencyBtoA",    "effectMagnitudeBtoA",   "targetFlexibilityBtoA",
       "timingQualityBtoA",     "reliabilityBtoA",        "additionalUpsideBtoA",
       "drawbacksBtoA",         "statQualityBtoA",        "keywordQualityBtoA",
       "modalFlexibilityBtoA",
       "colorDistance", "colorRelationship",
       confidence, "parserVersion", "analysisVersion", "needsReview"
     ) VALUES (
       gen_random_uuid(),
       $1, $2,
       $3,
       $4,  $5,  $6,
       $7,  $8,  $9,
       $10, $11, $12,
       $13,
       $14, $15, $16,
       $17, $18, $19,
       $20, $21, $22,
       $23,
       $24, $25,
       $26, $27, $28, $29
     )
     ON CONFLICT ("cardAOracleId", "cardBOracleId") DO UPDATE SET
       "functionalSimilarity"   = EXCLUDED."functionalSimilarity",
       "manaEfficiencyAtoB"     = EXCLUDED."manaEfficiencyAtoB",
       "effectMagnitudeAtoB"    = EXCLUDED."effectMagnitudeAtoB",
       "targetFlexibilityAtoB"  = EXCLUDED."targetFlexibilityAtoB",
       "timingQualityAtoB"      = EXCLUDED."timingQualityAtoB",
       "reliabilityAtoB"        = EXCLUDED."reliabilityAtoB",
       "additionalUpsideAtoB"   = EXCLUDED."additionalUpsideAtoB",
       "drawbacksAtoB"          = EXCLUDED."drawbacksAtoB",
       "statQualityAtoB"        = EXCLUDED."statQualityAtoB",
       "keywordQualityAtoB"     = EXCLUDED."keywordQualityAtoB",
       "modalFlexibilityAtoB"   = EXCLUDED."modalFlexibilityAtoB",
       "manaEfficiencyBtoA"     = EXCLUDED."manaEfficiencyBtoA",
       "effectMagnitudeBtoA"    = EXCLUDED."effectMagnitudeBtoA",
       "targetFlexibilityBtoA"  = EXCLUDED."targetFlexibilityBtoA",
       "timingQualityBtoA"      = EXCLUDED."timingQualityBtoA",
       "reliabilityBtoA"        = EXCLUDED."reliabilityBtoA",
       "additionalUpsideBtoA"   = EXCLUDED."additionalUpsideBtoA",
       "drawbacksBtoA"          = EXCLUDED."drawbacksBtoA",
       "statQualityBtoA"        = EXCLUDED."statQualityBtoA",
       "keywordQualityBtoA"     = EXCLUDED."keywordQualityBtoA",
       "modalFlexibilityBtoA"   = EXCLUDED."modalFlexibilityBtoA",
       "colorDistance"          = EXCLUDED."colorDistance",
       "colorRelationship"      = EXCLUDED."colorRelationship",
       confidence               = EXCLUDED.confidence,
       "parserVersion"          = EXCLUDED."parserVersion",
       "analysisVersion"        = EXCLUDED."analysisVersion",
       "needsReview"            = EXCLUDED."needsReview",
       "analyzedAt"             = now()
     RETURNING id, "needsReview" AS needs_review`,
    canonA, canonB,
    pairData.functionalSimilarity,
    pairData.manaEfficiencyAtoB,    pairData.effectMagnitudeAtoB,   pairData.targetFlexibilityAtoB,
    pairData.timingQualityAtoB,     pairData.reliabilityAtoB,        pairData.additionalUpsideAtoB,
    pairData.drawbacksAtoB,         pairData.statQualityAtoB,        pairData.keywordQualityAtoB,
    pairData.modalFlexibilityAtoB,
    pairData.manaEfficiencyBtoA,    pairData.effectMagnitudeBtoA,   pairData.targetFlexibilityBtoA,
    pairData.timingQualityBtoA,     pairData.reliabilityBtoA,        pairData.additionalUpsideBtoA,
    pairData.drawbacksBtoA,         pairData.statQualityBtoA,        pairData.keywordQualityBtoA,
    pairData.modalFlexibilityBtoA,
    pairData.colorDistance,         pairData.colorRelationship,
    pairData.confidence,            pairData.parserVersion,          pairData.analysisVersion,
    pairData.needsReview,
  );

  // If low confidence — create review item (upsert by referenceId to avoid duplicates
  // if two concurrent jobs both land here for the same pair)
  if (pair.needs_review) {
    try {
      await db.reviewItem.upsert({
        where: { referenceId: pair.id },
        create: {
          itemType: "pair_analysis",
          referenceId: pair.id,
          reason: `Low confidence (${confidence.toFixed(2)}) pair analysis`,
          priority: 2,
          proposedData: { pair_id: pair.id },
          confidence,
        },
        update: {},
      });
    } catch {
      // Ignore conflict / concurrency duplicate
    }
  }

  // Build directional ReplacementEdges
  const profile = await getDefaultScoringProfile();

  const dimsAtoB: PairAnalysisDimensions = {
    functional_similarity: similarity,
    mana_efficiency_delta: manaAtoB,
    effect_magnitude_delta: effectMagAtoB,
    target_flexibility_delta: targetFlexAtoB,
    timing_quality_delta: timingAtoB,
    reliability_delta: 0,
    additional_upside: 0,
    drawbacks: 0,
    stat_quality_delta: statAtoB,
    keyword_quality_delta: 0,
    modal_flexibility_delta: 0,
    color_distance: colDist,
    color_relationship: colRel,
    confidence,
  };

  const dimsBtoA: PairAnalysisDimensions = {
    ...dimsAtoB,
    mana_efficiency_delta: -manaAtoB,
    effect_magnitude_delta: -effectMagAtoB,
    target_flexibility_delta: -targetFlexAtoB,
    timing_quality_delta: -timingAtoB,
    stat_quality_delta: -statAtoB,
  };

  const vectorInput: Omit<VectorInput, "dims"> = {
    sourceColors: cardA.colors,
    candidateColors: cardB.colors,
    priceDelta: null,
    sourcePriceUsd: null,
    candidatePriceUsd: null,
    sourceThemes: [],
    candidateThemes: [],
  };

  const scoringAtoB = scoreReplacement(dimsAtoB, vectorInput, profile);
  const scoringBtoA = scoreReplacement(dimsBtoA, { ...vectorInput, sourceColors: cardB.colors, candidateColors: cardA.colors }, profile);

  // Atomic upsert — same race condition as PairAnalysis applies here.
  const upsertEdge = async (
    sourceId: string,
    candidateId: string,
    scoring: ReturnType<typeof scoreReplacement>
  ) => {
    await db.$executeRawUnsafe(
      `INSERT INTO replacement_edges (
         id,
         "sourceOracleId", "candidateOracleId", "pairAnalysisId",
         classification,
         "replacementScore", "sameColorScore", "crossColorScore",
         "powerScore", "budgetScore", "themeScore",
         "colorRelationship", "priceDelta", confidence,
         reason, "scoringVersion", "cardDataVersion", "analysisVersion",
         "scoredAt", "updatedAt"
       ) VALUES (
         gen_random_uuid(),
         $1, $2, $3,
         $4,
         $5, $6, $7,
         $8, $9, $10,
         $11, NULL, $12,
         $13::jsonb, $14, $15, $16,
         now(), now()
       )
       ON CONFLICT ("sourceOracleId", "candidateOracleId") DO UPDATE SET
         "pairAnalysisId"    = EXCLUDED."pairAnalysisId",
         classification      = EXCLUDED.classification,
         "replacementScore"  = EXCLUDED."replacementScore",
         "sameColorScore"    = EXCLUDED."sameColorScore",
         "crossColorScore"   = EXCLUDED."crossColorScore",
         "powerScore"        = EXCLUDED."powerScore",
         "budgetScore"       = EXCLUDED."budgetScore",
         "themeScore"        = EXCLUDED."themeScore",
         "colorRelationship" = EXCLUDED."colorRelationship",
         confidence          = EXCLUDED.confidence,
         reason              = EXCLUDED.reason,
         "scoringVersion"    = EXCLUDED."scoringVersion",
         "cardDataVersion"   = EXCLUDED."cardDataVersion",
         "analysisVersion"   = EXCLUDED."analysisVersion",
         "updatedAt"         = now()`,
      sourceId,
      candidateId,
      pair.id,
      scoring.classification,
      scoring.scores.replacement,
      scoring.scores.same_color,
      scoring.scores.cross_color,
      scoring.scores.power,
      scoring.scores.budget ?? null,
      scoring.scores.theme ?? null,
      colRel,
      scoring.confidence,
      JSON.stringify(scoring.reason),
      SCORING_VERSION,
      cardA.dataVersion,
      ANALYSIS_VERSION,
    );
  };

  const edgeWrites: Array<Promise<void>> = [];
  if (isViableReplacementTypeLine(cardA.typeLine, cardB.typeLine)) {
    edgeWrites.push(upsertEdge(canonA, canonB, scoringAtoB));
  }
  if (isViableReplacementTypeLine(cardB.typeLine, cardA.typeLine)) {
    edgeWrites.push(upsertEdge(canonB, canonA, scoringBtoA));
  }
  await Promise.all(edgeWrites);

  console.log(
    `[PairAnalysis] ${cardA.name} ↔ ${cardB.name}: sim=${similarity}, conf=${confidence.toFixed(2)}`
  );
}
