import { getMtgDb } from "@repo/mtg-db";
import {
  requireReplacementScoringStrategy,
  requireReplacementModifierStrategy,
  computeStrategyFingerprint,
  computePairInputFingerprint,
  canonicalJson,
  sha256Hex,
  applyUniversalReplacementEligibility,
  applyDeckStrengthChanges,
  calculateDeckStrength,
  DECK_STRENGTH_MODEL_VERSION,
  type ReplacementScoringInputV1,
  type ScoringCardSnapshot,
  type DirectionalPairSnapshot,
  type ReplacementScoringOutputV1,
  type DeckStrengthCard,
  type DeckStrengthChange,
} from "@repo/mtg-scoring";
import type {
  PairAnalysisDimensions,
  RuntimeCubeContext,
} from "@repo/mtg-types";

const db = getMtgDb();

interface EvaluationRunPayload {
  runId: string;
}

interface EvaluationPreparePayload {
  datasetId: string;
  required_analysis_version?: string;
  queue_missing_pairs?: boolean;
}

const RANKING_CONTEXT_MAX_CARDS = 120;
const RANKING_CONTEXT_CARDS_AFTER_TARGET = 20;
const AUTOMATIC_DECK_REPLACEMENT_CASE_TYPE = "deck_replacement";
const DECK_STRENGTH_OBJECTIVE_WEIGHT = 20;

function recordValue(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function automaticReplacementLimit(metadata: unknown): number {
  const value = recordValue(metadata).maxChanges;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed)
    ? Math.max(1, Math.min(20, Math.trunc(parsed)))
    : 3;
}

function modifierContribution(output: ReplacementScoringOutputV1): number {
  return (output.components ?? [])
    .filter((component) => component.key.startsWith("modifier-"))
    .reduce((total, component) => total + component.contribution, 0);
}

function toDeckStrengthCard(
  card: Pick<
    ScoringCardSnapshot,
    | "oracleId"
    | "name"
    | "manaValue"
    | "typeLine"
    | "oracleText"
    | "keywords"
    | "power"
    | "toughness"
  >,
  quantity = 1,
): DeckStrengthCard {
  return {
    oracleId: card.oracleId,
    name: card.name,
    manaValue: card.manaValue,
    typeLine: card.typeLine,
    oracleText: card.oracleText,
    keywords: card.keywords,
    power: card.power,
    toughness: card.toughness,
    quantity,
  };
}

export interface MetricDistribution {
  min: number;
  max: number;
  median: number;
  mean: number;
  stdDev: number;
}

export interface ClassificationConfusionMatrix {
  matrix: Record<string, Record<string, number>>;
  classes: string[];
}

export interface QualityMetricsResult {
  qualityIndex: number | null;
  qualityIndexMissingReasons?: string[];
  coverage: {
    totalCases: number;
    resolvedCases: number;
    scorableCases: number;
    strategyCompletedCases: number;
    eligibleCases: number;
    candidateUniverseSize: MetricDistribution;
  };
  ranking: {
    positiveRankingCases: number;
    hitAt1: number;
    hitAt3: number;
    hitAt5: number;
    hitAt10: number;
    hitAt20: number;
    hitAt50: number;
    mrr: number;
    medianRank: number | null;
    meanRank: number | null;
    ndcgAt10: number | null;
  };
  classification: {
    accuracy: number;
    macroPrecision: number;
    macroRecall: number;
    macroF1: number;
    strictPrecision: number;
    strictRecall: number;
    strictF1: number;
    upgradeFamilyPrecision: number;
    upgradeFamilyRecall: number;
    negativeSpecificity: number;
    equivalentFalsePositiveRate: number;
    notStrictFalsePositiveRate: number;
    confusionMatrix: ClassificationConfusionMatrix;
  };
  score: {
    mean: number;
    median: number;
    stdDev: number;
    passRate: number;
    positiveNegativeSeparation: number;
    rocAuc: number | null;
    prAuc: number | null;
  };
  operational: {
    durationMs: number;
    scoredPairsPerSecond: number;
    cacheHitRate: number;
    cacheHits: number;
    cacheMisses: number;
    strategyErrors: number;
  };
}

function calculateDistribution(values: number[]): MetricDistribution {
  if (values.length === 0) {
    return { min: 0, max: 0, median: 0, mean: 0, stdDev: 0 };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const min = sorted[0]!;
  const max = sorted[sorted.length - 1]!;
  const mean = sorted.reduce((a, b) => a + b, 0) / sorted.length;
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 !== 0
      ? sorted[mid]!
      : (sorted[mid - 1]! + sorted[mid]!) / 2;
  const variance =
    sorted.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / sorted.length;
  const stdDev = Math.sqrt(variance);
  return { min, max, median, mean, stdDev };
}

function calculateAuc(
  positives: number[],
  negatives: number[],
): { rocAuc: number | null; prAuc: number | null } {
  if (positives.length === 0 || negatives.length === 0) {
    return { rocAuc: null, prAuc: null };
  }
  let correctPairs = 0;
  for (const pos of positives) {
    for (const neg of negatives) {
      if (pos > neg) correctPairs += 1;
      else if (pos === neg) correctPairs += 0.5;
    }
  }
  const rocAuc = correctPairs / (positives.length * negatives.length);

  // Approximate PR-AUC
  const all = [
    ...positives.map((s) => ({ score: s, isPos: true })),
    ...negatives.map((s) => ({ score: s, isPos: false })),
  ].sort((a, b) => b.score - a.score);

  let tp = 0;
  let fp = 0;
  let prevRecall = 0;
  let prAuc = 0;
  for (const item of all) {
    if (item.isPos) tp++;
    else fp++;
    const precision = tp / (tp + fp);
    const recall = tp / positives.length;
    prAuc += precision * (recall - prevRecall);
    prevRecall = recall;
  }

  return { rocAuc, prAuc };
}

export function computeVariantMetrics(
  caseResults: Array<{
    status: string;
    score: number | null;
    rank: number | null;
    eligibleCandidateCount: number | null;
    classification: string | null;
    classificationCorrect: boolean | null;
    cacheHit: boolean;
    expectedLabel: string;
    expectedClassificationSet: string[];
    relevanceGrade: number;
    candidateUniverseSize: number;
  }>,
  thresholds: { score?: number; rank?: number },
  durationMs: number,
): QualityMetricsResult {
  const scoreThreshold = thresholds.score ?? 60;
  const rankThreshold = thresholds.rank ?? 10;

  const totalCases = caseResults.length;
  const resolvedCases = caseResults.filter(
    (c) => c.status !== "INPUT_MISSING",
  ).length;
  const scorableCases = caseResults.filter(
    (c) => c.status === "SCORED" || c.status === "EXCLUDED",
  ).length;
  const strategyCompletedCases = caseResults.filter(
    (c) => c.status === "SCORED" || c.status === "EXCLUDED",
  ).length;
  const eligibleCases = caseResults.filter(
    (c) => c.status === "SCORED" && c.rank !== null,
  ).length;

  const candidateUniverseSizes = caseResults.map(
    (c) => c.candidateUniverseSize,
  );
  const candidateUniverseDist = calculateDistribution(candidateUniverseSizes);

  // Positive ranking cases (relevanceGrade > 0)
  const posCases = caseResults.filter(
    (c) =>
      c.relevanceGrade > 0 &&
      (c.status === "SCORED" || c.status === "EXCLUDED"),
  );
  const posTotal = posCases.length;

  let hitAt1 = 0,
    hitAt3 = 0,
    hitAt5 = 0,
    hitAt10 = 0,
    hitAt20 = 0,
    hitAt50 = 0;
  let reciprocalRankSum = 0;
  const ranks: number[] = [];

  for (const c of posCases) {
    if (c.rank !== null && c.rank > 0) {
      if (c.rank <= 1) hitAt1++;
      if (c.rank <= 3) hitAt3++;
      if (c.rank <= 5) hitAt5++;
      if (c.rank <= 10) hitAt10++;
      if (c.rank <= 20) hitAt20++;
      if (c.rank <= 50) hitAt50++;
      reciprocalRankSum += 1 / c.rank;
      ranks.push(c.rank);
    } else {
      // Excluded labeled candidates treat reciprocal rank as 0
      reciprocalRankSum += 0;
    }
  }

  const mrr = posTotal > 0 ? reciprocalRankSum / posTotal : 0;
  const rankDist = calculateDistribution(ranks);

  // Classification metrics
  const scoredCases = caseResults.filter((c) => c.status === "SCORED");
  const exactCorrect = scoredCases.filter(
    (c) => c.classificationCorrect === true,
  ).length;
  const accuracy =
    scoredCases.length > 0 ? exactCorrect / scoredCases.length : 0;

  const classes = [
    "STRICT_UPGRADE",
    "NEAR_STRICT_UPGRADE",
    "ROLE_UPGRADE",
    "SIMILAR",
    "UNSURE",
  ];
  const matrix: Record<string, Record<string, number>> = {};
  for (const exp of classes) {
    matrix[exp] = {};
    for (const act of classes) {
      matrix[exp]![act] = 0;
    }
  }

  for (const c of scoredCases) {
    const act = c.classification ?? "UNSURE";
    const exp = c.expectedClassificationSet[0] ?? "SIMILAR";
    if (matrix[exp] && matrix[exp]![act] !== undefined) {
      matrix[exp]![act]++;
    }
  }

  // Strict precision/recall
  const strictLabels = new Set([
    "strict",
    "strict_with_type_caveat",
    "strict_contextual",
  ]);
  const strictPositiveCases = scoredCases.filter((c) =>
    strictLabels.has(c.expectedLabel),
  );
  const predictedStrictCases = scoredCases.filter(
    (c) =>
      c.classification === "STRICT_UPGRADE" ||
      c.classification === "NEAR_STRICT_UPGRADE",
  );
  const trueStrictPredicted = predictedStrictCases.filter((c) =>
    strictLabels.has(c.expectedLabel),
  ).length;

  const strictPrecision =
    predictedStrictCases.length > 0
      ? trueStrictPredicted / predictedStrictCases.length
      : 0;
  const strictRecall =
    strictPositiveCases.length > 0
      ? trueStrictPredicted / strictPositiveCases.length
      : 0;
  const strictF1 =
    strictPrecision + strictRecall > 0
      ? (2 * strictPrecision * strictRecall) / (strictPrecision + strictRecall)
      : 0;

  // Upgrade family precision/recall
  const upgradePredictions = scoredCases.filter(
    (c) =>
      c.classification === "STRICT_UPGRADE" ||
      c.classification === "NEAR_STRICT_UPGRADE" ||
      c.classification === "ROLE_UPGRADE",
  );
  const trueUpgradePredicted = upgradePredictions.filter(
    (c) => c.relevanceGrade > 0,
  ).length;
  const upgradeFamilyPrecision =
    upgradePredictions.length > 0
      ? trueUpgradePredicted / upgradePredictions.length
      : 0;
  const upgradeFamilyRecall =
    posCases.length > 0 ? trueUpgradePredicted / posCases.length : 0;

  // Negative safety cases
  const negEquivCases = scoredCases.filter(
    (c) => c.expectedLabel === "equivalent_reference",
  );
  const negNotStrictCases = scoredCases.filter(
    (c) => c.expectedLabel === "not_strict_reference",
  );
  const negCases = [...negEquivCases, ...negNotStrictCases];

  const equivFp = negEquivCases.filter(
    (c) =>
      c.classification === "STRICT_UPGRADE" ||
      c.classification === "NEAR_STRICT_UPGRADE",
  ).length;
  const notStrictFp = negNotStrictCases.filter(
    (c) =>
      c.classification === "STRICT_UPGRADE" ||
      c.classification === "NEAR_STRICT_UPGRADE" ||
      c.classification === "ROLE_UPGRADE",
  ).length;

  const equivalentFalsePositiveRate =
    negEquivCases.length > 0 ? equivFp / negEquivCases.length : 0;
  const notStrictFalsePositiveRate =
    negNotStrictCases.length > 0 ? notStrictFp / negNotStrictCases.length : 0;
  const trueNegatives = negCases.filter(
    (c) =>
      c.classification !== "STRICT_UPGRADE" &&
      c.classification !== "NEAR_STRICT_UPGRADE",
  ).length;
  const negativeSpecificity =
    negCases.length > 0 ? trueNegatives / negCases.length : 1.0;

  // Macro precision/recall across standard classes
  let macroPrecSum = 0;
  let macroRecSum = 0;
  for (const cls of classes) {
    const tp = matrix[cls]?.[cls] ?? 0;
    let fp = 0;
    let fn = 0;
    for (const other of classes) {
      if (other !== cls) {
        fp += matrix[other]?.[cls] ?? 0;
        fn += matrix[cls]?.[other] ?? 0;
      }
    }
    const prec = tp + fp > 0 ? tp / (tp + fp) : 0;
    const rec = tp + fn > 0 ? tp / (tp + fn) : 0;
    macroPrecSum += prec;
    macroRecSum += rec;
  }
  const macroPrecision = macroPrecSum / classes.length;
  const macroRecall = macroRecSum / classes.length;
  const macroF1 =
    macroPrecision + macroRecall > 0
      ? (2 * macroPrecision * macroRecall) / (macroPrecision + macroRecall)
      : 0;

  // Score metrics
  const scores = scoredCases
    .map((c) => c.score)
    .filter((s): s is number => s !== null);
  const scoreDist = calculateDistribution(scores);
  const passRate =
    scores.length > 0
      ? scores.filter((s) => s >= scoreThreshold).length / scores.length
      : 0;

  const posScores = scoredCases
    .filter((c) => c.relevanceGrade > 0)
    .map((c) => c.score)
    .filter((s): s is number => s !== null);
  const negScores = negCases
    .map((c) => c.score)
    .filter((s): s is number => s !== null);
  const posMean =
    posScores.length > 0
      ? posScores.reduce((a, b) => a + b, 0) / posScores.length
      : 0;
  const negMean =
    negScores.length > 0
      ? negScores.reduce((a, b) => a + b, 0) / negScores.length
      : 0;
  const positiveNegativeSeparation = posMean - negMean;

  const { rocAuc, prAuc } = calculateAuc(posScores, negScores);

  // Operational metrics
  const cacheHits = caseResults.filter((c) => c.cacheHit).length;
  const cacheMisses = caseResults.length - cacheHits;
  const cacheHitRate =
    caseResults.length > 0 ? cacheHits / caseResults.length : 0;
  const strategyErrors = caseResults.filter((c) => c.status === "ERROR").length;
  const scoredPairsPerSecond =
    durationMs > 0 ? (caseResults.length / durationMs) * 1000 : 0;

  // Quality Index calculation
  // QualityIndex = 100 * (0.30 * StrictHitAt10 + 0.20 * StrictMRR + 0.20 * ClassificationMacroF1 + 0.15 * StrictPrecision + 0.15 * NegativeSpecificity)
  const strictHitAt10 = posTotal > 0 ? hitAt10 / posTotal : 0;
  const missingReasons: string[] = [];
  if (posTotal === 0) missingReasons.push("No positive ranking cases");
  if (scoredCases.length === 0) missingReasons.push("No scored cases");
  if (negCases.length === 0) missingReasons.push("No negative reference cases");

  const qualityIndex =
    missingReasons.length === 0
      ? 100 *
        (0.3 * strictHitAt10 +
          0.2 * mrr +
          0.2 * macroF1 +
          0.15 * strictPrecision +
          0.15 * negativeSpecificity)
      : null;

  return {
    qualityIndex,
    qualityIndexMissingReasons:
      missingReasons.length > 0 ? missingReasons : undefined,
    coverage: {
      totalCases,
      resolvedCases,
      scorableCases,
      strategyCompletedCases,
      eligibleCases,
      candidateUniverseSize: candidateUniverseDist,
    },
    ranking: {
      positiveRankingCases: posTotal,
      hitAt1: posTotal > 0 ? hitAt1 / posTotal : 0,
      hitAt3: posTotal > 0 ? hitAt3 / posTotal : 0,
      hitAt5: posTotal > 0 ? hitAt5 / posTotal : 0,
      hitAt10: posTotal > 0 ? hitAt10 / posTotal : 0,
      hitAt20: posTotal > 0 ? hitAt20 / posTotal : 0,
      hitAt50: posTotal > 0 ? hitAt50 / posTotal : 0,
      mrr,
      medianRank: rankDist.median,
      meanRank: rankDist.mean,
      ndcgAt10: null,
    },
    classification: {
      accuracy,
      macroPrecision,
      macroRecall,
      macroF1,
      strictPrecision,
      strictRecall,
      strictF1,
      upgradeFamilyPrecision,
      upgradeFamilyRecall,
      negativeSpecificity,
      equivalentFalsePositiveRate,
      notStrictFalsePositiveRate,
      confusionMatrix: { matrix, classes },
    },
    score: {
      mean: scoreDist.mean,
      median: scoreDist.median,
      stdDev: scoreDist.stdDev,
      passRate,
      positiveNegativeSeparation,
      rocAuc,
      prAuc,
    },
    operational: {
      durationMs,
      scoredPairsPerSecond,
      cacheHitRate,
      cacheHits,
      cacheMisses,
      strategyErrors,
    },
  };
}

export function compareVariantToBaseline(
  baselineResult: {
    metrics: QualityMetricsResult;
    caseResults: Array<{
      evaluationCaseId: string;
      status: string;
      score: number | null;
      rank: number | null;
      classification: string | null;
      classificationCorrect: boolean | null;
      expectedLabel: string;
      relevanceGrade: number;
    }>;
  },
  candidateResult: {
    variantKey: string;
    metrics: QualityMetricsResult;
    caseResults: Array<{
      evaluationCaseId: string;
      status: string;
      score: number | null;
      rank: number | null;
      classification: string | null;
      classificationCorrect: boolean | null;
      expectedLabel: string;
      relevanceGrade: number;
    }>;
  },
) {
  const baseMap = new Map(
    baselineResult.caseResults.map((c) => [c.evaluationCaseId, c]),
  );
  let improvedCount = 0;
  let regressedCount = 0;
  let unchangedCount = 0;

  const caseDeltas: Record<
    string,
    {
      verdict:
        "improved" | "regressed" | "unchanged" | "input_missing" | "error";
      reasons: string[];
      scoreDelta: number | null;
      rankDelta: number | null;
    }
  > = {};

  for (const candCase of candidateResult.caseResults) {
    const baseCase = baseMap.get(candCase.evaluationCaseId);
    if (!baseCase) continue;

    if (
      candCase.status === "INPUT_MISSING" ||
      baseCase.status === "INPUT_MISSING"
    ) {
      caseDeltas[candCase.evaluationCaseId] = {
        verdict: "input_missing",
        reasons: ["INPUT_MISSING"],
        scoreDelta: null,
        rankDelta: null,
      };
      continue;
    }

    if (candCase.status === "ERROR" || baseCase.status === "ERROR") {
      caseDeltas[candCase.evaluationCaseId] = {
        verdict: "error",
        reasons: ["STRATEGY_ERROR"],
        scoreDelta: null,
        rankDelta: null,
      };
      continue;
    }

    const scoreDelta =
      candCase.score !== null && baseCase.score !== null
        ? candCase.score - baseCase.score
        : null;
    const rankDelta =
      candCase.rank !== null && baseCase.rank !== null
        ? baseCase.rank - candCase.rank // positive means improved rank
        : null;

    const reasons: string[] = [];
    let verdict: "improved" | "regressed" | "unchanged" = "unchanged";

    // 1. Classification changes
    if (
      baseCase.classificationCorrect === false &&
      candCase.classificationCorrect === true
    ) {
      verdict = "improved";
      reasons.push("CLASSIFICATION_FIXED");
    } else if (
      baseCase.classificationCorrect === true &&
      candCase.classificationCorrect === false
    ) {
      verdict = "regressed";
      reasons.push("CLASSIFICATION_REGRESSED");
    } else if (candCase.relevanceGrade > 0) {
      // 2. Positive cases: rank change
      if (candCase.rank !== null && baseCase.rank !== null) {
        if (candCase.rank < baseCase.rank) {
          verdict = "improved";
          reasons.push("RANK_IMPROVED");
        } else if (candCase.rank > baseCase.rank) {
          verdict = "regressed";
          reasons.push("RANK_REGRESSED");
        }
      } else if (candCase.rank !== null && baseCase.rank === null) {
        verdict = "improved";
        reasons.push("CANDIDATE_NOW_ELIGIBLE");
      } else if (candCase.rank === null && baseCase.rank !== null) {
        verdict = "regressed";
        reasons.push("EXPECTED_CANDIDATE_EXCLUDED");
      }
    } else {
      // 3. Negative cases: movement away from upgrade threshold
      const baseScore = baseCase.score ?? 50;
      const candScore = candCase.score ?? 50;
      if (candScore < baseScore - 5) {
        verdict = "improved";
        reasons.push("NEGATIVE_SCORE_SUPPRESSED");
      } else if (candScore > baseScore + 5) {
        verdict = "regressed";
        reasons.push("NEGATIVE_FALSE_POSITIVE");
      }
    }

    if (
      verdict === "unchanged" &&
      scoreDelta !== null &&
      Math.abs(scoreDelta) >= 5
    ) {
      reasons.push("SCORE_SHIFTED");
    }

    if (verdict === "improved") improvedCount++;
    else if (verdict === "regressed") regressedCount++;
    else unchangedCount++;

    caseDeltas[candCase.evaluationCaseId] = {
      verdict,
      reasons,
      scoreDelta,
      rankDelta,
    };
  }

  // Gates check
  const baseMetrics = baselineResult.metrics;
  const candMetrics = candidateResult.metrics;

  const gates = {
    coverageGate:
      candMetrics.coverage.scorableCases >= baseMetrics.coverage.scorableCases,
    negativeSafetyGate:
      candMetrics.classification.notStrictFalsePositiveRate <=
      baseMetrics.classification.notStrictFalsePositiveRate + 0.01,
    strictPrecisionGate:
      candMetrics.classification.strictPrecision >=
      baseMetrics.classification.strictPrecision - 0.01,
    hitAt10Gate:
      candMetrics.ranking.hitAt10 >= baseMetrics.ranking.hitAt10 - 0.01,
    qualityIndexGate:
      candMetrics.qualityIndex !== null && baseMetrics.qualityIndex !== null
        ? candMetrics.qualityIndex >= baseMetrics.qualityIndex + 1.0
        : false,
  };

  let promotionRecommendation:
    "RECOMMENDED" | "NOT_RECOMMENDED" | "INSUFFICIENT_DATA" = "NOT_RECOMMENDED";
  if (candMetrics.qualityIndex === null || baseMetrics.qualityIndex === null) {
    promotionRecommendation = "INSUFFICIENT_DATA";
  } else if (
    gates.coverageGate &&
    gates.negativeSafetyGate &&
    gates.strictPrecisionGate &&
    gates.hitAt10Gate &&
    gates.qualityIndexGate
  ) {
    promotionRecommendation = "RECOMMENDED";
  }

  return {
    candidateVariantKey: candidateResult.variantKey,
    improvedCount,
    regressedCount,
    unchangedCount,
    caseDeltas,
    gates,
    promotionRecommendation,
    deltas: {
      qualityIndex:
        candMetrics.qualityIndex !== null && baseMetrics.qualityIndex !== null
          ? candMetrics.qualityIndex - baseMetrics.qualityIndex
          : null,
      hitAt10: candMetrics.ranking.hitAt10 - baseMetrics.ranking.hitAt10,
      mrr: candMetrics.ranking.mrr - baseMetrics.ranking.mrr,
      macroF1:
        candMetrics.classification.macroF1 - baseMetrics.classification.macroF1,
      strictPrecision:
        candMetrics.classification.strictPrecision -
        baseMetrics.classification.strictPrecision,
      strictRecall:
        candMetrics.classification.strictRecall -
        baseMetrics.classification.strictRecall,
      negativeSpecificity:
        candMetrics.classification.negativeSpecificity -
        baseMetrics.classification.negativeSpecificity,
      notStrictFalsePositiveRate:
        candMetrics.classification.notStrictFalsePositiveRate -
        baseMetrics.classification.notStrictFalsePositiveRate,
    },
  };
}

/**
 * Main Evaluation Run Processor
 */
export async function evaluationRunProcessor(
  jobId: string,
  payload: unknown,
): Promise<void> {
  const { runId } = payload as EvaluationRunPayload;

  const run = await db.evaluationRun.findUnique({
    where: { id: runId },
    include: {
      dataset: {
        include: {
          cases: true,
        },
      },
      variants: true,
    },
  });

  if (!run) {
    throw new Error(`EvaluationRun ${runId} not found`);
  }

  if (run.status === "COMPLETED") {
    console.log(`[EvaluationRun] Run ${runId} is already COMPLETED. Skipping.`);
    return;
  }

  await db.evaluationRun.update({
    where: { id: runId },
    data: {
      status: "RUNNING",
      startedAt: run.startedAt ?? new Date(),
      progress: 5,
    },
  });

  const cases = run.dataset.cases;
  const variants = run.variants;
  const isRankingMode = run.mode === "RANKING";
  const automaticDeckCases = cases.filter(
    (evaluationCase) =>
      evaluationCase.caseType === AUTOMATIC_DECK_REPLACEMENT_CASE_TYPE,
  );
  const runRuntimeContext =
    run.runtimeContext as unknown as RuntimeCubeContext | null;
  const automaticDeckSourceIds = new Set(
    automaticDeckCases.length > 0
      ? (runRuntimeContext?.context_cards ?? [])
          .filter(
            (card) =>
              card.oracle_id &&
              !(runRuntimeContext?.locked_card_oracle_ids ?? []).includes(
                card.oracle_id,
              ) &&
              !String(card.type_line ?? "")
                .toLowerCase()
                .includes("land"),
          )
          .map((card) => card.oracle_id)
      : [],
  );
  const thresholds = (run.thresholds as { score?: number; rank?: number }) ?? {
    score: 60,
    rank: 10,
  };

  // 1. Resolve strategies
  const resolvedStrategies = variants.map((v) => {
    const strategy = requireReplacementScoringStrategy(v.strategyKey);
    const storedConfig =
      v.config && typeof v.config === "object" && !Array.isArray(v.config)
        ? (v.config as Record<string, unknown>)
        : {};
    const { __modifiers, ...replacementConfig } = storedConfig;
    const validatedConfig = strategy.configSchema.parse(replacementConfig);
    const modifierInputs = Array.isArray(__modifiers) ? __modifiers : [];
    const modifiers = modifierInputs.map((entry) => {
      if (!entry || typeof entry !== "object") {
        throw new Error(`Invalid modifier entry for variant ${v.variantKey}`);
      }
      const modifierInput = entry as Record<string, unknown>;
      const strategyKey = String(modifierInput.strategy_key ?? "");
      if (!strategyKey) {
        throw new Error(
          `Modifier strategy_key is missing for variant ${v.variantKey}`,
        );
      }
      const modifier = requireReplacementModifierStrategy(strategyKey);
      const modifierConfig = modifier.configSchema.parse(
        modifierInput.config ?? {},
      );
      return { modifier, modifierConfig };
    });
    return {
      variant: v,
      strategy,
      validatedConfig,
      modifiers,
      fingerprint: v.strategyFingerprint,
    };
  });

  // 2. Collect unique oracle IDs to hydrate cards
  const oracleIds = new Set<string>();
  for (const c of cases) {
    if (c.sourceOracleId) oracleIds.add(c.sourceOracleId);
    if (c.candidateOracleId) oracleIds.add(c.candidateOracleId);
  }
  for (const oracleId of automaticDeckSourceIds) oracleIds.add(oracleId);

  const cards = await db.card.findMany({
    where: { oracleId: { in: Array.from(oracleIds) } },
  });
  const cardMap = new Map<string, ScoringCardSnapshot>();
  for (const card of cards) {
    cardMap.set(card.oracleId, {
      oracleId: card.oracleId,
      name: card.name,
      manaCost: card.manaCost,
      manaValue: card.manaValue,
      colors: card.colors,
      colorIdentity: card.colorIdentity,
      typeLine: card.typeLine,
      oracleText: card.oracleText ?? "",
      power: card.power,
      toughness: card.toughness,
      keywords: card.keywords,
      dataVersion: card.dataVersion,
      priceUsd: null,
      priceSnapshotId: null,
      legalities: card.legalities as Record<string, string>,
    });
  }

  await db.evaluationRun.update({
    where: { id: runId },
    data: { progress: 15 },
  });

  // 3. Hydrate pair analyses
  const sourceOracleIds = Array.from(
    new Set([
      ...cases
        .map((c) => c.sourceOracleId)
        .filter((id): id is string => Boolean(id)),
      ...automaticDeckSourceIds,
    ]),
  );

  let pairAnalyses: any[] = [];
  if (isRankingMode) {
    pairAnalyses = await db.pairAnalysis.findMany({
      where: {
        OR: [
          { cardAOracleId: { in: sourceOracleIds } },
          { cardBOracleId: { in: sourceOracleIds } },
        ],
      },
    });
  } else {
    // PAIR_ONLY mode: only load labeled pairs
    const pairsOr = cases
      .filter((c) => c.sourceOracleId && c.candidateOracleId)
      .map((c) => ({
        OR: [
          {
            cardAOracleId: c.sourceOracleId!,
            cardBOracleId: c.candidateOracleId!,
          },
          {
            cardAOracleId: c.candidateOracleId!,
            cardBOracleId: c.sourceOracleId!,
          },
        ],
      }));
    if (pairsOr.length > 0) {
      pairAnalyses = await db.pairAnalysis.findMany({
        where: { OR: pairsOr.flatMap((p) => p.OR) },
      });
    }
  }

  // Group pairs by source card
  const sourcePairsMap = new Map<
    string,
    Map<string, DirectionalPairSnapshot>
  >();
  for (const pa of pairAnalyses) {
    // AtoB
    if (!sourcePairsMap.has(pa.cardAOracleId)) {
      sourcePairsMap.set(pa.cardAOracleId, new Map());
    }
    const dimsAtoB: PairAnalysisDimensions = {
      functional_similarity: pa.functionalSimilarity,
      mana_efficiency_delta: pa.manaEfficiencyAtoB,
      effect_magnitude_delta: pa.effectMagnitudeAtoB,
      target_flexibility_delta: pa.targetFlexibilityAtoB,
      timing_quality_delta: pa.timingQualityAtoB,
      reliability_delta: pa.reliabilityAtoB,
      additional_upside: pa.additionalUpsideAtoB,
      drawbacks: pa.drawbacksAtoB,
      stat_quality_delta: pa.statQualityAtoB,
      keyword_quality_delta: pa.keywordQualityAtoB,
      modal_flexibility_delta: pa.modalFlexibilityAtoB,
      color_relationship: pa.colorRelationship,
      color_distance: pa.colorDistance,
      confidence: pa.confidence,
    };
    sourcePairsMap.get(pa.cardAOracleId)!.set(pa.cardBOracleId, {
      pairAnalysisId: pa.id,
      sourceOracleId: pa.cardAOracleId,
      candidateOracleId: pa.cardBOracleId,
      dimensions: dimsAtoB,
      parserVersion: pa.parserVersion,
      analysisVersion: pa.analysisVersion,
      modelVersion: pa.modelVersion,
      analyzedAt: pa.analyzedAt.toISOString(),
    });

    // BtoA
    if (!sourcePairsMap.has(pa.cardBOracleId)) {
      sourcePairsMap.set(pa.cardBOracleId, new Map());
    }
    const dimsBtoA: PairAnalysisDimensions = {
      functional_similarity: pa.functionalSimilarity,
      mana_efficiency_delta: pa.manaEfficiencyBtoA,
      effect_magnitude_delta: pa.effectMagnitudeBtoA,
      target_flexibility_delta: pa.targetFlexibilityBtoA,
      timing_quality_delta: pa.timingQualityBtoA,
      reliability_delta: pa.reliabilityBtoA,
      additional_upside: pa.additionalUpsideBtoA,
      drawbacks: pa.drawbacksBtoA,
      stat_quality_delta: pa.statQualityBtoA,
      keyword_quality_delta: pa.keywordQualityBtoA,
      modal_flexibility_delta: pa.modalFlexibilityBtoA,
      color_relationship: pa.colorRelationship,
      color_distance: pa.colorDistance,
      confidence: pa.confidence,
    };
    sourcePairsMap.get(pa.cardBOracleId)!.set(pa.cardAOracleId, {
      pairAnalysisId: pa.id,
      sourceOracleId: pa.cardBOracleId,
      candidateOracleId: pa.cardAOracleId,
      dimensions: dimsBtoA,
      parserVersion: pa.parserVersion,
      analysisVersion: pa.analysisVersion,
      modelVersion: pa.modelVersion,
      analyzedAt: pa.analyzedAt.toISOString(),
    });
  }

  // 4. Freeze Candidate Universe
  const candidateUniverseBySource = new Map<string, string[]>();
  const allUniverseCandidateIds = new Set<string>();
  for (const srcId of sourceOracleIds) {
    const pairs = sourcePairsMap.get(srcId);
    const candIds = pairs
      ? Array.from(pairs.keys())
          .filter((id) => id !== srcId)
          .sort()
      : [];
    candidateUniverseBySource.set(srcId, candIds);
    for (const cId of candIds) allUniverseCandidateIds.add(cId);
  }

  // Fetch any missing candidate cards for the candidate universe
  const missingCandIds = Array.from(allUniverseCandidateIds).filter(
    (id) => !cardMap.has(id),
  );
  if (missingCandIds.length > 0) {
    const extraCards = await db.card.findMany({
      where: { oracleId: { in: missingCandIds } },
    });
    for (const card of extraCards) {
      cardMap.set(card.oracleId, {
        oracleId: card.oracleId,
        name: card.name,
        manaCost: card.manaCost,
        manaValue: card.manaValue,
        colors: card.colors,
        colorIdentity: card.colorIdentity,
        typeLine: card.typeLine,
        oracleText: card.oracleText ?? "",
        power: card.power,
        toughness: card.toughness,
        keywords: card.keywords,
        dataVersion: card.dataVersion,
        priceUsd: null,
        priceSnapshotId: null,
        legalities: card.legalities as Record<string, string>,
      });
    }
  }

  // Hydrate optional printing/price fields only when a selected hard-rule
  // modifier actually needs them. Normal scoring runs avoid this extra work.
  const hardEligibilityConfigs = resolvedStrategies.flatMap(({ modifiers }) =>
    modifiers
      .filter(
        ({ modifier }) => modifier.meta.key === "modifier-hard-eligibility-v1",
      )
      .map(({ modifierConfig }) =>
        modifierConfig && typeof modifierConfig === "object"
          ? (modifierConfig as Record<string, unknown>)
          : {},
      ),
  );
  const needsPrintingMetadata =
    hardEligibilityConfigs.some(
      (config) =>
        Boolean(config.targetDate) ||
        (Array.isArray(config.allowedSets) && config.allowedSets.length > 0) ||
        (Array.isArray(config.excludedSets) && config.excludedSets.length > 0),
    ) ||
    resolvedStrategies.some(({ modifiers }) =>
      modifiers.some(
        ({ modifier }) => modifier.meta.key === "modifier-bling-upgrade-v1",
      ),
    );
  // Budget fixtures may provide deterministic override prices; hydrate stored
  // snapshots as well so every non-overridden card can still use live data.
  const needsPriceMetadata =
    hardEligibilityConfigs.some(
      (config) => typeof config.maxPrice === "number",
    ) ||
    resolvedStrategies.some(({ modifiers }) =>
      modifiers.some(({ modifier }) =>
        [
          "modifier-budget-efficiency-v1",
          "modifier-value-upgrade-v1",
          "modifier-bling-upgrade-v1",
        ].includes(modifier.meta.key),
      ),
    );
  const hydratedOracleIds = Array.from(cardMap.keys());

  if (needsPrintingMetadata && hydratedOracleIds.length > 0) {
    const printings = await db.cardPrinting.findMany({
      where: { oracleId: { in: hydratedOracleIds } },
      select: { oracleId: true, setCode: true, releasedAt: true },
      orderBy: { releasedAt: "asc" },
    });
    const printingMetadata = new Map<
      string,
      { releasedAt: string; setCodes: Set<string> }
    >();
    for (const printing of printings) {
      const existing = printingMetadata.get(printing.oracleId);
      if (existing) {
        existing.setCodes.add(printing.setCode);
      } else {
        printingMetadata.set(printing.oracleId, {
          releasedAt: printing.releasedAt.toISOString().slice(0, 10),
          setCodes: new Set([printing.setCode]),
        });
      }
    }
    for (const [oracleId, metadata] of printingMetadata) {
      const card = cardMap.get(oracleId);
      if (!card) continue;
      cardMap.set(oracleId, {
        ...card,
        releasedAt: metadata.releasedAt,
        printingSetCodes: Array.from(metadata.setCodes).sort(),
      });
    }
  }

  if (needsPriceMetadata && hydratedOracleIds.length > 0) {
    const prices = await db.priceSnapshot.findMany({
      where: {
        currency: "USD",
        finish: "nonfoil",
        printing: { oracleId: { in: hydratedOracleIds } },
      },
      select: {
        id: true,
        price: true,
        snapshotAt: true,
        printing: { select: { oracleId: true } },
      },
      orderBy: { snapshotAt: "desc" },
    });
    const pricedOracleIds = new Set<string>();
    for (const price of prices) {
      const oracleId = price.printing.oracleId;
      if (pricedOracleIds.has(oracleId)) continue;
      pricedOracleIds.add(oracleId);
      const card = cardMap.get(oracleId);
      if (!card) continue;
      cardMap.set(oracleId, {
        ...card,
        priceUsd: price.price,
        priceSnapshotId: price.id,
      });
    }
  }

  const candidateUniverseHash = sha256Hex(
    canonicalJson(Object.fromEntries(candidateUniverseBySource.entries())),
  );

  await db.evaluationRun.update({
    where: { id: runId },
    data: {
      candidateUniverseHash,
      progress: 30,
    },
  });

  // 5. Build inputs & Score each variant
  const variantResultsData: Array<{
    variantKey: string;
    metrics: QualityMetricsResult;
    caseResults: any[];
  }> = [];

  let completedVariants = 0;

  for (const {
    variant,
    strategy,
    validatedConfig,
    modifiers,
    fingerprint,
  } of resolvedStrategies) {
    const startTime = Date.now();
    const usesRuntimeContext = Boolean(
      strategy.meta.runtimeContextKeys?.length ||
      modifiers.some(
        ({ modifier }) => modifier.meta.runtimeContextKeys?.length,
      ),
    );
    const runtimeContext = usesRuntimeContext
      ? (run.runtimeContext as unknown as RuntimeCubeContext | null)
      : null;
    const runtimeContextHash = usesRuntimeContext
      ? run.runtimeContextHash
      : null;
    let cacheHits = 0;
    let cacheMisses = 0;
    const newCacheEntries: Array<{
      strategyFingerprint: string;
      inputFingerprint: string;
      sourceOracleId: string;
      candidateOracleId: string;
      output: any;
    }> = [];

    // Cache pre-fetch for this strategy fingerprint
    const existingCache = await db.strategyScoreCache.findMany({
      where: { strategyFingerprint: fingerprint },
    });
    const cacheMap = new Map<string, ReplacementScoringOutputV1>();
    for (const entry of existingCache) {
      cacheMap.set(
        entry.inputFingerprint,
        entry.output as unknown as ReplacementScoringOutputV1,
      );
    }

    // Score all candidate universe pairs for this variant
    // sourceId -> candidateId -> { output, inputFingerprint, cacheHit }
    const scoredUniverse = new Map<
      string,
      Map<
        string,
        {
          output: ReplacementScoringOutputV1;
          inputFingerprint: string;
          cacheHit: boolean;
        }
      >
    >();

    for (const [srcId, candIds] of candidateUniverseBySource.entries()) {
      const srcCard = cardMap.get(srcId);
      if (!srcCard) continue;

      const srcMap = new Map<
        string,
        {
          output: ReplacementScoringOutputV1;
          inputFingerprint: string;
          cacheHit: boolean;
        }
      >();
      scoredUniverse.set(srcId, srcMap);

      for (const candId of candIds) {
        const candCard = cardMap.get(candId);
        const pairSnapshot = sourcePairsMap.get(srcId)?.get(candId);
        if (!candCard || !pairSnapshot) continue;

        const scoringInput: ReplacementScoringInputV1 = {
          source: srcCard,
          candidate: candCard,
          pair: pairSnapshot,
          runtimeContext,
        };

        const inputFingerprint = computePairInputFingerprint({
          inputContractVersion: strategy.meta.inputContractVersion,
          pairAnalysisId: pairSnapshot.pairAnalysisId,
          sourceOracleId: srcId,
          candidateOracleId: candId,
          pairAnalysisVersion: pairSnapshot.analysisVersion,
          parserVersion: pairSnapshot.parserVersion,
          modelVersion: pairSnapshot.modelVersion,
          analyzedAt: pairSnapshot.analyzedAt,
          sourceCardDataVersion: srcCard.dataVersion,
          candidateCardDataVersion: candCard.dataVersion,
          sourcePriceSnapshotId: srcCard.priceSnapshotId,
          candidatePriceSnapshotId: candCard.priceSnapshotId,
          runtimeContextHash,
        });

        let output: ReplacementScoringOutputV1;
        let isHit = false;

        const cachedOutput = cacheMap.get(inputFingerprint);
        const cacheMatchesModifierRevision = modifiers.every(
          ({ modifier, modifierConfig }) => {
            const diagnosticKey =
              modifier.meta.key === "modifier-typal-density-v1"
                ? "typalDensityModifier"
                : modifier.meta.key === "modifier-archetype-fit-v1"
                  ? "archetypeFitModifier"
                  : null;
            if (!diagnosticKey) {
              return true;
            }
            const expectedRevision = (modifierConfig as Record<string, unknown>)
              .implementationRevision;
            const diagnostics = cachedOutput?.diagnostics as
              Record<string, unknown> | undefined;
            const modifierDiagnostics = diagnostics?.[diagnosticKey] as
              Record<string, unknown> | undefined;
            return (
              expectedRevision === undefined ||
              modifierDiagnostics?.implementationRevision === expectedRevision
            );
          },
        );

        if (cachedOutput && cacheMatchesModifierRevision) {
          output = cachedOutput;
          isHit = true;
          cacheHits++;
        } else {
          cacheMisses++;
          output = strategy.score(scoringInput, validatedConfig as any);
          for (const { modifier, modifierConfig } of modifiers) {
            // Apply modifier eligibility changes before the universal rules and
            // ranking pass so context-specific exclusions affect the universe.
            output = modifier.apply(
              scoringInput,
              output,
              modifierConfig as any,
            );
          }
          newCacheEntries.push({
            strategyFingerprint: fingerprint,
            inputFingerprint,
            sourceOracleId: srcId,
            candidateOracleId: candId,
            output,
          });
        }

        // Apply universal rules after cache lookup as well, so scores cached
        // before a new eligibility rule cannot bypass it.
        output = applyUniversalReplacementEligibility(scoringInput, output);

        srcMap.set(candId, { output, inputFingerprint, cacheHit: isHit });
      }
    }

    // Upsert any new cache entries in bulk/chunks
    if (newCacheEntries.length > 0) {
      for (const entry of newCacheEntries) {
        await db.strategyScoreCache
          .upsert({
            where: {
              strategyFingerprint_inputFingerprint: {
                strategyFingerprint: entry.strategyFingerprint,
                inputFingerprint: entry.inputFingerprint,
              },
            },
            create: entry,
            update: {
              lastUsedAt: new Date(),
              hitCount: { increment: 1 },
            },
          })
          .catch(() => {});
      }
    }

    // Now evaluate each dataset case for this variant
    const caseResultRecords: any[] = [];
    for (const c of cases) {
      const srcId = c.sourceOracleId;
      const candId = c.candidateOracleId;
      const srcCard = srcId ? cardMap.get(srcId) : null;
      const candCard = candId ? cardMap.get(candId) : null;
      const pairSnapshot =
        srcId && candId ? sourcePairsMap.get(srcId)?.get(candId) : null;

      const candUniverse = srcId
        ? (candidateUniverseBySource.get(srcId) ?? [])
        : [];
      const universeSize = candUniverse.length;

      if (c.caseType === AUTOMATIC_DECK_REPLACEMENT_CASE_TYPE) {
        const requestedChanges = automaticReplacementLimit(c.metadata);
        const contextCards = runRuntimeContext?.context_cards ?? [];
        const deckOracleIds = new Set(
          contextCards.map((contextCard) => contextCard.oracle_id),
        );
        const deckStrengthCards: DeckStrengthCard[] = contextCards.map(
          (contextCard) => ({
            oracleId: contextCard.oracle_id,
            name: contextCard.name,
            manaValue: contextCard.mana_value,
            typeLine: contextCard.type_line,
            oracleText: contextCard.oracle_text,
            keywords: contextCard.keywords,
            power: contextCard.power,
            toughness: contextCard.toughness,
            quantity: contextCard.quantity,
          }),
        );
        const baselineDeckStrength = calculateDeckStrength(deckStrengthCards);
        const deckColors = new Set(
          contextCards.flatMap(
            (contextCard) => contextCard.color_identity ?? [],
          ),
        );
        const isDeckLegalCandidate = (candidateOracleId: string) => {
          const candidate = cardMap.get(candidateOracleId);
          if (!candidate) return false;
          if (
            /\b(token|emblem|plane|scheme|phenomenon|vanguard|dungeon|attraction|contraption)\b/i.test(
              candidate.typeLine,
            )
          ) {
            return false;
          }
          return candidate.colorIdentity.every((color) =>
            deckColors.has(color),
          );
        };
        const rankedChanges: Array<{
          sourceOracleId: string;
          sourceName: string;
          candidateOracleId: string;
          candidateName: string;
          score: number;
          classification: string;
          confidence: number;
          modifierContribution: number;
          baseFitScore: number;
          objectiveScore: number;
          projectedDeckStrength: number;
          deckStrengthDelta: number;
          improvesDeckStrength: boolean;
          reason: string;
          tradeoffs: string[];
        }> = [];
        let eligibleCandidateCount = 0;

        for (const automaticSourceId of automaticDeckSourceIds) {
          const automaticSource = cardMap.get(automaticSourceId);
          const sourceScores = scoredUniverse.get(automaticSourceId);
          if (!automaticSource || !sourceScores) continue;

          const candidates = [...sourceScores.entries()]
            .filter(
              ([candidateOracleId, scored]) =>
                scored.output.eligible &&
                !deckOracleIds.has(candidateOracleId) &&
                isDeckLegalCandidate(candidateOracleId),
            )
            .map(([candidateOracleId, scored]) => {
              const candidateCard = cardMap.get(candidateOracleId)!;
              const contribution = modifierContribution(scored.output);
              const projectedStrengthAfter = calculateDeckStrength(
                applyDeckStrengthChanges(deckStrengthCards, [
                  {
                    sourceOracleId: automaticSourceId,
                    candidate: toDeckStrengthCard(candidateCard),
                  },
                ]),
              );
              const projectedStrengthDelta = Number(
                (
                  projectedStrengthAfter.score - baselineDeckStrength.score
                ).toFixed(2),
              );
              return {
                sourceOracleId: automaticSourceId,
                sourceName: automaticSource.name,
                candidateOracleId,
                candidateName: candidateCard.name,
                score: scored.output.scores.replacement,
                classification: scored.output.classification,
                confidence: scored.output.confidence,
                modifierContribution: contribution,
                baseFitScore: scored.output.scores.replacement - contribution,
                objectiveScore:
                  scored.output.scores.replacement +
                  contribution * 4 +
                  projectedStrengthDelta * DECK_STRENGTH_OBJECTIVE_WEIGHT,
                projectedDeckStrength: projectedStrengthAfter.score,
                deckStrengthDelta: projectedStrengthDelta,
                improvesDeckStrength: projectedStrengthDelta >= 0.05,
                reason: scored.output.reason.primary,
                tradeoffs: scored.output.reason.tradeoffs,
              };
            })
            .filter(
              (candidate) =>
                candidate.score >= (thresholds.score ?? 60) &&
                candidate.baseFitScore >= 55 &&
                (modifiers.length === 0 || candidate.modifierContribution >= 0),
            );
          eligibleCandidateCount += candidates.length;
          candidates.sort(
            (left, right) =>
              Number(right.modifierContribution > 0) -
                Number(left.modifierContribution > 0) ||
              right.objectiveScore - left.objectiveScore ||
              right.modifierContribution - left.modifierContribution ||
              right.score - left.score ||
              left.candidateName.localeCompare(right.candidateName),
          );
          rankedChanges.push(
            ...candidates.slice(0, Math.max(10, requestedChanges * 3)),
          );
        }

        rankedChanges.sort(
          (left, right) =>
            Number(right.modifierContribution > 0) -
              Number(left.modifierContribution > 0) ||
            right.objectiveScore - left.objectiveScore ||
            right.modifierContribution - left.modifierContribution ||
            right.score - left.score ||
            left.sourceName.localeCompare(right.sourceName),
        );
        const usedSources = new Set<string>();
        const usedCandidates = new Set<string>();
        const suggestions = rankedChanges
          .filter((change) => {
            if (usedSources.has(change.sourceOracleId)) return false;
            if (usedCandidates.has(change.candidateOracleId)) return false;
            usedSources.add(change.sourceOracleId);
            usedCandidates.add(change.candidateOracleId);
            return true;
          })
          .slice(0, requestedChanges)
          .map((change, index) => ({ rank: index + 1, ...change }));
        const requestedChangeContributed =
          modifiers.length === 0 ||
          suggestions.some((change) => change.modifierContribution > 0);
        const strengthChanges: DeckStrengthChange[] = suggestions.map(
          (suggestion) => ({
            sourceOracleId: suggestion.sourceOracleId,
            candidate: toDeckStrengthCard(
              cardMap.get(suggestion.candidateOracleId)!,
            ),
          }),
        );
        const finalDeckStrength = calculateDeckStrength(
          applyDeckStrengthChanges(deckStrengthCards, strengthChanges),
        );
        const deckStrengthDelta = Number(
          (finalDeckStrength.score - baselineDeckStrength.score).toFixed(2),
        );
        const deckStrength = {
          before: baselineDeckStrength,
          after: finalDeckStrength,
          delta: deckStrengthDelta,
          improved: deckStrengthDelta >= 0.05,
          marker:
            deckStrengthDelta >= 0.05
              ? ("DECK_IMPROVED" as const)
              : ("NO_MEASURABLE_IMPROVEMENT" as const),
        };
        const deckStrengthImproved = deckStrength.improved;
        const planReady =
          suggestions.length === requestedChanges &&
          requestedChangeContributed &&
          deckStrengthImproved;
        const averageScore = suggestions.length
          ? suggestions.reduce((total, change) => total + change.score, 0) /
            suggestions.length
          : 0;
        const averageConfidence = suggestions.length
          ? suggestions.reduce(
              (total, change) => total + change.confidence,
              0,
            ) / suggestions.length
          : 0;
        const requestedChange = String(
          recordValue(c.metadata).requestedChange ?? c.candidateName,
        );
        const planOutput = {
          eligible: planReady,
          exclusionCodes: planReady
            ? []
            : [
                suggestions.length !== requestedChanges ||
                !requestedChangeContributed
                  ? "INSUFFICIENT_ALIGNED_REPLACEMENTS"
                  : "DECK_STRENGTH_NOT_IMPROVED",
              ],
          scores: {
            replacement: averageScore,
            sameColor: averageScore,
            crossColor: averageScore,
            power: deckStrength.after.score,
            budget: null,
            theme: null,
          },
          classification: planReady ? "STRICT_UPGRADE" : "UNSURE",
          confidence: averageConfidence,
          reason: {
            primary: planReady
              ? `Selected ${suggestions.length} deck changes that improve deck strength from ${deckStrength.before.score} to ${deckStrength.after.score} while satisfying: ${requestedChange}`
              : `Found ${suggestions.length} of ${requestedChanges} requested deck changes for: ${requestedChange}`,
            tradeoffs: planReady
              ? []
              : [
                  deckStrengthImproved
                    ? "Not enough analyzed, eligible replacements had a positive requested-change contribution."
                    : "The proposed changes did not produce a measurable deck-strength improvement.",
                ],
          },
          components: [],
          diagnostics: {
            automaticDeckReplacement: {
              schemaVersion: "automatic-deck-replacement-v2",
              requestedChange,
              requestedChanges,
              deckCardCount: deckOracleIds.size,
              eligibleCandidateCount,
              deckStrengthModelVersion: DECK_STRENGTH_MODEL_VERSION,
              deckStrength,
              deckImprovement: {
                improved: deckStrengthImproved,
                marker: deckStrength.marker,
                scoreBefore: deckStrength.before.score,
                scoreAfter: deckStrength.after.score,
                scoreDelta: deckStrength.delta,
                edhPowerLevelBefore: deckStrength.before.edhPowerLevel,
                edhPowerLevelAfter: deckStrength.after.edhPowerLevel,
                commanderBracketBefore:
                  deckStrength.before.estimatedCommanderBracket,
                commanderBracketAfter:
                  deckStrength.after.estimatedCommanderBracket,
              },
              validation: {
                passed: planReady,
                suggestedChanges: suggestions.length,
                requestedChanges,
                candidatesAreOutsideOriginalDeck: suggestions.every(
                  (change) => !deckOracleIds.has(change.candidateOracleId),
                ),
                uniqueOutgoingCards:
                  new Set(suggestions.map((change) => change.sourceOracleId))
                    .size === suggestions.length,
                uniqueIncomingCards:
                  new Set(suggestions.map((change) => change.candidateOracleId))
                    .size === suggestions.length,
                requestedChangeContributed,
                deckStrengthImproved,
                minimumBaseFitSatisfied: suggestions.every(
                  (change) => change.baseFitScore >= 55,
                ),
              },
              suggestions,
            },
          },
        };

        caseResultRecords.push({
          variantResultId: variant.id,
          evaluationCaseId: c.id,
          status: planReady ? "SCORED" : "EXCLUDED",
          score: averageScore,
          rank: planReady ? 1 : null,
          eligibleCandidateCount,
          classification: planOutput.classification,
          confidence: averageConfidence,
          classificationCorrect: c.expectedClassificationSet.includes(
            planOutput.classification,
          ),
          rankPass: planReady,
          scorePass: averageScore >= thresholds.score!,
          output: planOutput,
          inputFingerprint: sha256Hex(
            canonicalJson({
              fingerprint,
              runtimeContextHash,
              deckStrengthModelVersion: DECK_STRENGTH_MODEL_VERSION,
              requestedChange,
              requestedChanges,
            }),
          ),
          cacheHit: false,
          durationMicros: null,
          errorCode: planReady ? null : "INSUFFICIENT_ALIGNED_REPLACEMENTS",
          errorMessage: planReady
            ? null
            : `Only ${suggestions.length} of ${requestedChanges} requested changes could be selected.`,
          expectedLabel: c.expectedLabel,
          expectedClassificationSet: c.expectedClassificationSet,
          relevanceGrade: c.relevanceGrade,
          candidateUniverseSize: eligibleCandidateCount,
        });
        continue;
      }

      if (!srcCard || !candCard || !pairSnapshot) {
        caseResultRecords.push({
          variantResultId: variant.id,
          evaluationCaseId: c.id,
          status: "INPUT_MISSING",
          score: null,
          rank: null,
          eligibleCandidateCount: null,
          classification: null,
          confidence: null,
          classificationCorrect: null,
          rankPass: null,
          scorePass: null,
          output: null,
          inputFingerprint: null,
          cacheHit: false,
          durationMicros: null,
          errorCode: "INPUT_MISSING",
          errorMessage: !srcCard
            ? `Source card not resolved: ${c.sourceName}`
            : !candCard
              ? `Candidate card not resolved: ${c.candidateName}`
              : `PairAnalysis missing for ${c.sourceName} -> ${c.candidateName}`,
          expectedLabel: c.expectedLabel,
          expectedClassificationSet: c.expectedClassificationSet,
          relevanceGrade: c.relevanceGrade,
          candidateUniverseSize: universeSize,
        });
        continue;
      }

      const scoredPair =
        srcId && candId ? scoredUniverse.get(srcId)?.get(candId) : null;
      if (!scoredPair) {
        caseResultRecords.push({
          variantResultId: variant.id,
          evaluationCaseId: c.id,
          status: "INPUT_MISSING",
          score: null,
          rank: null,
          eligibleCandidateCount: null,
          classification: null,
          confidence: null,
          classificationCorrect: null,
          rankPass: null,
          scorePass: null,
          output: null,
          inputFingerprint: null,
          cacheHit: false,
          durationMicros: null,
          errorCode: "PAIR_NOT_SCORED",
          errorMessage: "Pair could not be scored",
          expectedLabel: c.expectedLabel,
          expectedClassificationSet: c.expectedClassificationSet,
          relevanceGrade: c.relevanceGrade,
          candidateUniverseSize: universeSize,
        });
        continue;
      }

      const output = scoredPair.output;
      const isEligible = output.eligible;

      // Ranking calculation across the source's candidate universe
      let rank: number | null = null;
      let eligibleCandidateCount: number | null = null;
      let rankingContext: Record<string, unknown> | null = null;

      if (isRankingMode && isEligible && srcId) {
        const universeScores: Array<{
          candId: string;
          candidateName: string;
          score: number;
          classification: string;
        }> = [];
        const sourceMap = scoredUniverse.get(srcId);
        if (sourceMap) {
          for (const [uCandId, uScored] of sourceMap.entries()) {
            if (uScored.output.eligible) {
              universeScores.push({
                candId: uCandId,
                candidateName: cardMap.get(uCandId)?.name ?? uCandId,
                score: uScored.output.scores.replacement,
                classification: uScored.output.classification,
              });
            }
          }
        }
        eligibleCandidateCount = universeScores.length;
        universeScores.sort((a, b) => {
          if (b.score !== a.score) return b.score - a.score;
          return a.candId.localeCompare(b.candId);
        });

        const foundIdx = universeScores.findIndex((u) => u.candId === candId);
        if (foundIdx >= 0) {
          rank = foundIdx + 1;
          const windowEndExclusive = Math.min(
            universeScores.length,
            foundIdx + 1 + RANKING_CONTEXT_CARDS_AFTER_TARGET,
          );
          const windowStart = Math.max(
            0,
            windowEndExclusive - RANKING_CONTEXT_MAX_CARDS,
          );
          const candidates = universeScores
            .slice(windowStart, windowEndExclusive)
            .map((candidate, index) => ({
              rank: windowStart + index + 1,
              candidateOracleId: candidate.candId,
              candidateName: candidate.candidateName,
              score: candidate.score,
              classification: candidate.classification,
              isTarget: candidate.candId === candId,
            }));

          rankingContext = {
            schemaVersion: "evaluation-ranking-context-v3",
            targetRank: rank,
            eligibleCandidateCount,
            candidates,
            windowStartRank: windowStart + 1,
            windowEndRank: windowEndExclusive,
            totalAbove: foundIdx,
            totalBelow: universeScores.length - foundIdx - 1,
            omittedAbove: windowStart,
            omittedBelow: universeScores.length - windowEndExclusive,
          };
        }
      }

      const classificationCorrect = c.expectedClassificationSet.includes(
        output.classification,
      );
      const scorePass = output.scores.replacement >= thresholds.score!;
      const rankPass = rank !== null ? rank <= thresholds.rank! : false;
      const persistedOutput = rankingContext
        ? {
            ...output,
            diagnostics: {
              ...output.diagnostics,
              rankingContext,
            },
          }
        : output;

      caseResultRecords.push({
        variantResultId: variant.id,
        evaluationCaseId: c.id,
        status: isEligible ? "SCORED" : "EXCLUDED",
        score: output.scores.replacement,
        rank,
        eligibleCandidateCount,
        classification: output.classification,
        confidence: output.confidence,
        classificationCorrect,
        rankPass,
        scorePass,
        output: persistedOutput as any,
        inputFingerprint: scoredPair.inputFingerprint,
        cacheHit: scoredPair.cacheHit,
        durationMicros: null,
        errorCode: null,
        errorMessage: null,
        expectedLabel: c.expectedLabel,
        expectedClassificationSet: c.expectedClassificationSet,
        relevanceGrade: c.relevanceGrade,
        candidateUniverseSize: universeSize,
      });
    }

    const durationMs = Date.now() - startTime;
    const metrics = computeVariantMetrics(
      caseResultRecords,
      thresholds,
      durationMs,
    );

    // Save case results in DB
    for (const cr of caseResultRecords) {
      await db.evaluationCaseResult.upsert({
        where: {
          variantResultId_evaluationCaseId: {
            variantResultId: cr.variantResultId,
            evaluationCaseId: cr.evaluationCaseId,
          },
        },
        create: {
          variantResultId: cr.variantResultId,
          evaluationCaseId: cr.evaluationCaseId,
          status: cr.status,
          score: cr.score,
          rank: cr.rank,
          eligibleCandidateCount: cr.eligibleCandidateCount,
          classification: cr.classification,
          confidence: cr.confidence,
          classificationCorrect: cr.classificationCorrect,
          rankPass: cr.rankPass,
          scorePass: cr.scorePass,
          output: cr.output,
          inputFingerprint: cr.inputFingerprint,
          cacheHit: cr.cacheHit,
          durationMicros: cr.durationMicros,
          errorCode: cr.errorCode,
          errorMessage: cr.errorMessage,
        },
        update: {
          status: cr.status,
          score: cr.score,
          rank: cr.rank,
          eligibleCandidateCount: cr.eligibleCandidateCount,
          classification: cr.classification,
          confidence: cr.confidence,
          classificationCorrect: cr.classificationCorrect,
          rankPass: cr.rankPass,
          scorePass: cr.scorePass,
          output: cr.output,
          inputFingerprint: cr.inputFingerprint,
          cacheHit: cr.cacheHit,
        },
      });
    }

    await db.evaluationVariantResult.update({
      where: { id: variant.id },
      data: {
        status: "COMPLETED",
        metrics: metrics as any,
        durationMs,
        scoredPairCount: caseResultRecords.length,
        cacheHitCount: cacheHits,
        cacheMissCount: cacheMisses,
        completedAt: new Date(),
      },
    });

    variantResultsData.push({
      variantKey: variant.variantKey,
      metrics,
      caseResults: caseResultRecords,
    });

    completedVariants++;
    const currentProgress =
      30 + Math.floor((completedVariants / variants.length) * 50);
    await db.evaluationRun.update({
      where: { id: runId },
      data: { progress: currentProgress },
    });
  }

  // 6. Build comparisons against baseline
  const baselineData =
    variantResultsData.find((v) => v.variantKey === run.baselineVariantKey) ??
    variantResultsData[0];

  const comparisons: Record<string, any> = {};
  if (baselineData) {
    for (const vData of variantResultsData) {
      if (vData.variantKey !== baselineData.variantKey) {
        comparisons[vData.variantKey] = compareVariantToBaseline(
          baselineData,
          vData,
        );
      }
    }
  }

  const inputSummary = {
    totalCases: cases.length,
    resolvedCards: cardMap.size,
    scorableCases: cases.filter((c) =>
      c.caseType === AUTOMATIC_DECK_REPLACEMENT_CASE_TYPE
        ? automaticDeckSourceIds.size > 0
        : Boolean(c.sourceOracleId && c.candidateOracleId),
    ).length,
  };

  await db.evaluationRun.update({
    where: { id: runId },
    data: {
      status: "COMPLETED",
      progress: 100,
      inputSummary: inputSummary as any,
      comparisonSummary: comparisons as any,
      completedAt: new Date(),
    },
  });

  console.log(`[EvaluationRun] Job ${jobId} complete for Run ${runId}`);
}

/**
 * Dataset Preparation Processor
 */
export async function evaluationPrepareProcessor(
  jobId: string,
  payload: unknown,
): Promise<void> {
  const {
    datasetId,
    required_analysis_version = "1.0",
    queue_missing_pairs = true,
  } = payload as EvaluationPreparePayload;

  const dataset = await db.evaluationDataset.findUnique({
    where: { id: datasetId },
    include: { cases: true },
  });

  if (!dataset) {
    throw new Error(`Dataset ${datasetId} not found`);
  }

  let resolvedCount = 0;
  let unresolvedCount = 0;
  let missingPairsCount = 0;
  let queuedPairsCount = 0;

  for (const c of dataset.cases) {
    if (c.caseType === AUTOMATIC_DECK_REPLACEMENT_CASE_TYPE) {
      resolvedCount++;
      await db.evaluationCase.update({
        where: { id: c.id },
        data: { resolutionStatus: "RESOLVED" },
      });
      continue;
    }

    let sourceId = c.sourceOracleId;
    let candidateId = c.candidateOracleId;

    if (!sourceId && c.sourceName) {
      const card = await db.card.findFirst({
        where: { name: { equals: c.sourceName, mode: "insensitive" } },
      });
      if (card) {
        sourceId = card.oracleId;
      }
    }

    if (!candidateId && c.candidateName) {
      const card = await db.card.findFirst({
        where: { name: { equals: c.candidateName, mode: "insensitive" } },
      });
      if (card) {
        candidateId = card.oracleId;
      }
    }

    const resolutionStatus = sourceId && candidateId ? "RESOLVED" : "NOT_FOUND";
    if (resolutionStatus === "RESOLVED") {
      resolvedCount++;
    } else {
      unresolvedCount++;
    }

    await db.evaluationCase.update({
      where: { id: c.id },
      data: {
        sourceOracleId: sourceId,
        candidateOracleId: candidateId,
        resolutionStatus,
      },
    });

    if (sourceId && candidateId) {
      const pair = await db.pairAnalysis.findFirst({
        where: {
          OR: [
            { cardAOracleId: sourceId, cardBOracleId: candidateId },
            { cardAOracleId: candidateId, cardBOracleId: sourceId },
          ],
        },
      });

      if (!pair) {
        missingPairsCount++;
        if (queue_missing_pairs) {
          try {
            await db.job.create({
              data: {
                type: "analyze_pair",
                status: "PENDING",
                payload: {
                  card_a_oracle_id: sourceId,
                  card_b_oracle_id: candidateId,
                  required_analysis_version,
                },
              },
            });
            queuedPairsCount++;
          } catch (error) {
            const code =
              error && typeof error === "object" && "code" in error
                ? String(error.code)
                : null;
            if (code !== "P2002") throw error;
          }
        }
      }
    }
  }

  console.log(
    `[EvaluationPrepare] Job ${jobId} complete. Resolved: ${resolvedCount}, Unresolved: ${unresolvedCount}, Missing pairs: ${missingPairsCount}, Queued: ${queuedPairsCount}`,
  );
}
