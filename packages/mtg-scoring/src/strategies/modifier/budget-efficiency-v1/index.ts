import { z } from "zod";
import type {
  ModifierStrategyMeta,
  ReplacementModifierStrategy,
} from "../../types";
import {
  applyScoreModifier,
  clamp,
  clampScore,
  gatePositiveAdjustment,
} from "../context-utils";

export const budgetEfficiencyModifierV1ConfigSchema = z.object({
  savingsScaleUsd: z.number().positive().max(1000).default(10),
  minimumBaseScoreForBonus: z.number().min(0).max(100).default(50),
  maximumAdjustment: z.number().min(0).max(30).default(15),
  missingPricePolicy: z.enum(["NEUTRAL", "PENALIZE"]).default("NEUTRAL"),
  missingPricePenalty: z.number().min(0).max(20).default(3),
  priceOverridesUsd: z.record(z.number().nonnegative()).default({}),
});

export type BudgetEfficiencyModifierV1Config = z.output<
  typeof budgetEfficiencyModifierV1ConfigSchema
>;

export const budgetEfficiencyModifierV1Meta: ModifierStrategyMeta = {
  key: "modifier-budget-efficiency-v1",
  family: "modifier-budget-efficiency",
  version: "v1",
  label: "Budget Efficiency Modifier v1",
  description:
    "Rewards cheaper candidates and penalizes price increases without allowing price alone to rescue a poor replacement.",
  strategyType: "replacement-modifier",
  inputContractVersion: "replacement-scoring-input-v1",
  outputContractVersion: "replacement-scoring-output-v1",
  createdAt: "2026-10-12T00:00:00.000Z",
  updatedAt: "2026-10-12T00:00:00.000Z",
};

export const budgetEfficiencyModifierV1DefaultConfig = Object.freeze(
  budgetEfficiencyModifierV1ConfigSchema.parse({}),
);

export const budgetEfficiencyModifierV1Strategy: ReplacementModifierStrategy<
  BudgetEfficiencyModifierV1Config,
  z.input<typeof budgetEfficiencyModifierV1ConfigSchema>
> = {
  meta: budgetEfficiencyModifierV1Meta,
  configSchema: budgetEfficiencyModifierV1ConfigSchema,
  defaultConfig: budgetEfficiencyModifierV1DefaultConfig,
  apply(input, current, config) {
    const validated = budgetEfficiencyModifierV1ConfigSchema.parse(config);
    const overridePrice = (name: string) => {
      const normalized = name.trim().toLocaleLowerCase();
      const entry = Object.entries(validated.priceOverridesUsd).find(
        ([cardName]) => cardName.trim().toLocaleLowerCase() === normalized,
      );
      return entry?.[1] ?? null;
    };
    const sourceOverride = overridePrice(input.source.name);
    const candidateOverride = overridePrice(input.candidate.name);
    const sourcePrice = sourceOverride ?? input.source.priceUsd;
    const candidatePrice = candidateOverride ?? input.candidate.priceUsd;
    const missing = sourcePrice === null || candidatePrice === null;
    const savings = missing ? 0 : sourcePrice - candidatePrice;
    const rawAdjustment = missing
      ? validated.missingPricePolicy === "PENALIZE"
        ? -validated.missingPricePenalty
        : 0
      : Math.round(
          clamp(
            (savings / validated.savingsScaleUsd) * validated.maximumAdjustment,
            -validated.maximumAdjustment,
            validated.maximumAdjustment,
          ),
        );
    const gated = gatePositiveAdjustment(
      rawAdjustment,
      current.scores.replacement,
      validated.minimumBaseScoreForBonus,
    );
    const budgetScore = missing
      ? 50
      : clampScore(50 + (savings / validated.savingsScaleUsd) * 50);
    const explanation = missing
      ? `Price data is unavailable for ${sourcePrice === null ? input.source.name : input.candidate.name}; budget treatment is ${validated.missingPricePolicy.toLowerCase()} (${gated.adjustment >= 0 ? "+" : ""}${gated.adjustment}).`
      : `${input.candidate.name} is $${Math.abs(savings).toFixed(2)} ${savings >= 0 ? "cheaper" : "more expensive"} than ${input.source.name} (${gated.adjustment >= 0 ? "+" : ""}${gated.adjustment}).${gated.suppressed ? " Savings were not rewarded because the base replacement score is below the configured guardrail." : ""}`;

    return applyScoreModifier(current, {
      componentKey: "modifier-budget-efficiency",
      dimensionKey: "budget_efficiency_modifier",
      diagnosticKey: "budgetEfficiencyModifier",
      adjustment: gated.adjustment,
      rawValue: missing ? null : Number(savings.toFixed(2)),
      explanation,
      diagnostics: {
        sourcePrice,
        candidatePrice,
        savings,
        rawAdjustment,
        positiveAdjustmentSuppressed: gated.suppressed,
        priceSource:
          sourceOverride !== null || candidateOverride !== null
            ? "configured_test_price"
            : "price_snapshot",
      },
      budgetScore,
      priceImpact: explanation,
    });
  },
};
