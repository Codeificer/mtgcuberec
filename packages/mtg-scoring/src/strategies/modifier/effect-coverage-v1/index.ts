import { z } from "zod";
import type {
  ModifierStrategyMeta,
  ReplacementModifierStrategy,
} from "../../types";
import {
  applyScoreModifier,
  clamp,
  gatePositiveAdjustment,
  inferEffectFamilies,
  normalizeLabel,
  normalizedNumberRecord,
} from "../context-utils";

const DEFAULT_TARGET_MINIMUMS: Record<string, number> = {
  removal: 3,
  "card draw": 3,
  ramp: 3,
  "mana fixing": 2,
  "board wipe": 2,
  "graveyard recursion": 1,
};

export const effectCoverageModifierV1ConfigSchema = z.object({
  targetMinimums: z
    .record(z.number().nonnegative())
    .default(DEFAULT_TARGET_MINIMUMS),
  pointsPerMissingEffectImproved: z.number().min(0).max(20).default(5),
  minimumBaseScoreForBonus: z.number().min(0).max(100).default(50),
  maximumAdjustment: z.number().min(0).max(30).default(15),
});

export type EffectCoverageModifierV1Config = z.output<
  typeof effectCoverageModifierV1ConfigSchema
>;

export const effectCoverageModifierV1Meta: ModifierStrategyMeta = {
  key: "modifier-effect-coverage-v1",
  family: "modifier-effect-coverage",
  version: "v1",
  label: "Effect Coverage Modifier v1",
  description:
    "Rewards candidates that fill configured effect-family shortages and penalizes swaps that create new coverage gaps.",
  strategyType: "replacement-modifier",
  inputContractVersion: "replacement-scoring-input-v1",
  outputContractVersion: "replacement-scoring-output-v1",
  runtimeContextKeys: ["effect_family_distribution", "context_cards"],
  createdAt: "2026-10-12T00:00:00.000Z",
  updatedAt: "2026-10-12T00:00:00.000Z",
};

export const effectCoverageModifierV1DefaultConfig = Object.freeze(
  effectCoverageModifierV1ConfigSchema.parse({}),
);

function missingCoverage(
  counts: Record<string, number>,
  targets: Record<string, number>,
): number {
  return Object.entries(targets).reduce(
    (total, [family, target]) =>
      total + Math.max(0, target - (counts[family] ?? 0)),
    0,
  );
}

export const effectCoverageModifierV1Strategy: ReplacementModifierStrategy<
  EffectCoverageModifierV1Config,
  z.input<typeof effectCoverageModifierV1ConfigSchema>
> = {
  meta: effectCoverageModifierV1Meta,
  configSchema: effectCoverageModifierV1ConfigSchema,
  defaultConfig: effectCoverageModifierV1DefaultConfig,
  apply(input, current, config) {
    const validated = effectCoverageModifierV1ConfigSchema.parse(config);
    const counts = normalizedNumberRecord(
      input.runtimeContext?.effect_family_distribution,
    );
    const targets = normalizedNumberRecord(validated.targetMinimums);
    const sourceFamilies = inferEffectFamilies(input.source).map(
      normalizeLabel,
    );
    const candidateFamilies = inferEffectFamilies(input.candidate).map(
      normalizeLabel,
    );
    const beforeMissing = missingCoverage(counts, targets);
    const afterCounts = { ...counts };
    const sourcePresent = Boolean(
      input.runtimeContext?.context_cards?.some(
        (card) => card.oracle_id === input.source.oracleId,
      ),
    );
    if (sourcePresent) {
      for (const family of sourceFamilies)
        afterCounts[family] = Math.max(0, (afterCounts[family] ?? 0) - 1);
    }
    for (const family of candidateFamilies)
      afterCounts[family] = (afterCounts[family] ?? 0) + 1;
    const afterMissing = missingCoverage(afterCounts, targets);
    const improvement = beforeMissing - afterMissing;
    const rawAdjustment = Math.round(
      clamp(
        improvement * validated.pointsPerMissingEffectImproved,
        -validated.maximumAdjustment,
        validated.maximumAdjustment,
      ),
    );
    const gated = gatePositiveAdjustment(
      rawAdjustment,
      current.scores.replacement,
      validated.minimumBaseScoreForBonus,
    );
    const explanation =
      Object.keys(counts).length === 0
        ? "No deck effect-family distribution was supplied; the effect-coverage modifier made no adjustment."
        : `Effect coverage gaps change from ${beforeMissing.toFixed(1)} to ${afterMissing.toFixed(1)}; source roles [${sourceFamilies.join(", ") || "none"}], candidate roles [${candidateFamilies.join(", ") || "none"}] (${gated.adjustment >= 0 ? "+" : ""}${gated.adjustment}).${gated.suppressed ? " The positive adjustment was suppressed by the base-score guardrail." : ""}`;

    return applyScoreModifier(current, {
      componentKey: "modifier-effect-coverage",
      dimensionKey: "effect_coverage_modifier",
      diagnosticKey: "effectCoverageModifier",
      adjustment: gated.adjustment,
      rawValue: improvement,
      explanation,
      diagnostics: {
        sourceFamilies,
        candidateFamilies,
        beforeMissing,
        afterMissing,
        improvement,
        rawAdjustment,
        positiveAdjustmentSuppressed: gated.suppressed,
        targetMinimums: targets,
      },
    });
  },
};
