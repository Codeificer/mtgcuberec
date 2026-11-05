import { z } from "zod";
import type {
  ReplacementScoringInputV1,
  ReplacementScoringOutputV1,
  ReplacementScoringStrategy,
  ScoringStrategyMeta,
} from "../../types";
import {
  replacementVectorV1ConfigSchema,
  replacementVectorV1Strategy,
} from "../vector-v1/index";

const mtgColorSchema = z.enum(["W", "U", "B", "R", "G", "C"]);

const colorNeutralBaseConfig = replacementVectorV1ConfigSchema.parse({
  weights: {
    power: 1,
    sameColor: 0,
    crossColor: 0,
    budget: 0,
    theme: 0,
  },
  constraints: {
    sameColorHardConstraint: false,
    crossColorPenaltyFactor: 0,
    budgetHardConstraint: false,
    selectedThemes: [],
  },
});

export const replacementColorShiftV1ConfigSchema = z.object({
  targetColors: z.array(mtgColorSchema).max(6).default([]),
  matchPolicy: z
    .enum(["ANY_SELECTED", "WITHIN_SELECTED", "EXACT"])
    .default("WITHIN_SELECTED"),
  requireMatch: z.boolean().default(true),
  matchBonus: z.number().min(0).max(50).default(24),
  mismatchPenalty: z.number().min(0).max(50).default(24),
  base: replacementVectorV1ConfigSchema.default(colorNeutralBaseConfig),
});

export type ReplacementColorShiftV1Config = z.output<
  typeof replacementColorShiftV1ConfigSchema
>;

export const replacementColorShiftV1Meta: ScoringStrategyMeta = {
  key: "replacement-color-shift-v1",
  family: "replacement-color-shift",
  version: "v1",
  label: "Intentional Color Shift v1",
  description:
    "Finds functionally similar replacements in selected destination colors, such as replacing Grizzly Bears with Walking Corpse when shifting Green to Black.",
  strategyType: "replacement-scoring",
  inputContractVersion: "replacement-scoring-input-v1",
  outputContractVersion: "replacement-scoring-output-v1",
  createdAt: "2026-10-08T00:00:00.000Z",
  updatedAt: "2026-10-08T00:00:00.000Z",
  deprecated: false,
};

export const replacementColorShiftV1DefaultConfig: Readonly<ReplacementColorShiftV1Config> =
  Object.freeze(replacementColorShiftV1ConfigSchema.parse({}));

type ColorMatch = {
  matches: boolean;
  exact: boolean;
  overlap: string[];
  offTarget: string[];
  missingTarget: string[];
  fitScore: number;
};

function normalizedCardColors(colors: readonly string[]): Set<string> {
  return colors.length === 0 ? new Set(["C"]) : new Set(colors);
}

function evaluateColorMatch(
  candidateColors: readonly string[],
  targetColors: readonly string[],
  policy: ReplacementColorShiftV1Config["matchPolicy"]
): ColorMatch {
  const candidate = normalizedCardColors(candidateColors);
  const target = new Set(targetColors);

  if (target.size === 0) {
    return {
      matches: true,
      exact: false,
      overlap: [],
      offTarget: [],
      missingTarget: [],
      fitScore: 50,
    };
  }

  const overlap = [...candidate].filter((color) => target.has(color)).sort();
  const offTarget = [...candidate].filter((color) => !target.has(color)).sort();
  const missingTarget = [...target].filter((color) => !candidate.has(color)).sort();
  const exact = offTarget.length === 0 && missingTarget.length === 0;
  const matches =
    policy === "EXACT"
      ? exact
      : policy === "WITHIN_SELECTED"
        ? overlap.length > 0 && offTarget.length === 0
        : overlap.length > 0;
  const overlapCoverage = overlap.length / Math.max(1, target.size);
  const candidatePurity = overlap.length / Math.max(1, candidate.size);
  const fitScore = exact
    ? 100
    : Math.round(
        Math.max(
          0,
          Math.min(100, overlapCoverage * 60 + candidatePurity * 40 - offTarget.length * 20)
        )
      );

  return { matches, exact, overlap, offTarget, missingTarget, fitScore };
}

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export const replacementColorShiftV1Strategy: ReplacementScoringStrategy<
  ReplacementColorShiftV1Config,
  z.input<typeof replacementColorShiftV1ConfigSchema>
> = {
  meta: replacementColorShiftV1Meta,
  configSchema: replacementColorShiftV1ConfigSchema,
  defaultConfig: replacementColorShiftV1DefaultConfig,
  score(
    input: Readonly<ReplacementScoringInputV1>,
    config: Readonly<ReplacementColorShiftV1Config>
  ): ReplacementScoringOutputV1 {
    const validatedConfig = replacementColorShiftV1ConfigSchema.parse(config);
    const baseResult = replacementVectorV1Strategy.score(input, validatedConfig.base);
    const targetColors = [...new Set(validatedConfig.targetColors)].sort();
    const colorMatch = evaluateColorMatch(
      input.candidate.colorIdentity,
      targetColors,
      validatedConfig.matchPolicy
    );
    const hasTarget = targetColors.length > 0;
    const rawAdjustment = !hasTarget
      ? 0
      : colorMatch.matches
        ? validatedConfig.matchBonus * (colorMatch.fitScore / 100)
        : -validatedConfig.mismatchPenalty;
    const colorAdjustment = Math.round(rawAdjustment);
    const eligible =
      baseResult.eligible &&
      (!hasTarget || !validatedConfig.requireMatch || colorMatch.matches);
    const exclusionCodes = [...baseResult.exclusionCodes];
    if (!eligible && baseResult.eligible && hasTarget) {
      exclusionCodes.push("TARGET_COLOR_MISMATCH");
    }

    const targetLabel = targetColors.length > 0 ? targetColors.join("") : "none";
    const candidateLabel =
      input.candidate.colorIdentity.length > 0
        ? [...input.candidate.colorIdentity].sort().join("")
        : "C";
    const explanation = !hasTarget
      ? "No destination colors selected; target-color adjustment is inactive."
      : colorMatch.matches
        ? `${input.candidate.name} (${candidateLabel}) matches the ${targetLabel} destination under ${validatedConfig.matchPolicy.toLowerCase().replace(/_/g, " ")} policy (${colorAdjustment >= 0 ? "+" : ""}${colorAdjustment}).`
        : `${input.candidate.name} (${candidateLabel}) does not match the ${targetLabel} destination under ${validatedConfig.matchPolicy.toLowerCase().replace(/_/g, " ")} policy (${colorAdjustment}).`;

    return {
      ...baseResult,
      eligible,
      exclusionCodes,
      scores: {
        ...baseResult.scores,
        replacement: clampScore(baseResult.scores.replacement + colorAdjustment),
        crossColor: colorMatch.fitScore,
      },
      reason: {
        ...baseResult.reason,
        primary: `Intentional color-shift score for ${input.source.name} to ${input.candidate.name}.`,
        dimensions: {
          ...baseResult.reason.dimensions,
          target_color: explanation,
        },
        tradeoffs: [
          ...baseResult.reason.tradeoffs,
          ...(!colorMatch.matches && hasTarget ? [explanation] : []),
        ],
      },
      components: [
        ...baseResult.components,
        {
          key: "target_color",
          version: "1.0",
          rawValue: colorMatch.fitScore,
          contribution: colorAdjustment,
          explanation,
        },
      ],
      diagnostics: {
        ...baseResult.diagnostics,
        targetColors,
        sourceColorIdentity: input.source.colorIdentity,
        candidateColorIdentity: input.candidate.colorIdentity,
        targetColorPolicy: validatedConfig.matchPolicy,
        targetColorRequired: validatedConfig.requireMatch,
        targetColorMatches: colorMatch.matches,
        targetColorExact: colorMatch.exact,
        targetColorOverlap: colorMatch.overlap,
        targetColorOffTarget: colorMatch.offTarget,
        targetColorMissing: colorMatch.missingTarget,
        targetColorFitScore: colorMatch.fitScore,
        targetColorAdjustment: colorAdjustment,
      },
    };
  },
};
