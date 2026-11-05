import { z } from "zod";
import type {
  ReplacementScoringStrategy,
  ScoringStrategyMeta,
  ReplacementScoringInputV1,
  ReplacementScoringOutputV1,
  ScoringComponentOutput,
} from "../../types";
import {
  scoreReplacement,
  type ScoringResult,
} from "../../../index";
import type { ScoringProfile, ChangeVector } from "@repo/mtg-types";

export const replacementVectorV2ConfigSchema = z.object({
  sensitivity: z.number().min(0.5).max(10).default(3.0),
  weights: z
    .object({
      power: z.number().min(0).max(10).default(1.0),
      sameColor: z.number().min(0).max(10).default(1.0),
      crossColor: z.number().min(0).max(10).default(0.5),
      budget: z.number().min(0).max(10).default(0.0),
      theme: z.number().min(0).max(10).default(0.0),
    })
    .default({
      power: 1.0,
      sameColor: 1.0,
      crossColor: 0.5,
      budget: 0.0,
      theme: 0.0,
    }),
  constraints: z
    .object({
      sameColorHardConstraint: z.boolean().default(false),
      crossColorPenaltyFactor: z.number().min(0).max(1).default(0.15),
      budgetCeiling: z.number().positive().optional(),
      budgetHardConstraint: z.boolean().default(false),
      selectedThemes: z.array(z.string()).default([]),
    })
    .default({
      sameColorHardConstraint: false,
      crossColorPenaltyFactor: 0.15,
      budgetHardConstraint: false,
      selectedThemes: [],
    }),
});

export type ReplacementVectorV2Config = z.output<
  typeof replacementVectorV2ConfigSchema
>;

export const replacementVectorV2Meta: ScoringStrategyMeta = {
  key: "replacement-vector-v2",
  family: "replacement-vector",
  version: "v2",
  label: "Replacement Vector v2 (Normalized 0-100 Spread)",
  description:
    "Normalized change-vector engine with configurable sensitivity scaling across full 0-100 range for clear upgrade/downgrade separation.",
  strategyType: "replacement-scoring",
  inputContractVersion: "replacement-scoring-input-v1",
  outputContractVersion: "replacement-scoring-output-v1",
  createdAt: "2026-10-07T00:00:00.000Z",
  updatedAt: "2026-10-07T00:00:00.000Z",
  deprecated: false,
};

export const replacementVectorV2DefaultConfig: Readonly<ReplacementVectorV2Config> =
  Object.freeze(replacementVectorV2ConfigSchema.parse({}));

function scaleSpread(score: number, sensitivity: number): number {
  const delta = score - 50;
  const scaled = 50 + delta * sensitivity;
  return Math.max(0, Math.min(100, Math.round(scaled)));
}

export const replacementVectorV2Strategy: ReplacementScoringStrategy<
  ReplacementVectorV2Config,
  z.input<typeof replacementVectorV2ConfigSchema>
> = {
  meta: replacementVectorV2Meta,
  configSchema: replacementVectorV2ConfigSchema,
  defaultConfig: replacementVectorV2DefaultConfig,
  score(
    input: Readonly<ReplacementScoringInputV1>,
    config: Readonly<ReplacementVectorV2Config>
  ): ReplacementScoringOutputV1 {
    const validatedConfig = replacementVectorV2ConfigSchema.parse(config);

    const vectors: ChangeVector[] = [
      {
        id: "power",
        version: "2.0",
        label: "Power",
        description: "Power / Gameplay Efficiency",
        weight: validatedConfig.weights.power,
        is_hard_constraint: false,
      },
      {
        id: "same_color",
        version: "2.0",
        label: "Same-Color Preservation",
        description: "Same-Color Preservation",
        weight: validatedConfig.weights.sameColor,
        is_hard_constraint:
          validatedConfig.constraints.sameColorHardConstraint,
      },
      {
        id: "cross_color",
        version: "2.0",
        label: "Cross-Color Willingness",
        description: "Cross-Color Willingness",
        weight: validatedConfig.weights.crossColor,
        is_hard_constraint: false,
        constraint_value:
          validatedConfig.constraints.crossColorPenaltyFactor,
      },
    ];

    if (
      validatedConfig.weights.budget > 0 ||
      validatedConfig.constraints.budgetHardConstraint
    ) {
      vectors.push({
        id: "budget",
        version: "2.0",
        label: "Price / Budget",
        description: "Price / Budget",
        weight: validatedConfig.weights.budget,
        is_hard_constraint: validatedConfig.constraints.budgetHardConstraint,
        constraint_value: validatedConfig.constraints.budgetCeiling,
      });
    }

    if (
      validatedConfig.weights.theme > 0 ||
      validatedConfig.constraints.selectedThemes.length > 0
    ) {
      vectors.push({
        id: "theme",
        version: "2.0",
        label: "Theme / Flavor",
        description: "Theme / Flavor",
        weight: validatedConfig.weights.theme,
        is_hard_constraint: false,
        constraint_value: validatedConfig.constraints.selectedThemes,
      });
    }

    const profile: ScoringProfile = {
      id: "profile-vector-v2",
      version: "2.0",
      name: "Replacement Vector v2 Profile",
      vectors,
      color_change_penalty: validatedConfig.constraints.crossColorPenaltyFactor,
      confidence_threshold: 0.6,
      recommendation_threshold: 50,
      max_results: 10,
    };

    const sourcePrice = input.source.priceUsd;
    const candidatePrice = input.candidate.priceUsd;
    const priceDelta =
      sourcePrice !== null && candidatePrice !== null
        ? candidatePrice - sourcePrice
        : null;

    const vectorInput = {
      sourceColors: [...input.source.colors],
      candidateColors: [...input.candidate.colors],
      priceDelta,
      sourcePriceUsd: sourcePrice,
      candidatePriceUsd: candidatePrice,
      sourceThemes: [],
      candidateThemes: [],
      cubeContext: input.runtimeContext ?? undefined,
    };

    const rawResult: ScoringResult = scoreReplacement(
      input.pair.dimensions,
      vectorInput,
      profile,
      input.runtimeContext ?? undefined
    );

    const exclusionCodes: string[] = [];
    let eligible = true;
    for (const vo of rawResult.vectorOutputs) {
      if (vo.hardFilterFailed) {
        eligible = false;
        exclusionCodes.push(`HARD_FILTER_${vo.vectorId.toUpperCase()}`);
      }
    }

    const sensitivity = validatedConfig.sensitivity;

    // Apply normalized sensitivity spread
    const normalizedReplacement = scaleSpread(rawResult.scores.replacement, sensitivity);
    const normalizedPower = scaleSpread(rawResult.scores.power, sensitivity);
    const normalizedSameColor = scaleSpread(rawResult.scores.same_color, sensitivity);
    const normalizedCrossColor = scaleSpread(rawResult.scores.cross_color, sensitivity);
    const normalizedBudget =
      rawResult.scores.budget !== null
        ? scaleSpread(rawResult.scores.budget, sensitivity)
        : null;
    const normalizedTheme =
      rawResult.scores.theme !== null
        ? scaleSpread(rawResult.scores.theme, sensitivity)
        : null;

    // Dynamic semantic classification based on normalized score
    let classification: ReplacementScoringOutputV1["classification"] = rawResult.classification;
    if (input.pair.dimensions.confidence >= 0.5) {
      if (
        normalizedPower >= 85 &&
        input.pair.dimensions.mana_efficiency_delta >= 0 &&
        input.pair.dimensions.drawbacks <= 10 &&
        input.pair.dimensions.confidence >= 0.85
      ) {
        classification =
          input.pair.dimensions.confidence >= 0.95
            ? "STRICT_UPGRADE"
            : "NEAR_STRICT_UPGRADE";
      } else if (normalizedPower >= 65) {
        classification = "ROLE_UPGRADE";
      } else if (normalizedPower >= 40) {
        classification = "SIMILAR";
      } else {
        classification = "UNSURE";
      }
    }

    const components: ScoringComponentOutput[] = rawResult.vectorOutputs.map(
      (vo) => ({
        key: vo.vectorId,
        version: vo.version,
        rawValue: vo.score,
        contribution: scaleSpread(vo.score, sensitivity),
        explanation: `${vo.explanation} (Normalized: ${scaleSpread(vo.score, sensitivity)}/100)`,
      })
    );

    return {
      eligible,
      exclusionCodes,
      scores: {
        replacement: normalizedReplacement,
        sameColor: normalizedSameColor,
        crossColor: normalizedCrossColor,
        power: normalizedPower,
        budget: normalizedBudget,
        theme: normalizedTheme,
      },
      classification,
      confidence: rawResult.confidence,
      reason: rawResult.reason,
      components,
      diagnostics: {
        sensitivity,
        rawScores: rawResult.scores,
        vectorCount: rawResult.vectorOutputs.length,
        contextBonusCount: rawResult.contextBonuses.length,
      },
    };
  },
};
