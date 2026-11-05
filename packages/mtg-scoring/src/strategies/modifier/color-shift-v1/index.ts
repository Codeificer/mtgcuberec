import { z } from "zod";
import type {
  ModifierStrategyMeta,
  ReplacementModifierStrategy,
  ReplacementScoringOutputV1,
} from "../../types";

const mtgColorSchema = z.enum(["W", "U", "B", "R", "G", "C"]);

export const colorShiftModifierV1ConfigSchema = z.object({
  targetColors: z.array(mtgColorSchema).max(6).default([]),
  matchPolicy: z
    .enum(["ANY_SELECTED", "WITHIN_SELECTED", "EXACT"])
    .default("WITHIN_SELECTED"),
  requireMatch: z.boolean().default(true),
  matchBonus: z.number().min(0).max(50).default(24),
  mismatchPenalty: z.number().min(0).max(50).default(24),
});

export type ColorShiftModifierV1Config = z.output<
  typeof colorShiftModifierV1ConfigSchema
>;

export const colorShiftModifierV1Meta: ModifierStrategyMeta = {
  key: "modifier-color-shift-v1",
  family: "modifier-color-shift",
  version: "v1",
  label: "Color Shift Modifier v1",
  description:
    "Buffs candidates in selected destination colors and can make off-color candidates ineligible, without changing the underlying replacement strategy.",
  strategyType: "replacement-modifier",
  inputContractVersion: "replacement-scoring-input-v1",
  outputContractVersion: "replacement-scoring-output-v1",
  createdAt: "2026-10-08T00:00:00.000Z",
  updatedAt: "2026-10-08T00:00:00.000Z",
};

export const colorShiftModifierV1DefaultConfig: Readonly<ColorShiftModifierV1Config> =
  Object.freeze(colorShiftModifierV1ConfigSchema.parse({}));

function clamp(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function normalizedColors(colors: readonly string[]): Set<string> {
  return colors.length === 0 ? new Set(["C"]) : new Set(colors);
}

export const colorShiftModifierV1Strategy: ReplacementModifierStrategy<
  ColorShiftModifierV1Config,
  z.input<typeof colorShiftModifierV1ConfigSchema>
> = {
  meta: colorShiftModifierV1Meta,
  configSchema: colorShiftModifierV1ConfigSchema,
  defaultConfig: colorShiftModifierV1DefaultConfig,
  apply(input, current, config): ReplacementScoringOutputV1 {
    const validated = colorShiftModifierV1ConfigSchema.parse(config);
    const target = new Set<string>(validated.targetColors);
    const candidate = normalizedColors(input.candidate.colorIdentity);
    const overlap = [...candidate].filter((color) => target.has(color));
    const offTarget = [...candidate].filter((color) => !target.has(color));
    const missing = [...target].filter((color) => !candidate.has(color));
    const exact = offTarget.length === 0 && missing.length === 0;
    const matches =
      target.size === 0 ||
      (validated.matchPolicy === "EXACT"
        ? exact
        : validated.matchPolicy === "WITHIN_SELECTED"
          ? overlap.length > 0 && offTarget.length === 0
          : overlap.length > 0);
    const fitScore =
      target.size === 0
        ? 50
        : exact
          ? 100
          : clamp(
              (overlap.length / Math.max(1, target.size)) * 60 +
                (overlap.length / Math.max(1, candidate.size)) * 40 -
                offTarget.length * 20
            );
    const adjustment =
      target.size === 0
        ? 0
        : Math.round(
            matches
              ? validated.matchBonus * (fitScore / 100)
              : -validated.mismatchPenalty
          );
    const excluded =
      current.eligible &&
      target.size > 0 &&
      validated.requireMatch &&
      !matches;
    const targetLabel = validated.targetColors.join("") || "none";
    const explanation =
      target.size === 0
        ? "No destination colors selected; the color-shift modifier made no adjustment."
        : `${input.candidate.name} ${matches ? "matches" : "does not match"} destination ${targetLabel} (${adjustment >= 0 ? "+" : ""}${adjustment}).`;

    return {
      ...current,
      eligible: current.eligible && !excluded,
      exclusionCodes: excluded
        ? Array.from(new Set([...current.exclusionCodes, "TARGET_COLOR_MISMATCH"]))
        : [...current.exclusionCodes],
      scores: {
        ...current.scores,
        replacement: clamp(current.scores.replacement + adjustment),
        crossColor: fitScore,
      },
      reason: {
        ...current.reason,
        dimensions: { ...current.reason.dimensions, color_shift_modifier: explanation },
        tradeoffs: !matches && target.size > 0
          ? [...current.reason.tradeoffs, explanation]
          : [...current.reason.tradeoffs],
      },
      components: [
        ...current.components,
        {
          key: "modifier-color-shift",
          version: "1.0",
          rawValue: fitScore,
          contribution: adjustment,
          explanation,
        },
      ],
      diagnostics: {
        ...current.diagnostics,
        colorShiftModifier: {
          targetColors: validated.targetColors,
          matchPolicy: validated.matchPolicy,
          matches,
          exact,
          overlap,
          offTarget,
          missing,
          fitScore,
          adjustment,
        },
      },
    };
  },
};
