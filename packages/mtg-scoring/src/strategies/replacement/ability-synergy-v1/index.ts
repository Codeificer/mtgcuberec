import { z } from "zod";
import type { AbilitySynergyContextCard } from "@repo/mtg-types";
import type {
  KeywordSynergyDefinition,
  ReplacementScoringInputV1,
  ReplacementScoringOutputV1,
  ReplacementScoringStrategy,
  ScoringStrategyMeta,
} from "../../types";
import {
  keywordAbilitySynergyV1ConfigSchema,
  keywordAbilitySynergyV1Strategy,
} from "../../keyword/ability-synergy-v1/index";
import { replacementVectorV1Strategy } from "../vector-v1/index";

export const replacementAbilitySynergyV1ConfigSchema = z.object({
  synergy: keywordAbilitySynergyV1ConfigSchema.default(
    keywordAbilitySynergyV1Strategy.defaultConfig
  ),
  contextCardBonus: z.number().min(0).max(25).default(2),
  contextCardPenalty: z.number().min(0).max(25).default(2),
  maximumContextAdjustment: z.number().min(0).max(50).default(20),
});

export type ReplacementAbilitySynergyV1Config = z.output<
  typeof replacementAbilitySynergyV1ConfigSchema
>;

export const replacementAbilitySynergyV1Meta: ScoringStrategyMeta = {
  key: "replacement-ability-synergy-v1",
  family: "replacement-ability-synergy",
  version: "v1",
  label: "Ability Synergy Replacement v1",
  description:
    "Replacement scoring biased toward candidates that preserve or add database-defined keyword ability synergies, including synergies with a selected context card set.",
  strategyType: "replacement-scoring",
  inputContractVersion: "replacement-scoring-input-v1",
  outputContractVersion: "replacement-scoring-output-v1",
  runtimeContextKeys: ["keyword_synergies", "ability_synergy_context_cards"],
  createdAt: "2026-10-07T00:00:00.000Z",
  updatedAt: "2026-10-08T00:00:00.000Z",
  deprecated: false,
};

export const replacementAbilitySynergyV1DefaultConfig: Readonly<ReplacementAbilitySynergyV1Config> =
  Object.freeze(replacementAbilitySynergyV1ConfigSchema.parse({}));

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function normalizeAbility(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

type ContextSynergyMatch = {
  synergyId: string;
  ability: string;
  contextAbility: string;
  contextCardOracleId: string;
  contextCardName: string;
  description: string;
  weight: number;
};

function findContextSynergyMatches(
  abilities: readonly string[],
  contextCards: readonly AbilitySynergyContextCard[],
  synergies: readonly KeywordSynergyDefinition[],
  excludedOracleIds: ReadonlySet<string>
): ContextSynergyMatch[] {
  const abilitySet = new Set(abilities.map(normalizeAbility).filter(Boolean));
  const matches: ContextSynergyMatch[] = [];

  for (const contextCard of contextCards) {
    if (excludedOracleIds.has(contextCard.oracle_id)) continue;
    const contextAbilities = new Set(
      contextCard.keywords.map(normalizeAbility).filter(Boolean)
    );

    for (const synergy of synergies) {
      const first = normalizeAbility(synergy.ability_one);
      const second = normalizeAbility(synergy.ability_two);
      let ability: string | null = null;
      let contextAbility: string | null = null;

      if (abilitySet.has(first) && contextAbilities.has(second)) {
        ability = synergy.ability_one;
        contextAbility = synergy.ability_two;
      } else if (abilitySet.has(second) && contextAbilities.has(first)) {
        ability = synergy.ability_two;
        contextAbility = synergy.ability_one;
      }

      if (ability && contextAbility) {
        matches.push({
          synergyId: synergy.id,
          ability,
          contextAbility,
          contextCardOracleId: contextCard.oracle_id,
          contextCardName: contextCard.name,
          description: synergy.description,
          weight: synergy.weight,
        });
      }
    }
  }

  return matches;
}

export const replacementAbilitySynergyV1Strategy: ReplacementScoringStrategy<
  ReplacementAbilitySynergyV1Config,
  z.input<typeof replacementAbilitySynergyV1ConfigSchema>
> = {
  meta: replacementAbilitySynergyV1Meta,
  configSchema: replacementAbilitySynergyV1ConfigSchema,
  defaultConfig: replacementAbilitySynergyV1DefaultConfig,
  score(input: Readonly<ReplacementScoringInputV1>, config): ReplacementScoringOutputV1 {
    const validatedConfig = replacementAbilitySynergyV1ConfigSchema.parse(config);
    const vectorResult = replacementVectorV1Strategy.score(
      input,
      replacementVectorV1Strategy.defaultConfig
    );
    const synergies = (input.runtimeContext?.keyword_synergies ??
      []) as readonly KeywordSynergyDefinition[];
    const contextCards = (input.runtimeContext?.ability_synergy_context_cards ??
      []) as readonly AbilitySynergyContextCard[];
    const synergyResult = keywordAbilitySynergyV1Strategy.score(
      {
        sourceAbilities: input.source.keywords,
        candidateAbilities: input.candidate.keywords,
        synergies,
      },
      validatedConfig.synergy
    );
    const excludedContextCards = new Set([
      input.source.oracleId,
      input.candidate.oracleId,
    ]);
    const sourceContextMatches = findContextSynergyMatches(
      input.source.keywords,
      contextCards,
      synergies,
      excludedContextCards
    );
    const candidateContextMatches = findContextSynergyMatches(
      input.candidate.keywords,
      contextCards,
      synergies,
      excludedContextCards
    );
    const sourceContextAffinity = sourceContextMatches.reduce(
      (sum, match) => sum + match.weight,
      0
    );
    const candidateContextAffinity = candidateContextMatches.reduce(
      (sum, match) => sum + match.weight,
      0
    );
    const contextAffinityDelta = candidateContextAffinity - sourceContextAffinity;
    const rawContextDelta =
      contextAffinityDelta >= 0
        ? contextAffinityDelta * validatedConfig.contextCardBonus
        : contextAffinityDelta * validatedConfig.contextCardPenalty;
    const contextDelta = Math.round(
      Math.max(
        -validatedConfig.maximumContextAdjustment,
        Math.min(validatedConfig.maximumContextAdjustment, rawContextDelta)
      )
    );
    const replacementScore = clampScore(
      vectorResult.scores.replacement + synergyResult.delta + contextDelta
    );
    const matchedExplanations = synergyResult.matches.map(
      (match) =>
        `${match.relation.toLowerCase()}: ${match.ability_one} + ${match.ability_two} (${match.contribution >= 0 ? "+" : ""}${match.contribution.toFixed(1)}) — ${match.description}`
    );
    const summary = matchedExplanations.length
      ? matchedExplanations.join(" ")
      : "No source-anchored ability synergy changed for this candidate.";
    const contextSummary = contextCards.length
      ? `${candidateContextMatches.length} candidate-to-context matches versus ${sourceContextMatches.length} source-to-context matches across ${contextCards.length} selected cards (${contextDelta >= 0 ? "+" : ""}${contextDelta}).`
      : "No context cards selected; no context-card synergy bias applied.";

    return {
      ...vectorResult,
      scores: {
        ...vectorResult.scores,
        replacement: replacementScore,
      },
      reason: {
        ...vectorResult.reason,
        primary: `Ability-synergy-aware replacement score for ${input.source.name} to ${input.candidate.name}.`,
        dimensions: {
          ...vectorResult.reason.dimensions,
          ability_synergy: summary,
          ability_synergy_context: contextSummary,
        },
        tradeoffs: [
          ...vectorResult.reason.tradeoffs,
          ...synergyResult.matches
            .filter((match) => match.relation === "LOST")
            .map(
              (match) =>
                `Loses ${match.ability_one} + ${match.ability_two} synergy: ${match.description}`
            ),
        ],
      },
      components: [
        ...vectorResult.components,
        {
          key: "ability_synergy",
          version: "1.0",
          rawValue: synergyResult.score,
          contribution: synergyResult.delta,
          explanation: summary,
        },
        {
          key: "ability_synergy_context",
          version: "1.0",
          rawValue: candidateContextAffinity,
          contribution: contextDelta,
          explanation: contextSummary,
        },
      ],
      diagnostics: {
        ...vectorResult.diagnostics,
        keywordSynergyStrategyKey: keywordAbilitySynergyV1Strategy.meta.key,
        keywordSynergyCatalogSize: synergies.length,
        keywordSynergyDelta: synergyResult.delta,
        keywordSynergyMatches: synergyResult.matches,
        abilitySynergyContextCardCount: contextCards.length,
        abilitySynergyContextDelta: contextDelta,
        abilitySynergySourceContextAffinity: sourceContextAffinity,
        abilitySynergyCandidateContextAffinity: candidateContextAffinity,
        abilitySynergySourceContextMatches: sourceContextMatches,
        abilitySynergyCandidateContextMatches: candidateContextMatches,
      },
    };
  },
};
