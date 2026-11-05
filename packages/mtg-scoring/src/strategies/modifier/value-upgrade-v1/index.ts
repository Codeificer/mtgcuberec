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

export const valueUpgradeModifierV1ConfigSchema = z.object({
  maximumPremiumUsd: z.number().positive().max(1000).default(10),
  minimumBaseScoreForBonus: z.number().min(0).max(100).default(55),
  qualityScale: z.number().positive().max(100).default(35),
  maximumAdjustment: z.number().min(0).max(30).default(15),
  overBudgetPenalty: z.number().min(0).max(30).default(8),
  priceOverridesUsd: z.record(z.number().nonnegative()).default({}),
});

export type ValueUpgradeModifierV1Config = z.output<
  typeof valueUpgradeModifierV1ConfigSchema
>;

export const valueUpgradeModifierV1Meta: ModifierStrategyMeta = {
  key: "modifier-value-upgrade-v1",
  family: "modifier-value-upgrade",
  version: "v1",
  label: "Value Upgrade Modifier v1",
  description:
    "Rewards strong replacements that improve the deck without exceeding a configured price premium.",
  strategyType: "replacement-modifier",
  inputContractVersion: "replacement-scoring-input-v1",
  outputContractVersion: "replacement-scoring-output-v1",
  createdAt: "2026-10-13T00:00:00.000Z",
  updatedAt: "2026-10-13T00:00:00.000Z",
};

export const valueUpgradeModifierV1DefaultConfig = Object.freeze(
  valueUpgradeModifierV1ConfigSchema.parse({}),
);

function configuredValue(
  values: Readonly<Record<string, number>>,
  name: string,
) {
  const normalized = name.trim().toLocaleLowerCase();
  return Object.entries(values).find(
    ([entryName]) => entryName.trim().toLocaleLowerCase() === normalized,
  )?.[1];
}

export const valueUpgradeModifierV1Strategy: ReplacementModifierStrategy<
  ValueUpgradeModifierV1Config,
  z.input<typeof valueUpgradeModifierV1ConfigSchema>
> = {
  meta: valueUpgradeModifierV1Meta,
  configSchema: valueUpgradeModifierV1ConfigSchema,
  defaultConfig: valueUpgradeModifierV1DefaultConfig,
  apply(input, current, config) {
    const validated = valueUpgradeModifierV1ConfigSchema.parse(config);
    const sourcePrice =
      configuredValue(validated.priceOverridesUsd, input.source.name) ??
      input.source.priceUsd;
    const candidatePrice =
      configuredValue(validated.priceOverridesUsd, input.candidate.name) ??
      input.candidate.priceUsd;
    const premium =
      sourcePrice === null || candidatePrice === null
        ? null
        : candidatePrice - sourcePrice;
    const qualityHeadroom = Math.max(
      0,
      current.scores.replacement - validated.minimumBaseScoreForBonus,
    );
    const qualityReward =
      (qualityHeadroom / validated.qualityScale) * validated.maximumAdjustment;
    const premiumRatio =
      premium === null
        ? 0.5
        : clamp(premium / validated.maximumPremiumUsd, 0, 2);
    const rawAdjustment =
      premium !== null && premium > validated.maximumPremiumUsd
        ? -Math.round(
            clamp(
              ((premium - validated.maximumPremiumUsd) /
                validated.maximumPremiumUsd) *
                validated.overBudgetPenalty,
              1,
              validated.overBudgetPenalty,
            ),
          )
        : Math.round(
            clamp(
              qualityReward * (1 - premiumRatio * 0.65),
              0,
              validated.maximumAdjustment,
            ),
          );
    const gated = gatePositiveAdjustment(
      rawAdjustment,
      current.scores.replacement,
      validated.minimumBaseScoreForBonus,
    );
    const explanation =
      premium === null
        ? `Price data is incomplete; ${input.candidate.name} receives only a conservative quality-based value adjustment (${gated.adjustment >= 0 ? "+" : ""}${gated.adjustment}).`
        : premium <= validated.maximumPremiumUsd
          ? `${input.candidate.name} stays within the $${validated.maximumPremiumUsd.toFixed(2)} value-upgrade ceiling at a ${premium >= 0 ? "$" : "-$"}${Math.abs(premium).toFixed(2)} premium while preserving a base quality score of ${current.scores.replacement} (${gated.adjustment >= 0 ? "+" : ""}${gated.adjustment}).`
          : `${input.candidate.name} exceeds the $${validated.maximumPremiumUsd.toFixed(2)} value-upgrade ceiling by $${(premium - validated.maximumPremiumUsd).toFixed(2)} (${gated.adjustment}).`;

    return applyScoreModifier(current, {
      componentKey: "modifier-value-upgrade",
      dimensionKey: "value_upgrade_modifier",
      diagnosticKey: "valueUpgradeModifier",
      adjustment: gated.adjustment,
      rawValue: premium === null ? null : Number(premium.toFixed(2)),
      explanation,
      diagnostics: {
        sourcePrice,
        candidatePrice,
        premium,
        maximumPremiumUsd: validated.maximumPremiumUsd,
        baseQualityScore: current.scores.replacement,
        qualityReward,
        rawAdjustment,
        positiveAdjustmentSuppressed: gated.suppressed,
      },
      budgetScore:
        premium === null
          ? 50
          : clampScore(100 - Math.max(0, premiumRatio) * 50),
      priceImpact: explanation,
    });
  },
};
