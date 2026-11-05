import { z } from "zod";
import type {
  ModifierStrategyMeta,
  ReplacementModifierStrategy,
} from "../../types";
import {
  applyScoreModifier,
  clamp,
  gatePositiveAdjustment,
  manaCurveBucket,
} from "../context-utils";

const DEFAULT_TARGET_DISTRIBUTION: Record<string, number> = {
  "0": 0.02,
  "1": 0.1,
  "2": 0.25,
  "3": 0.25,
  "4": 0.18,
  "5": 0.12,
  "6": 0.08,
};

export const manaCurveFitModifierV1ConfigSchema = z.object({
  targetMode: z.enum(["BALANCED", "EXPLICIT"]).default("BALANCED"),
  targetDistribution: z
    .record(z.number().nonnegative())
    .default(DEFAULT_TARGET_DISTRIBUTION),
  targetCurve: z.record(z.number().nonnegative()).default({}),
  pointsPerErrorImprovement: z.number().min(0).max(20).default(4),
  minimumBaseScoreForBonus: z.number().min(0).max(100).default(50),
  maximumAdjustment: z.number().min(0).max(30).default(12),
});

export type ManaCurveFitModifierV1Config = z.output<
  typeof manaCurveFitModifierV1ConfigSchema
>;

export const manaCurveFitModifierV1Meta: ModifierStrategyMeta = {
  key: "modifier-mana-curve-fit-v1",
  family: "modifier-mana-curve-fit",
  version: "v1",
  label: "Mana Curve Fit Modifier v1",
  description:
    "Rewards replacements that reduce the deck's distance from a balanced or explicitly configured mana curve.",
  strategyType: "replacement-modifier",
  inputContractVersion: "replacement-scoring-input-v1",
  outputContractVersion: "replacement-scoring-output-v1",
  runtimeContextKeys: ["mana_curve", "context_cards"],
  createdAt: "2026-10-12T00:00:00.000Z",
  updatedAt: "2026-10-12T00:00:00.000Z",
};

export const manaCurveFitModifierV1DefaultConfig = Object.freeze(
  manaCurveFitModifierV1ConfigSchema.parse({}),
);

function curveError(
  counts: Record<number, number>,
  targets: Record<number, number>,
): number {
  let error = 0;
  for (let bucket = 0; bucket <= 6; bucket += 1) {
    error += Math.abs((counts[bucket] ?? 0) - (targets[bucket] ?? 0));
  }
  return error;
}

export const manaCurveFitModifierV1Strategy: ReplacementModifierStrategy<
  ManaCurveFitModifierV1Config,
  z.input<typeof manaCurveFitModifierV1ConfigSchema>
> = {
  meta: manaCurveFitModifierV1Meta,
  configSchema: manaCurveFitModifierV1ConfigSchema,
  defaultConfig: manaCurveFitModifierV1DefaultConfig,
  apply(input, current, config) {
    const validated = manaCurveFitModifierV1ConfigSchema.parse(config);
    const curve = input.runtimeContext?.mana_curve ?? {};
    const counts: Record<number, number> = {};
    for (const [key, value] of Object.entries(curve)) {
      const bucket = manaCurveBucket(Number(key));
      counts[bucket] = (counts[bucket] ?? 0) + Number(value || 0);
    }
    const total = Object.values(counts).reduce((sum, value) => sum + value, 0);
    const targets: Record<number, number> = {};
    if (
      validated.targetMode === "EXPLICIT" &&
      Object.keys(validated.targetCurve).length > 0
    ) {
      for (const [key, value] of Object.entries(validated.targetCurve)) {
        targets[manaCurveBucket(Number(key))] = Number(value);
      }
    } else {
      const distributionTotal =
        Object.values(validated.targetDistribution).reduce(
          (sum, value) => sum + value,
          0,
        ) || 1;
      for (let bucket = 0; bucket <= 6; bucket += 1) {
        targets[bucket] =
          total *
          (Number(validated.targetDistribution[String(bucket)] ?? 0) /
            distributionTotal);
      }
    }

    const beforeError = total > 0 ? curveError(counts, targets) : 0;
    const afterCounts = { ...counts };
    const sourceBucket = manaCurveBucket(input.source.manaValue);
    const candidateBucket = manaCurveBucket(input.candidate.manaValue);
    const sourcePresent = Boolean(
      input.runtimeContext?.context_cards?.some(
        (card) => card.oracle_id === input.source.oracleId,
      ),
    );
    if (sourcePresent)
      afterCounts[sourceBucket] = Math.max(
        0,
        (afterCounts[sourceBucket] ?? 0) - 1,
      );
    afterCounts[candidateBucket] = (afterCounts[candidateBucket] ?? 0) + 1;
    const afterError = total > 0 ? curveError(afterCounts, targets) : 0;
    const improvement = beforeError - afterError;
    const rawAdjustment =
      total > 0
        ? Math.round(
            clamp(
              improvement * validated.pointsPerErrorImprovement,
              -validated.maximumAdjustment,
              validated.maximumAdjustment,
            ),
          )
        : 0;
    const gated = gatePositiveAdjustment(
      rawAdjustment,
      current.scores.replacement,
      validated.minimumBaseScoreForBonus,
    );
    const explanation =
      total === 0
        ? "No deck mana curve was supplied; the mana-curve modifier made no adjustment."
        : `Moving from mana value ${input.source.manaValue} to ${input.candidate.manaValue} changes curve error from ${beforeError.toFixed(2)} to ${afterError.toFixed(2)} (${gated.adjustment >= 0 ? "+" : ""}${gated.adjustment}).${gated.suppressed ? " The positive adjustment was suppressed by the base-score guardrail." : ""}`;

    return applyScoreModifier(current, {
      componentKey: "modifier-mana-curve-fit",
      dimensionKey: "mana_curve_fit_modifier",
      diagnosticKey: "manaCurveFitModifier",
      adjustment: gated.adjustment,
      rawValue: Number(improvement.toFixed(3)),
      explanation,
      diagnostics: {
        sourceBucket,
        candidateBucket,
        beforeError,
        afterError,
        improvement,
        rawAdjustment,
        positiveAdjustmentSuppressed: gated.suppressed,
        targetMode: validated.targetMode,
        targets,
      },
    });
  },
};
