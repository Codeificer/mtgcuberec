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

export const blingUpgradeModifierV1ConfigSchema = z.object({
  minimumBaseScoreForBonus: z.number().min(0).max(100).default(55),
  minimumAvailability: z.number().min(0).max(1).default(0.35),
  priceScaleUsd: z.number().positive().max(10000).default(100),
  ageScaleYears: z.number().positive().max(100).default(15),
  referenceYear: z.number().int().min(1993).max(2100).default(2026),
  maximumAdjustment: z.number().min(0).max(30).default(18),
  scarceCardPenalty: z.number().min(0).max(30).default(12),
  priceOverridesUsd: z.record(z.number().nonnegative()).default({}),
  releaseYearOverrides: z
    .record(z.number().int().min(1993).max(2100))
    .default({}),
  availabilityOverrides: z.record(z.number().min(0).max(1)).default({}),
});

export type BlingUpgradeModifierV1Config = z.output<
  typeof blingUpgradeModifierV1ConfigSchema
>;

export const blingUpgradeModifierV1Meta: ModifierStrategyMeta = {
  key: "modifier-bling-upgrade-v1",
  family: "modifier-bling-upgrade",
  version: "v1",
  label: "Bling Upgrade Modifier v1",
  description:
    "Rewards premium, older upgrades for bragging value while enforcing quality and market-availability guardrails.",
  strategyType: "replacement-modifier",
  inputContractVersion: "replacement-scoring-input-v1",
  outputContractVersion: "replacement-scoring-output-v1",
  createdAt: "2026-10-13T00:00:00.000Z",
  updatedAt: "2026-10-13T00:00:00.000Z",
};

export const blingUpgradeModifierV1DefaultConfig = Object.freeze(
  blingUpgradeModifierV1ConfigSchema.parse({}),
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

export const blingUpgradeModifierV1Strategy: ReplacementModifierStrategy<
  BlingUpgradeModifierV1Config,
  z.input<typeof blingUpgradeModifierV1ConfigSchema>
> = {
  meta: blingUpgradeModifierV1Meta,
  configSchema: blingUpgradeModifierV1ConfigSchema,
  defaultConfig: blingUpgradeModifierV1DefaultConfig,
  apply(input, current, config) {
    const validated = blingUpgradeModifierV1ConfigSchema.parse(config);
    const sourcePrice =
      configuredValue(validated.priceOverridesUsd, input.source.name) ??
      input.source.priceUsd;
    const candidatePrice =
      configuredValue(validated.priceOverridesUsd, input.candidate.name) ??
      input.candidate.priceUsd;
    const premium =
      sourcePrice === null || candidatePrice === null
        ? 0
        : Math.max(0, candidatePrice - sourcePrice);
    const releaseYear =
      configuredValue(validated.releaseYearOverrides, input.candidate.name) ??
      (input.candidate.releasedAt
        ? new Date(input.candidate.releasedAt).getUTCFullYear()
        : validated.referenceYear);
    const availability =
      configuredValue(validated.availabilityOverrides, input.candidate.name) ??
      0.75;
    const ageYears = Math.max(0, validated.referenceYear - releaseYear);
    const prestige =
      clamp(premium / validated.priceScaleUsd, 0, 1) * 0.65 +
      clamp(ageYears / validated.ageScaleYears, 0, 1) * 0.35;
    const rawAdjustment =
      availability < validated.minimumAvailability
        ? -Math.max(
            1,
            Math.round(
              ((validated.minimumAvailability - availability) /
                validated.minimumAvailability) *
                validated.scarceCardPenalty,
            ),
          )
        : Math.round(validated.maximumAdjustment * prestige * availability);
    const gated = gatePositiveAdjustment(
      rawAdjustment,
      current.scores.replacement,
      validated.minimumBaseScoreForBonus,
    );
    const explanation =
      availability < validated.minimumAvailability
        ? `${input.candidate.name} has strong scarcity signals but availability ${availability.toFixed(2)} is below the ${validated.minimumAvailability.toFixed(2)} market floor, so it is not a practical bling recommendation (${gated.adjustment}).`
        : `${input.candidate.name} adds $${premium.toFixed(2)} of premium value, ${ageYears} years of age, and ${availability.toFixed(2)} availability while preserving a base quality score of ${current.scores.replacement} (${gated.adjustment >= 0 ? "+" : ""}${gated.adjustment}).`;

    return applyScoreModifier(current, {
      componentKey: "modifier-bling-upgrade",
      dimensionKey: "bling_upgrade_modifier",
      diagnosticKey: "blingUpgradeModifier",
      adjustment: gated.adjustment,
      rawValue: Number(prestige.toFixed(3)),
      explanation,
      diagnostics: {
        sourcePrice,
        candidatePrice,
        premium,
        releaseYear,
        referenceYear: validated.referenceYear,
        ageYears,
        availability,
        minimumAvailability: validated.minimumAvailability,
        prestige,
        rawAdjustment,
        positiveAdjustmentSuppressed: gated.suppressed,
      },
      budgetScore: clampScore(50 + prestige * 50),
      priceImpact: explanation,
    });
  },
};
