import { z } from "zod";
import type {
  ModifierStrategyMeta,
  ReplacementModifierStrategy,
} from "../../types";
import {
  applyScoreModifier,
  clamp,
  clampScore,
  extractCreatureTypes,
  gatePositiveAdjustment,
  isChangeling,
  normalizeLabel,
} from "../context-utils";

export const typalDensityModifierV1ConfigSchema = z.object({
  implementationRevision: z.literal(3).default(3),
  targetCreatureTypes: z.array(z.string()).default([]),
  minimumContextCount: z.number().int().min(1).max(100).default(2),
  memberWeight: z.number().min(0).max(20).default(5),
  rulesTextSupportWeight: z.number().min(0).max(20).default(3),
  minimumBaseScoreForBonus: z.number().min(0).max(100).default(50),
  maximumAdjustment: z.number().min(0).max(30).default(15),
  hardExcludeOffType: z.boolean().default(false),
});

export type TypalDensityModifierV1Config = z.output<
  typeof typalDensityModifierV1ConfigSchema
>;

export const typalDensityModifierV1Meta: ModifierStrategyMeta = {
  key: "modifier-typal-density-v1",
  family: "modifier-typal-density",
  version: "v1",
  label: "Typal Density Modifier v1",
  description:
    "Rewards creature-type membership and rules-text support for configured or deck-dense creature types.",
  strategyType: "replacement-modifier",
  inputContractVersion: "replacement-scoring-input-v1",
  outputContractVersion: "replacement-scoring-output-v1",
  runtimeContextKeys: ["creature_types", "context_cards"],
  createdAt: "2026-10-12T00:00:00.000Z",
  updatedAt: "2026-10-12T00:00:00.000Z",
};

export const typalDensityModifierV1DefaultConfig = Object.freeze(
  typalDensityModifierV1ConfigSchema.parse({}),
);

function supportFor(
  card: { typeLine: string; oracleText: string; keywords: readonly string[] },
  targets: ReadonlySet<string>,
  memberWeight: number,
  textWeight: number,
) {
  const types = extractCreatureTypes(card.typeLine);
  const changeling = isChangeling(card);
  const memberMatches = changeling
    ? [...targets]
    : types.filter((type) => targets.has(type));
  const text = card.oracleText.toLowerCase();
  const textMatches = [...targets].filter((type) =>
    new RegExp(
      `\\b${type.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}s?\\b`,
      "i",
    ).test(text),
  );
  const score =
    (memberMatches.length > 0 ? memberWeight : 0) +
    Math.min(2, textMatches.length) * textWeight;
  return { score, types, changeling, memberMatches, textMatches };
}

export const typalDensityModifierV1Strategy: ReplacementModifierStrategy<
  TypalDensityModifierV1Config,
  z.input<typeof typalDensityModifierV1ConfigSchema>
> = {
  meta: typalDensityModifierV1Meta,
  configSchema: typalDensityModifierV1ConfigSchema,
  defaultConfig: typalDensityModifierV1DefaultConfig,
  apply(input, current, config) {
    const validated = typalDensityModifierV1ConfigSchema.parse(config);
    const counts = new Map<string, number>();
    for (const rawType of input.runtimeContext?.creature_types ?? []) {
      const type = normalizeLabel(rawType);
      counts.set(type, (counts.get(type) ?? 0) + 1);
    }
    const configured = validated.targetCreatureTypes
      .map(normalizeLabel)
      .filter(Boolean);
    const targets = new Set(
      configured.length > 0
        ? configured
        : [...counts.entries()]
            .filter(([, count]) => count >= validated.minimumContextCount)
            .map(([type]) => type),
    );
    const source = supportFor(
      input.source,
      targets,
      validated.memberWeight,
      validated.rulesTextSupportWeight,
    );
    const candidate = supportFor(
      input.candidate,
      targets,
      validated.memberWeight,
      validated.rulesTextSupportWeight,
    );
    const rawAdjustment = Math.round(
      clamp(
        candidate.score - source.score,
        -validated.maximumAdjustment,
        validated.maximumAdjustment,
      ),
    );
    const gated = gatePositiveAdjustment(
      rawAdjustment,
      current.scores.replacement,
      validated.minimumBaseScoreForBonus,
    );
    const excludedForType =
      validated.hardExcludeOffType &&
      targets.size > 0 &&
      candidate.memberMatches.length === 0;
    const themeScore =
      targets.size === 0
        ? 50
        : clampScore(
            (candidate.score /
              Math.max(
                1,
                validated.memberWeight + validated.rulesTextSupportWeight,
              )) *
              100,
          );
    const explanation =
      targets.size === 0
        ? "No target or sufficiently dense creature types were available; the typal modifier made no adjustment."
        : `Candidate typal support ${candidate.score} (${candidate.memberMatches.join(", ") || candidate.textMatches.join(", ") || "none"}) versus source ${source.score} (${source.memberMatches.join(", ") || source.textMatches.join(", ") || "none"}) for [${[...targets].join(", ")}] (${gated.adjustment >= 0 ? "+" : ""}${gated.adjustment}).${gated.suppressed ? " The positive adjustment was suppressed by the base-score guardrail." : ""}${excludedForType ? " The candidate was excluded because this configuration requires membership in a target creature type." : ""}`;

    const modified = applyScoreModifier(current, {
      componentKey: "modifier-typal-density",
      dimensionKey: "typal_density_modifier",
      diagnosticKey: "typalDensityModifier",
      adjustment: gated.adjustment,
      rawValue: candidate.score - source.score,
      explanation,
      diagnostics: {
        implementationRevision: validated.implementationRevision,
        targetCreatureTypes: [...targets],
        source,
        candidate,
        rawAdjustment,
        positiveAdjustmentSuppressed: gated.suppressed,
        hardExcludeOffType: validated.hardExcludeOffType,
        excludedForType,
      },
      themeScore,
      themeImpact: explanation,
    });

    if (!excludedForType) return modified;

    return {
      ...modified,
      eligible: false,
      exclusionCodes: [
        ...new Set([...modified.exclusionCodes, "TYPAL_MEMBERSHIP_REQUIRED"]),
      ],
    };
  },
};
