import { z } from "zod";
import type {
  ReplacementScoringStrategy,
  ScoringStrategyMeta,
  ReplacementScoringInputV1,
  ReplacementScoringOutputV1,
} from "../../types";
import { derivePowerScore } from "@repo/mtg-domain";

export const replacementLegacyRankingV1ConfigSchema = z.object({});
export type ReplacementLegacyRankingV1Config = z.infer<
  typeof replacementLegacyRankingV1ConfigSchema
>;

/**
 * Strategy metadata for the replacement-legacy-ranking-v1 registry key.
 */
export const replacementLegacyRankingV1Meta: ScoringStrategyMeta = {
  key: "replacement-legacy-ranking-v1",
  family: "replacement-legacy-ranking",
  version: "v1",
  label: "Legacy SQL Ranking v1",
  description:
    "Exact TypeScript reproduction of the workers/ranking.ts SQL scoring formula.",
  strategyType: "replacement-scoring",
  inputContractVersion: "replacement-scoring-input-v1",
  outputContractVersion: "replacement-scoring-output-v1",
  createdAt: "2026-10-07T00:00:00.000Z",
  updatedAt: "2026-10-07T00:00:00.000Z",
  deprecated: false,
};

/**
 * Exact TS reproduction of:
 * function powerScoreSQL(...) in workers/mtg-analysis-worker/src/processors/ranking.ts
 */
export function computeLegacyPowerScore(dims: ReplacementScoringInputV1["pair"]["dimensions"]): number {
  const sum =
    50 +
    dims.mana_efficiency_delta * 0.25 +
    dims.effect_magnitude_delta * 0.25 +
    dims.target_flexibility_delta * 0.1 +
    dims.timing_quality_delta * 0.1 +
    dims.reliability_delta * 0.1 +
    dims.additional_upside * 0.08 -
    dims.drawbacks * 0.05 +
    dims.stat_quality_delta * 0.04 +
    dims.keyword_quality_delta * 0.02 +
    dims.modal_flexibility_delta * 0.01;

  const rounded = Math.round(sum);
  return Math.max(0, Math.min(100, rounded));
}

/**
 * Exact TS reproduction of:
 * function classifySQL(...) in workers/mtg-analysis-worker/src/processors/ranking.ts
 */
export function computeLegacyClassification(
  pwScore: number,
  dims: ReplacementScoringInputV1["pair"]["dimensions"],
  confidence: number
): ReplacementScoringOutputV1["classification"] {
  if (confidence < 0.5) return "UNSURE";
  if (dims.functional_similarity < 40) return "SIMILAR";
  if (
    pwScore >= 75 &&
    dims.mana_efficiency_delta >= 0 &&
    dims.drawbacks <= 10 &&
    confidence >= 0.95
  ) {
    return "STRICT_UPGRADE";
  }
  if (
    pwScore >= 75 &&
    dims.mana_efficiency_delta >= 0 &&
    dims.drawbacks <= 10 &&
    confidence >= 0.85
  ) {
    return "NEAR_STRICT_UPGRADE";
  }
  if (pwScore >= 60) return "ROLE_UPGRADE";
  return "SIMILAR";
}

export const replacementLegacyRankingV1Strategy: ReplacementScoringStrategy<ReplacementLegacyRankingV1Config> =
  {
    meta: replacementLegacyRankingV1Meta,
    configSchema: replacementLegacyRankingV1ConfigSchema,
    defaultConfig: Object.freeze({}),
    score(
      input: Readonly<ReplacementScoringInputV1>,
      _config: Readonly<ReplacementLegacyRankingV1Config>
    ): ReplacementScoringOutputV1 {
      const { dimensions } = input.pair;
      const confidence = dimensions.confidence;
      const powerScore = computeLegacyPowerScore(dimensions);
      const classification = computeLegacyClassification(
        powerScore,
        dimensions,
        confidence
      );

      const scores = {
        replacement: powerScore,
        sameColor: powerScore,
        crossColor: powerScore,
        power: powerScore,
        budget: null,
        theme: null,
      };

      return {
        eligible: true,
        exclusionCodes: [],
        scores,
        classification,
        confidence,
        reason: {
          primary: `Power score ${powerScore}/100 from legacy formula`,
          dimensions: {
            power: `Power score ${powerScore}/100`,
          },
          tradeoffs: [],
          color_impact: null,
          theme_impact: null,
          price_impact: null,
        },
        components: [
          {
            key: "power",
            version: "1.0",
            rawValue: powerScore,
            contribution: powerScore,
            explanation: `Legacy power score calculated as ${powerScore}`,
          },
        ],
        diagnostics: {
          legacyPowerScore: powerScore,
          manaEfficiencyDelta: dimensions.mana_efficiency_delta,
          effectMagnitudeDelta: dimensions.effect_magnitude_delta,
        },
      };
    },
  };
