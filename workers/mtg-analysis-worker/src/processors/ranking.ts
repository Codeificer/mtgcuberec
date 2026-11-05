/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Ranking recompute processor.
 * Recalculates ReplacementEdge scores from stored PairAnalysis data.
 * Does NOT re-run semantic parsing or embedding generation.
 *
 * Performance design:
 * All scoring math is expressed as inline SQL expressions and runs entirely
 * inside Postgres.  No pair data is shipped to Node.js; the worker just
 * fires one INSERT … SELECT per job and waits for the DB to finish.
 *
 * derivePowerScore() SQL equivalent (weights from DEFAULT_SCORE_WEIGHTS):
 *   GREATEST(0, LEAST(100, ROUND(50
 *     + mana_efficiency_delta  * 0.25
 *     + effect_magnitude_delta * 0.25
 *     + target_flexibility_delta * 0.10
 *     + timing_quality_delta   * 0.10
 *     + reliability_delta      * 0.10
 *     + additional_upside      * 0.08
 *     - drawbacks              * 0.05
 *     + stat_quality_delta     * 0.04
 *     + keyword_quality_delta  * 0.02
 *     + modal_flexibility_delta * 0.01
 *   )::numeric)
 *
 * sameColorScore = powerScore (color penalty only applied at query time, not stored)
 * crossColorScore = powerScore (same)
 * replacementScore = 0.6 * powerScore + 0.4 * sameColorScore = powerScore (same weights)
 *
 * classification SQL mirrors classifyReplacement() in @repo/mtg-scoring.
 */

import { getMtgDb } from "@repo/mtg-db";

const db = getMtgDb();
const SCORING_VERSION = "1.0";

interface RankingPayload {
  oracle_ids?: string[];
  scoring_version?: string;
}

// When true, rows that already exist are silently skipped instead of updated.
// This eliminates all row-level lock contention during the initial backfill.
const INSERT_ONLY = process.env.RANKING_INSERT_ONLY === "true";

/**
 * SQL inline for derivePowerScore(dims) — mirrors DEFAULT_SCORE_WEIGHTS exactly.
 * `prefix` is the column alias prefix for the direction (e.g. "" for AtoB, "b_" for BtoA).
 */
function powerScoreSQL(
  manaEff: string,
  effectMag: string,
  targetFlex: string,
  timing: string,
  reliability: string,
  upside: string,
  drawbacks: string,
  statQuality: string,
  keywordQuality: string,
  modalFlex: string,
): string {
  return `GREATEST(0, LEAST(100, ROUND((50
    + ${manaEff}    * 0.25
    + ${effectMag}  * 0.25
    + ${targetFlex} * 0.10
    + ${timing}     * 0.10
    + ${reliability}* 0.10
    + ${upside}     * 0.08
    - ${drawbacks}  * 0.05
    + ${statQuality}* 0.04
    + ${keywordQuality}* 0.02
    + ${modalFlex}  * 0.01
  )::numeric)))`;
}

/**
 * SQL inline for classifyReplacement() — mirrors @repo/mtg-scoring classification logic.
 * confidence < 0.5 → UNSURE
 * functional_similarity < 40 → SIMILAR
 * powerScore >= 75 AND mana_efficiency_delta >= 0 AND drawbacks <= 10 AND confidence >= 0.85
 *   → confidence >= 0.95 ? STRICT_UPGRADE : NEAR_STRICT_UPGRADE
 * powerScore >= 60 → UPGRADE
 * powerScore >= 40 → SIDEGRADE
 * → DOWNGRADE
 */
function classifySQL(
  pwScore: string,
  funcSim: string,
  manaEff: string,
  drawbacks: string,
  confidence: string,
): string {
  return `CASE
    WHEN ${confidence} < 0.5 THEN 'UNSURE'
    WHEN ${funcSim} < 40 THEN 'SIMILAR'
    WHEN ${pwScore} >= 75 AND ${manaEff} >= 0 AND ${drawbacks} <= 10 AND ${confidence} >= 0.95 THEN 'STRICT_UPGRADE'
    WHEN ${pwScore} >= 75 AND ${manaEff} >= 0 AND ${drawbacks} <= 10 AND ${confidence} >= 0.85 THEN 'NEAR_STRICT_UPGRADE'
    WHEN ${pwScore} >= 60 THEN 'UPGRADE'
    WHEN ${pwScore} >= 40 THEN 'SIDEGRADE'
    ELSE 'DOWNGRADE'
  END`;
}

export async function rankingProcessor(
  jobId: string,
  payload: unknown
): Promise<void> {
  const { oracle_ids } = payload as RankingPayload;

  // No setProgress calls — each db.job.update() on the 4.4GB bloated jobs table
  // costs 100-300ms and serializes all concurrent jobs through 7 indexes.
  // processJob() already marks the job RUNNING/COMPLETED, which is sufficient.

  const conflictClause = INSERT_ONLY
    ? `ON CONFLICT ("sourceOracleId", "candidateOracleId") DO NOTHING`
    : `ON CONFLICT ("sourceOracleId", "candidateOracleId") DO UPDATE SET
        "pairAnalysisId"    = EXCLUDED."pairAnalysisId",
        "colorRelationship" = EXCLUDED."colorRelationship",
        classification      = EXCLUDED.classification,
        "replacementScore"  = EXCLUDED."replacementScore",
        "sameColorScore"    = EXCLUDED."sameColorScore",
        "crossColorScore"   = EXCLUDED."crossColorScore",
        "powerScore"        = EXCLUDED."powerScore",
        "budgetScore"       = EXCLUDED."budgetScore",
        "themeScore"        = EXCLUDED."themeScore",
        confidence          = EXCLUDED.confidence,
        reason              = EXCLUDED.reason,
        "scoringVersion"    = EXCLUDED."scoringVersion",
        "cardDataVersion"   = EXCLUDED."cardDataVersion",
        "analysisVersion"   = EXCLUDED."analysisVersion",
        "updatedAt"         = now()`;

  // Build the scope predicate separately so every direction can also apply
  // universal candidate eligibility rules.
  const scopePredicate: string = oracle_ids?.length
    ? `(pa."cardAOracleId" = ANY($1::text[]) OR pa."cardBOracleId" = ANY($1::text[]))`
    : `TRUE`;

  // AtoB power score SQL
  const pwAtoB = powerScoreSQL(
    'pa."manaEfficiencyAtoB"',
    'pa."effectMagnitudeAtoB"',
    'pa."targetFlexibilityAtoB"',
    'pa."timingQualityAtoB"',
    'pa."reliabilityAtoB"',
    'pa."additionalUpsideAtoB"',
    'pa."drawbacksAtoB"',
    'pa."statQualityAtoB"',
    'pa."keywordQualityAtoB"',
    'pa."modalFlexibilityAtoB"',
  );

  // BtoA power score SQL
  const pwBtoA = powerScoreSQL(
    'pa."manaEfficiencyBtoA"',
    'pa."effectMagnitudeBtoA"',
    'pa."targetFlexibilityBtoA"',
    'pa."timingQualityBtoA"',
    'pa."reliabilityBtoA"',
    'pa."additionalUpsideBtoA"',
    'pa."drawbacksBtoA"',
    'pa."statQualityBtoA"',
    'pa."keywordQualityBtoA"',
    'pa."modalFlexibilityBtoA"',
  );

  const clsAtoB = classifySQL(pwAtoB, 'pa."functionalSimilarity"', 'pa."manaEfficiencyAtoB"', 'pa."drawbacksAtoB"', 'pa.confidence');
  const clsBtoA = classifySQL(pwBtoA, 'pa."functionalSimilarity"', 'pa."manaEfficiencyBtoA"', 'pa."drawbacksBtoA"', 'pa.confidence');

  // Single INSERT … SELECT that scores and writes both directions in one round-trip.
  // CTE emits 2 rows per pair (AtoB + BtoA) then inserts them all at once.
  const sql = `
    WITH scored AS (
      SELECT
        pa."cardAOracleId"   AS src,
        pa."cardBOracleId"   AS cand,
        pa.id                AS pair_id,
        pa."colorRelationship" AS colrel,
        ${clsAtoB}           AS cls,
        ${pwAtoB}::float8    AS pw,
        ${pwAtoB}::float8    AS rep,
        ${pwAtoB}::float8    AS sc,
        ${pwAtoB}::float8    AS cc,
        pa.confidence        AS conf,
        COALESCE(src_card."dataVersion", 'unknown') AS cdv
      FROM pair_analyses pa
      LEFT JOIN cards src_card ON src_card."oracleId" = pa."cardAOracleId"
      LEFT JOIN cards cand_card ON cand_card."oracleId" = pa."cardBOracleId"
      WHERE ${scopePredicate}
        AND (src_card."typeLine" ILIKE '%Token%' OR cand_card."typeLine" NOT ILIKE '%Token%')

      UNION ALL

      SELECT
        pa."cardBOracleId"   AS src,
        pa."cardAOracleId"   AS cand,
        pa.id                AS pair_id,
        pa."colorRelationship" AS colrel,
        ${clsBtoA}           AS cls,
        ${pwBtoA}::float8    AS pw,
        ${pwBtoA}::float8    AS rep,
        ${pwBtoA}::float8    AS sc,
        ${pwBtoA}::float8    AS cc,
        pa.confidence        AS conf,
        COALESCE(src_card."dataVersion", 'unknown') AS cdv
      FROM pair_analyses pa
      LEFT JOIN cards src_card ON src_card."oracleId" = pa."cardBOracleId"
      LEFT JOIN cards cand_card ON cand_card."oracleId" = pa."cardAOracleId"
      WHERE ${scopePredicate}
        AND (src_card."typeLine" ILIKE '%Token%' OR cand_card."typeLine" NOT ILIKE '%Token%')
    )
    INSERT INTO replacement_edges (
      id,
      "sourceOracleId",
      "candidateOracleId",
      "pairAnalysisId",
      "colorRelationship",
      classification,
      "replacementScore",
      "sameColorScore",
      "crossColorScore",
      "powerScore",
      "budgetScore",
      "themeScore",
      confidence,
      reason,
      "scoringVersion",
      "cardDataVersion",
      "analysisVersion",
      "scoredAt",
      "updatedAt"
    )
    SELECT
      gen_random_uuid()::text,
      src, cand, pair_id, colrel, cls,
      rep, sc, cc, pw,
      NULL::float8,
      NULL::float8,
      conf,
      '{}'::jsonb,
      '${SCORING_VERSION}',
      cdv,
      '1.0',
      now(), now()
    FROM scored
    ${conflictClause}
  `;

  if (oracle_ids?.length) {
    await db.$executeRawUnsafe(sql, oracle_ids);
  } else {
    await db.$executeRawUnsafe(sql);
  }

  console.log(`[Ranking] Job ${jobId} complete (sql-scored)`);
}
