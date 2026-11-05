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

export const replacementVectorV1ConfigSchema = z.object({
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

export type ReplacementVectorV1Config = z.output<
  typeof replacementVectorV1ConfigSchema
>;

export const replacementVectorV1Meta: ScoringStrategyMeta = {
  key: "replacement-vector-v1",
  family: "replacement-vector",
  version: "v1",
  label: "Replacement Vector v1",
  description:
    "Composable vector-based scoring engine evaluating power, color preservation, cross-color willingness, budget, and themes.",
  strategyType: "replacement-scoring",
  inputContractVersion: "replacement-scoring-input-v1",
  outputContractVersion: "replacement-scoring-output-v1",
  createdAt: "2026-10-07T00:00:00.000Z",
  updatedAt: "2026-10-07T00:00:00.000Z",
  deprecated: false,
};

export const replacementVectorV1DefaultConfig: Readonly<ReplacementVectorV1Config> =
  Object.freeze(replacementVectorV1ConfigSchema.parse({}));

export const replacementVectorV1Strategy: ReplacementScoringStrategy<
  ReplacementVectorV1Config,
  z.input<typeof replacementVectorV1ConfigSchema>
> =
  {
    meta: replacementVectorV1Meta,
    configSchema: replacementVectorV1ConfigSchema,
    defaultConfig: replacementVectorV1DefaultConfig,
    score(
      input: Readonly<ReplacementScoringInputV1>,
      config: Readonly<ReplacementVectorV1Config>
    ): ReplacementScoringOutputV1 {
      const validatedConfig = replacementVectorV1ConfigSchema.parse(config);

      const vectors: ChangeVector[] = [
        {
          id: "power",
          version: "1.0",
          label: "Power",
          description: "Power / Gameplay Efficiency",
          weight: validatedConfig.weights.power,
          is_hard_constraint: false,
        },
        {
          id: "same_color",
          version: "1.0",
          label: "Same-Color Preservation",
          description: "Same-Color Preservation",
          weight: validatedConfig.weights.sameColor,
          is_hard_constraint:
            validatedConfig.constraints.sameColorHardConstraint,
        },
        {
          id: "cross_color",
          version: "1.0",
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
          version: "1.0",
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
          version: "1.0",
          label: "Theme / Flavor",
          description: "Theme / Flavor",
          weight: validatedConfig.weights.theme,
          is_hard_constraint: false,
          constraint_value: validatedConfig.constraints.selectedThemes,
        });
      }

      const profile: ScoringProfile = {
        id: "profile-vector-v1",
        version: "1.0",
        name: "Replacement Vector v1 Profile",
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
        sourceThemes: [], // Can be populated from keywords or future themes
        candidateThemes: [],
        cubeContext: input.runtimeContext ?? undefined,
      };

      const result: ScoringResult = scoreReplacement(
        input.pair.dimensions,
        vectorInput,
        profile,
        input.runtimeContext ?? undefined
      );

      const exclusionCodes: string[] = [];
      let eligible = true;
      for (const vo of result.vectorOutputs) {
        if (vo.hardFilterFailed) {
          eligible = false;
          exclusionCodes.push(`HARD_FILTER_${vo.vectorId.toUpperCase()}`);
        }
      }

      const components: ScoringComponentOutput[] = result.vectorOutputs.map(
        (vo) => ({
          key: vo.vectorId,
          version: vo.version,
          rawValue: vo.score,
          contribution: vo.score,
          explanation: vo.explanation,
        })
      );

      return {
        eligible,
        exclusionCodes,
        scores: {
          replacement: Math.max(0, Math.min(100, result.scores.replacement)),
          sameColor: Math.max(0, Math.min(100, result.scores.same_color)),
          crossColor: Math.max(0, Math.min(100, result.scores.cross_color)),
          power: Math.max(0, Math.min(100, result.scores.power)),
          budget:
            result.scores.budget !== null
              ? Math.max(0, Math.min(100, result.scores.budget))
              : null,
          theme:
            result.scores.theme !== null
              ? Math.max(0, Math.min(100, result.scores.theme))
              : null,
        },
        classification: result.classification,
        confidence: result.confidence,
        reason: result.reason,
        components,
        diagnostics: {
          vectorCount: result.vectorOutputs.length,
          contextBonusCount: result.contextBonuses.length,
        },
      };
    },
  };
