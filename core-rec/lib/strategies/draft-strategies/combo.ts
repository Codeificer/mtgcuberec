/**
 * combo-v1 — Combo pick strategy.
 *
 * Drafts tutors, draw engines, mana accelerants, and payoff pieces.
 * Looks for cards that generate repeated value, untap effects, or storm/cascade.
 * Burns cards with no relevant text (vanilla creatures, plain lands).
 */

import type { AIStrategy, DraftCardEntry } from '../engine';
import { makePRNG } from '../engine';

export const STRATEGY_NAME = 'combo-v1' as const;

export function scoreForCombo(card: DraftCardEntry): number {
  const typeText = card.type.toLowerCase();
  const oracle = (card.oracleText ?? '').toLowerCase();

  // Tutors: find the other pieces of the combo.
  const tutorBonus =
    /search your library for a card|search your library for (a|an) (instant|sorcery|creature|artifact)/i.test(oracle) ? 8 : 0;

  // Draw engines keep the combo flowing.
  const drawBonus =
    /draw (two|three|four|x) cards|draw cards equal|whenever .* draw/i.test(oracle) ? 6 : 0;

  // Untap / infinite mana enablers.
  const loopBonus =
    /add .* mana.*for each|untap (all|target artifact|target land)/i.test(oracle) ? 7 :
    /whenever .* tap.*add/i.test(oracle) ? 4 : 0;

  // Cantrips cycle through the deck cheaply.
  const cantripBonus =
    card.cmc <= 2 && /draw a card/i.test(oracle) &&
    (typeText.includes('instant') || typeText.includes('sorcery')) ? 3 : 0;

  // Mana rocks accelerate the combo setup.
  const manaBonus =
    typeText.includes('artifact') && /: add|: add \{[cwubrgCWUBRG]\}/i.test(oracle) ? 4 : 0;

  // Storm and cascade generate explosive plays.
  const stormBonus = /storm|cascade/i.test(oracle) ? 5 : 0;

  // High rarity = more likely to be an impactful piece.
  const r = { mythic: 3, rare: 2, uncommon: 1, common: 0.5 }[card.rarity.toLowerCase()] ?? 0.5;

  return tutorBonus + drawBonus + loopBonus + cantripBonus + manaBonus + stormBonus + r;
}

export const comboV1Strategy: AIStrategy = ({
  packCards, allPackCardDetails, requiredSelections, requiredBurns, seed, round, turnInPack, seatPosition,
}) => {
  const available = packCards.filter(c => c.status === 'IN_PACK').map(c => c.id);
  const detailById = new Map<string, DraftCardEntry>(allPackCardDetails.map(d => [d.cubeCardId, d]));

  const rng = makePRNG(`combo:${seed}:${seatPosition}:${round}:${turnInPack}`);
  const scored = available
    .map(id => ({ id, score: (detailById.get(id) ? scoreForCombo(detailById.get(id)!) : 1) + rng() * 0.01 }))
    .sort((a, b) => b.score - a.score);

  const pickedCardIds = scored.slice(0, requiredSelections).map(x => x.id);
  const remaining = scored.slice(requiredSelections);
  // Burn creatures with no relevant text — combo doesn't need bodies.
  const burnedCardIds = requiredBurns > 0 ? remaining.slice(-requiredBurns).map(x => x.id) : [];

  return { pickedCardIds, burnedCardIds };
};
