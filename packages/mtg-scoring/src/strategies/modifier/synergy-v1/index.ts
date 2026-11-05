import { z } from "zod";
import type { AbilitySynergyContextCard } from "@repo/mtg-types";
import type {
  KeywordSynergyDefinition,
  ModifierStrategyMeta,
  ReplacementModifierStrategy,
  ReplacementScoringOutputV1,
} from "../../types";
import {
  keywordAbilitySynergyV1ConfigSchema,
  keywordAbilitySynergyV1Strategy,
} from "../../keyword/ability-synergy-v1/index";
import {
  findAbilityTextBenefits,
  type AbilityTextBenefitMatch,
} from "../../replacement/ability-synergy-v2/ability-text-benefit";

export const abilitySynergyModifierV1ConfigSchema = z.object({
  cacheRevision: z.literal("rules-text-guard-v1").default("rules-text-guard-v1"),
  synergy: keywordAbilitySynergyV1ConfigSchema.default(
    keywordAbilitySynergyV1Strategy.defaultConfig
  ),
  contextCardBonus: z.number().min(0).max(25).default(2),
  contextCardPenalty: z.number().min(0).max(25).default(2),
  abilityTextBonus: z.number().min(0).max(40).default(16),
  abilityTextPenalty: z.number().min(0).max(40).default(16),
  minimumTextConfidence: z.number().min(0).max(1).default(0.7),
  minimumBaseScoreForPositiveSynergy: z.number().min(0).max(100).default(49),
  maximumAdjustment: z.number().min(0).max(50).default(20),
});

export type AbilitySynergyModifierV1Config = z.output<
  typeof abilitySynergyModifierV1ConfigSchema
>;

export const abilitySynergyModifierV1Meta: ModifierStrategyMeta = {
  key: "modifier-synergy-v1",
  family: "modifier-synergy",
  version: "v1",
  label: "Synergy Modifier v1",
  description:
    "Buffs or penalizes any replacement strategy using stored keyword synergies plus deck-card rules text, such as Fluctuator supporting Cycling.",
  strategyType: "replacement-modifier",
  inputContractVersion: "replacement-scoring-input-v1",
  outputContractVersion: "replacement-scoring-output-v1",
  runtimeContextKeys: ["keyword_synergies", "ability_synergy_context_cards"],
  createdAt: "2026-10-08T00:00:00.000Z",
  updatedAt: "2026-10-08T00:00:00.000Z",
};

export const abilitySynergyModifierV1DefaultConfig: Readonly<AbilitySynergyModifierV1Config> =
  Object.freeze(abilitySynergyModifierV1ConfigSchema.parse({}));

function normalizeAbility(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function clamp(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

type DeckCardAffinity = {
  oracleId: string;
  name: string;
  quantity: number;
  rawScore: number;
  adjustedScore: number;
  matches: string[];
};

function copyReliability(quantity: number): number {
  const copies = Math.max(1, Math.min(99, Math.floor(quantity || 1)));
  return 1 + Math.min(2, Math.log2(copies)) * 0.25;
}

/**
 * Measure how well one card's abilities are supported by the submitted deck.
 * Distinct support cards stack with diminishing returns. Extra copies improve
 * reliability modestly, but never count as independent synergy engines.
 */
function deckAffinity(
  abilities: readonly string[],
  contextCards: readonly AbilitySynergyContextCard[],
  synergies: readonly KeywordSynergyDefinition[],
  excludedOracleIds: ReadonlySet<string>
): { score: number; supportCards: DeckCardAffinity[]; matches: string[] } {
  const normalizedAbilities = new Set(
    abilities.map(normalizeAbility).filter(Boolean)
  );
  const supportCards: DeckCardAffinity[] = [];

  for (const card of contextCards) {
    if (excludedOracleIds.has(card.oracle_id)) continue;
    const cardAbilities = new Set(
      card.keywords.map(normalizeAbility).filter(Boolean)
    );
    let rawScore = 0;
    const cardMatches: string[] = [];
    const matchedSynergies = new Set<string>();
    for (const synergy of synergies) {
      const one = normalizeAbility(synergy.ability_one);
      const two = normalizeAbility(synergy.ability_two);
      const matched =
        (normalizedAbilities.has(one) && cardAbilities.has(two)) ||
        (normalizedAbilities.has(two) && cardAbilities.has(one));
      const synergyKey = synergy.id || [one, two].sort().join("::");
      if (!matched || matchedSynergies.has(synergyKey)) continue;
      matchedSynergies.add(synergyKey);
      rawScore += synergy.weight;
      cardMatches.push(`${synergy.ability_one} + ${synergy.ability_two}`);
    }
    if (rawScore > 0) {
      const quantity = Math.max(1, Math.floor(card.quantity ?? 1));
      supportCards.push({
        oracleId: card.oracle_id,
        name: card.name,
        quantity,
        rawScore,
        adjustedScore: rawScore * copyReliability(quantity),
        matches: cardMatches,
      });
    }
  }

  supportCards.sort(
    (left, right) =>
      right.adjustedScore - left.adjustedScore || left.name.localeCompare(right.name)
  );
  const score = supportCards.reduce(
    (total, card, index) => total + card.adjustedScore / Math.sqrt(index + 1),
    0
  );
  const matches = supportCards.flatMap((card) =>
    card.matches.map(
      (match) =>
        `${match} with ${card.name}${card.quantity > 1 ? ` (x${card.quantity})` : ""}`
    )
  );

  return { score, supportCards, matches };
}

type TextSupportCard = {
  oracleId: string;
  name: string;
  quantity: number;
  rawScore: number;
  adjustedScore: number;
  matches: AbilityTextBenefitMatch[];
};

function abilityTextAffinity(
  abilities: readonly string[],
  contextCards: readonly AbilitySynergyContextCard[],
  excludedOracleIds: ReadonlySet<string>,
  minimumConfidence: number
): { score: number; supportCards: TextSupportCard[]; matches: AbilityTextBenefitMatch[] } {
  const matches = findAbilityTextBenefits(
    abilities,
    contextCards,
    excludedOracleIds
  ).filter((match) => match.confidence >= minimumConfidence);
  const contextById = new Map(contextCards.map((card) => [card.oracle_id, card]));
  const matchesByCard = new Map<string, AbilityTextBenefitMatch[]>();
  for (const match of matches) {
    const existing = matchesByCard.get(match.contextCardOracleId) ?? [];
    existing.push(match);
    matchesByCard.set(match.contextCardOracleId, existing);
  }

  const supportCards = [...matchesByCard.entries()].map(([oracleId, cardMatches]) => {
    const contextCard = contextById.get(oracleId);
    const quantity = Math.max(1, Math.floor(contextCard?.quantity ?? 1));
    const rawScore = cardMatches.reduce(
      (total, match) => total + match.confidence,
      0
    );
    return {
      oracleId,
      name: contextCard?.name ?? cardMatches[0]?.contextCardName ?? "Context card",
      quantity,
      rawScore,
      adjustedScore: rawScore * copyReliability(quantity),
      matches: cardMatches,
    };
  });
  supportCards.sort(
    (left, right) =>
      right.adjustedScore - left.adjustedScore || left.name.localeCompare(right.name)
  );
  const score = supportCards.reduce(
    (total, card, index) => total + card.adjustedScore / Math.sqrt(index + 1),
    0
  );

  return { score, supportCards, matches };
}

export const abilitySynergyModifierV1Strategy: ReplacementModifierStrategy<
  AbilitySynergyModifierV1Config,
  z.input<typeof abilitySynergyModifierV1ConfigSchema>
> = {
  meta: abilitySynergyModifierV1Meta,
  configSchema: abilitySynergyModifierV1ConfigSchema,
  defaultConfig: abilitySynergyModifierV1DefaultConfig,
  apply(input, current, config): ReplacementScoringOutputV1 {
    const validated = abilitySynergyModifierV1ConfigSchema.parse(config);
    const synergies = (input.runtimeContext?.keyword_synergies ??
      []) as readonly KeywordSynergyDefinition[];
    const contextCards = (input.runtimeContext?.ability_synergy_context_cards ??
      []) as readonly AbilitySynergyContextCard[];
    const keywordResult = keywordAbilitySynergyV1Strategy.score(
      {
        sourceAbilities: input.source.keywords,
        candidateAbilities: input.candidate.keywords,
        synergies,
      },
      validated.synergy
    );
    const excluded = new Set([input.source.oracleId, input.candidate.oracleId]);
    const sourceContext = deckAffinity(
      input.source.keywords,
      contextCards,
      synergies,
      excluded
    );
    const candidateContext = deckAffinity(
      input.candidate.keywords,
      contextCards,
      synergies,
      excluded
    );
    const sourceTextContext = abilityTextAffinity(
      input.source.keywords,
      contextCards,
      excluded,
      validated.minimumTextConfidence
    );
    const candidateTextContext = abilityTextAffinity(
      input.candidate.keywords,
      contextCards,
      excluded,
      validated.minimumTextConfidence
    );
    const contextDifference = candidateContext.score - sourceContext.score;
    const rawContextAdjustment =
      contextDifference >= 0
        ? contextDifference * validated.contextCardBonus
        : contextDifference * validated.contextCardPenalty;
    const contextAdjustment = Math.round(
      Math.max(
        -validated.maximumAdjustment,
        Math.min(validated.maximumAdjustment, rawContextAdjustment)
      )
    );
    const textDifference = candidateTextContext.score - sourceTextContext.score;
    const rawTextAdjustment =
      textDifference >= 0
        ? textDifference * validated.abilityTextBonus
        : textDifference * validated.abilityTextPenalty;
    const abilityTextAdjustment = Math.round(
      Math.max(
        -validated.maximumAdjustment,
        Math.min(validated.maximumAdjustment, rawTextAdjustment)
      )
    );
    const rawTotalAdjustment = Math.round(
      Math.max(
        -validated.maximumAdjustment,
        Math.min(
          validated.maximumAdjustment,
          keywordResult.delta + contextAdjustment + abilityTextAdjustment
        )
      )
    );
    const positiveSynergySuppressed =
      rawTotalAdjustment > 0 &&
      current.scores.replacement < validated.minimumBaseScoreForPositiveSynergy;
    const totalAdjustment = positiveSynergySuppressed ? 0 : rawTotalAdjustment;
    const gateExplanation = positiveSynergySuppressed
      ? ` Positive synergy was suppressed because the base replacement score ${current.scores.replacement} is below ${validated.minimumBaseScoreForPositiveSynergy}.`
      : "";
    const explanation = `Keyword and deck synergy adjustment ${totalAdjustment >= 0 ? "+" : ""}${totalAdjustment}; ${candidateContext.supportCards.length} keyword-support card${candidateContext.supportCards.length === 1 ? "" : "s"} and ${candidateTextContext.supportCards.length} rules-text support card${candidateTextContext.supportCards.length === 1 ? "" : "s"} support the candidate versus ${sourceContext.supportCards.length} and ${sourceTextContext.supportCards.length} for the source.${gateExplanation}`;

    return {
      ...current,
      scores: {
        ...current.scores,
        replacement: clamp(current.scores.replacement + totalAdjustment),
      },
      reason: {
        ...current.reason,
        dimensions: {
          ...current.reason.dimensions,
          ability_synergy_modifier: explanation,
        },
      },
      components: [
        ...current.components,
        {
          key: "modifier-ability-synergy",
          version: "1.0",
          rawValue: keywordResult.score,
          contribution: totalAdjustment,
          explanation,
        },
      ],
      diagnostics: {
        ...current.diagnostics,
        abilitySynergyModifier: {
          catalogSize: synergies.length,
          keywordDelta: keywordResult.delta,
          keywordMatches: keywordResult.matches,
          contextAdjustment,
          abilityTextAdjustment,
          abilityTextRawAdjustment: rawTextAdjustment,
          rawTotalAdjustment,
          totalAdjustment,
          minimumBaseScoreForPositiveSynergy:
            validated.minimumBaseScoreForPositiveSynergy,
          baseReplacementScore: current.scores.replacement,
          positiveSynergySuppressed,
          deckCardCount: contextCards.length,
          sourceSupportingCardCount: sourceContext.supportCards.length,
          candidateSupportingCardCount: candidateContext.supportCards.length,
          sourceDeckAffinity: sourceContext.score,
          candidateDeckAffinity: candidateContext.score,
          sourceSupportCards: sourceContext.supportCards,
          candidateSupportCards: candidateContext.supportCards,
          sourceContextMatches: sourceContext.matches,
          candidateContextMatches: candidateContext.matches,
          sourceTextDeckAffinity: sourceTextContext.score,
          candidateTextDeckAffinity: candidateTextContext.score,
          sourceTextSupportCards: sourceTextContext.supportCards,
          candidateTextSupportCards: candidateTextContext.supportCards,
          sourceTextMatches: sourceTextContext.matches,
          candidateTextMatches: candidateTextContext.matches,
        },
      },
    };
  },
};
