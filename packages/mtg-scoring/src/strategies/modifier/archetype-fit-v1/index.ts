import { z } from "zod";
import type {
  ModifierStrategyMeta,
  ReplacementModifierStrategy,
} from "../../types";
import {
  applyScoreModifier,
  canonicalArchetype,
  clamp,
  clampScore,
  gatePositiveAdjustment,
  inferArchetypeSignals,
} from "../context-utils";

export const archetypeFitModifierV1ConfigSchema = z.object({
  implementationRevision: z.literal(2).default(2),
  activeArchetypes: z.array(z.string()).default([]),
  pointsPerNetMatch: z.number().min(0).max(20).default(5),
  minimumBaseScoreForBonus: z.number().min(0).max(100).default(50),
  maximumAdjustment: z.number().min(0).max(30).default(15),
});

export type ArchetypeFitModifierV1Config = z.output<
  typeof archetypeFitModifierV1ConfigSchema
>;

export const archetypeFitModifierV1Meta: ModifierStrategyMeta = {
  key: "modifier-archetype-fit-v1",
  family: "modifier-archetype-fit",
  version: "v1",
  label: "Archetype Fit Modifier v1",
  description:
    "Rewards candidates that support configured or deck-detected archetypes better than the source card.",
  strategyType: "replacement-modifier",
  inputContractVersion: "replacement-scoring-input-v1",
  outputContractVersion: "replacement-scoring-output-v1",
  runtimeContextKeys: ["archetype_signals", "user_tags", "context_cards"],
  createdAt: "2026-10-12T00:00:00.000Z",
  updatedAt: "2026-10-12T00:00:00.000Z",
};

export const archetypeFitModifierV1DefaultConfig = Object.freeze(
  archetypeFitModifierV1ConfigSchema.parse({}),
);

export const archetypeFitModifierV1Strategy: ReplacementModifierStrategy<
  ArchetypeFitModifierV1Config,
  z.input<typeof archetypeFitModifierV1ConfigSchema>
> = {
  meta: archetypeFitModifierV1Meta,
  configSchema: archetypeFitModifierV1ConfigSchema,
  defaultConfig: archetypeFitModifierV1DefaultConfig,
  apply(input, current, config) {
    const validated = archetypeFitModifierV1ConfigSchema.parse(config);
    const configuredArchetypes = validated.activeArchetypes
      .map(canonicalArchetype)
      .filter(Boolean);
    const active = new Set(
      (configuredArchetypes.length > 0
        ? configuredArchetypes
        : [
            ...(input.runtimeContext?.archetype_signals ?? []),
            ...(input.runtimeContext?.user_tags ?? []),
          ]
      )
        .map(canonicalArchetype)
        .filter(Boolean),
    );
    const sourceSignals = inferArchetypeSignals(input.source).map(
      canonicalArchetype,
    );
    const candidateSignals = inferArchetypeSignals(input.candidate).map(
      canonicalArchetype,
    );
    const sourceMatches = sourceSignals.filter((signal) => active.has(signal));
    const candidateMatches = candidateSignals.filter((signal) =>
      active.has(signal),
    );
    const netMatches = candidateMatches.length - sourceMatches.length;
    const rawAdjustment = Math.round(
      clamp(
        netMatches * validated.pointsPerNetMatch,
        -validated.maximumAdjustment,
        validated.maximumAdjustment,
      ),
    );
    const gated = gatePositiveAdjustment(
      rawAdjustment,
      current.scores.replacement,
      validated.minimumBaseScoreForBonus,
    );
    const themeScore =
      active.size === 0
        ? 50
        : clampScore((candidateMatches.length / active.size) * 100);
    const explanation =
      active.size === 0
        ? "No active archetype signals were supplied or detected; the archetype-fit modifier made no adjustment."
        : `Candidate matches [${candidateMatches.join(", ") || "none"}] versus source [${sourceMatches.join(", ") || "none"}] across ${active.size} active archetype signals (${gated.adjustment >= 0 ? "+" : ""}${gated.adjustment}).${gated.suppressed ? " The positive adjustment was suppressed by the base-score guardrail." : ""}`;

    return applyScoreModifier(current, {
      componentKey: "modifier-archetype-fit",
      dimensionKey: "archetype_fit_modifier",
      diagnosticKey: "archetypeFitModifier",
      adjustment: gated.adjustment,
      rawValue: netMatches,
      explanation,
      diagnostics: {
        implementationRevision: validated.implementationRevision,
        activeArchetypes: [...active].sort(),
        sourceSignals,
        candidateSignals,
        sourceMatches,
        candidateMatches,
        netMatches,
        rawAdjustment,
        positiveAdjustmentSuppressed: gated.suppressed,
      },
      themeScore,
      themeImpact: explanation,
    });
  },
};
