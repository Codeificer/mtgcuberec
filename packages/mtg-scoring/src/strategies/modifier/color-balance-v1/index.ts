import { z } from "zod";
import type {
  ModifierStrategyMeta,
  ReplacementModifierStrategy,
} from "../../types";
import {
  applyScoreModifier,
  clamp,
  gatePositiveAdjustment,
} from "../context-utils";

const DEFAULT_TARGET_SHARES: Record<string, number> = {
  W: 0.2,
  U: 0.2,
  B: 0.2,
  R: 0.2,
  G: 0.2,
};

export const colorBalanceModifierV1ConfigSchema = z.object({
  targetShares: z
    .record(z.number().nonnegative())
    .default(DEFAULT_TARGET_SHARES),
  includeColorless: z.boolean().default(false),
  pointsPerBalanceImprovement: z.number().min(0).max(20).default(4),
  minimumBaseScoreForBonus: z.number().min(0).max(100).default(50),
  maximumAdjustment: z.number().min(0).max(30).default(12),
});

export type ColorBalanceModifierV1Config = z.output<
  typeof colorBalanceModifierV1ConfigSchema
>;

export const colorBalanceModifierV1Meta: ModifierStrategyMeta = {
  key: "modifier-color-balance-v1",
  family: "modifier-color-balance",
  version: "v1",
  label: "Color Balance Modifier v1",
  description:
    "Softly rewards swaps that move the deck or cube toward configured color shares.",
  strategyType: "replacement-modifier",
  inputContractVersion: "replacement-scoring-input-v1",
  outputContractVersion: "replacement-scoring-output-v1",
  runtimeContextKeys: ["color_distribution", "context_cards"],
  createdAt: "2026-10-12T00:00:00.000Z",
  updatedAt: "2026-10-12T00:00:00.000Z",
};

export const colorBalanceModifierV1DefaultConfig = Object.freeze(
  colorBalanceModifierV1ConfigSchema.parse({}),
);

function colorShares(colors: readonly string[]): Record<string, number> {
  const normalized = [...new Set(colors.map((color) => color.toUpperCase()))];
  const identities = normalized.length > 0 ? normalized : ["C"];
  const share = 1 / identities.length;
  return Object.fromEntries(identities.map((color) => [color, share]));
}

function distributionError(
  counts: Record<string, number>,
  targets: Record<string, number>,
  total: number,
): number {
  const targetTotal =
    Object.values(targets).reduce((sum, value) => sum + value, 0) || 1;
  return Object.entries(targets).reduce(
    (error, [color, share]) =>
      error + Math.abs((counts[color] ?? 0) - total * (share / targetTotal)),
    0,
  );
}

export const colorBalanceModifierV1Strategy: ReplacementModifierStrategy<
  ColorBalanceModifierV1Config,
  z.input<typeof colorBalanceModifierV1ConfigSchema>
> = {
  meta: colorBalanceModifierV1Meta,
  configSchema: colorBalanceModifierV1ConfigSchema,
  defaultConfig: colorBalanceModifierV1DefaultConfig,
  apply(input, current, config) {
    const validated = colorBalanceModifierV1ConfigSchema.parse(config);
    const targets = Object.fromEntries(
      Object.entries(validated.targetShares)
        .map(([color, share]) => [color.toUpperCase(), share])
        .filter(([color]) => validated.includeColorless || color !== "C"),
    ) as Record<string, number>;
    const counts = Object.fromEntries(
      Object.entries(input.runtimeContext?.color_distribution ?? {}).map(
        ([color, count]) => [color.toUpperCase(), Number(count)],
      ),
    ) as Record<string, number>;
    const total = Object.values(counts).reduce((sum, value) => sum + value, 0);
    const beforeError =
      total > 0 ? distributionError(counts, targets, total) : 0;
    const afterCounts = { ...counts };
    const sourcePresent = Boolean(
      input.runtimeContext?.context_cards?.some(
        (card) => card.oracle_id === input.source.oracleId,
      ),
    );
    if (sourcePresent) {
      for (const [color, share] of Object.entries(
        colorShares(input.source.colorIdentity),
      )) {
        afterCounts[color] = Math.max(0, (afterCounts[color] ?? 0) - share);
      }
    }
    for (const [color, share] of Object.entries(
      colorShares(input.candidate.colorIdentity),
    )) {
      afterCounts[color] = (afterCounts[color] ?? 0) + share;
    }
    const afterError =
      total > 0 ? distributionError(afterCounts, targets, total) : 0;
    const improvement = beforeError - afterError;
    const rawAdjustment = Math.round(
      clamp(
        improvement * validated.pointsPerBalanceImprovement,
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
      total === 0
        ? "No color distribution was supplied; the color-balance modifier made no adjustment."
        : `Color-balance error changes from ${beforeError.toFixed(2)} to ${afterError.toFixed(2)} when replacing ${input.source.colorIdentity.join("") || "C"} with ${input.candidate.colorIdentity.join("") || "C"} (${gated.adjustment >= 0 ? "+" : ""}${gated.adjustment}).${gated.suppressed ? " The positive adjustment was suppressed by the base-score guardrail." : ""}`;

    return applyScoreModifier(current, {
      componentKey: "modifier-color-balance",
      dimensionKey: "color_balance_modifier",
      diagnosticKey: "colorBalanceModifier",
      adjustment: gated.adjustment,
      rawValue: Number(improvement.toFixed(3)),
      explanation,
      diagnostics: {
        beforeError,
        afterError,
        improvement,
        rawAdjustment,
        positiveAdjustmentSuppressed: gated.suppressed,
        targetShares: targets,
      },
    });
  },
};
