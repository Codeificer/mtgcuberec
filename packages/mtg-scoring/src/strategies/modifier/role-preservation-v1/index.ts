import { z } from "zod";
import type {
  ModifierStrategyMeta,
  ReplacementModifierStrategy,
} from "../../types";
import { applyScoreModifier, clamp } from "../context-utils";

export const rolePreservationModifierV1ConfigSchema = z.object({
  preferredMinimumSimilarity: z.number().min(0).max(100).default(70),
  penaltyPerPointBelowMinimum: z.number().min(0).max(2).default(0.5),
  maximumPenalty: z.number().min(0).max(50).default(25),
  bonusThreshold: z.number().min(0).max(100).default(92),
  maximumBonus: z.number().min(0).max(10).default(3),
  hardExcludeBelowMinimum: z.boolean().default(false),
  hardMinimumSimilarity: z.number().min(0).max(100).default(30),
});

export type RolePreservationModifierV1Config = z.output<
  typeof rolePreservationModifierV1ConfigSchema
>;

export const rolePreservationModifierV1Meta: ModifierStrategyMeta = {
  key: "modifier-role-preservation-v1",
  family: "modifier-role-preservation",
  version: "v1",
  label: "Role Preservation Modifier v1",
  description:
    "Penalizes low functional similarity and can exclude candidates that no longer perform the source card's job.",
  strategyType: "replacement-modifier",
  inputContractVersion: "replacement-scoring-input-v1",
  outputContractVersion: "replacement-scoring-output-v1",
  createdAt: "2026-10-12T00:00:00.000Z",
  updatedAt: "2026-10-12T00:00:00.000Z",
};

export const rolePreservationModifierV1DefaultConfig = Object.freeze(
  rolePreservationModifierV1ConfigSchema.parse({}),
);

export const rolePreservationModifierV1Strategy: ReplacementModifierStrategy<
  RolePreservationModifierV1Config,
  z.input<typeof rolePreservationModifierV1ConfigSchema>
> = {
  meta: rolePreservationModifierV1Meta,
  configSchema: rolePreservationModifierV1ConfigSchema,
  defaultConfig: rolePreservationModifierV1DefaultConfig,
  apply(input, current, config) {
    const validated = rolePreservationModifierV1ConfigSchema.parse(config);
    const similarity = input.pair.dimensions.functional_similarity;
    const adjustment =
      similarity < validated.preferredMinimumSimilarity
        ? -Math.round(
            clamp(
              (validated.preferredMinimumSimilarity - similarity) *
                validated.penaltyPerPointBelowMinimum,
              0,
              validated.maximumPenalty,
            ),
          )
        : similarity >= validated.bonusThreshold
          ? Math.round(validated.maximumBonus)
          : 0;
    const excluded =
      current.eligible &&
      validated.hardExcludeBelowMinimum &&
      similarity < validated.hardMinimumSimilarity;
    const explanation = `Functional similarity is ${similarity}/100 against a preferred minimum of ${validated.preferredMinimumSimilarity} (${adjustment >= 0 ? "+" : ""}${adjustment}).${excluded ? ` Candidate is below the hard minimum of ${validated.hardMinimumSimilarity}.` : ""}`;
    const adjusted = applyScoreModifier(current, {
      componentKey: "modifier-role-preservation",
      dimensionKey: "role_preservation_modifier",
      diagnosticKey: "rolePreservationModifier",
      adjustment,
      rawValue: similarity,
      explanation,
      diagnostics: {
        similarity,
        adjustment,
        excluded,
        preferredMinimumSimilarity: validated.preferredMinimumSimilarity,
        hardMinimumSimilarity: validated.hardMinimumSimilarity,
      },
    });
    return {
      ...adjusted,
      eligible: adjusted.eligible && !excluded,
      exclusionCodes: excluded
        ? Array.from(
            new Set([...adjusted.exclusionCodes, "ROLE_PRESERVATION_FAILED"]),
          )
        : adjusted.exclusionCodes,
    };
  },
};
