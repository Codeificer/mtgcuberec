/**
 * midrange-v1 — Midrange pick strategy.
 *
 * Targets efficient 3–5 CMC threats paired with removal.
 * Values creatures with good stats and spells that answer threats or draw cards.
 * Burns very cheap (1-drop) and very expensive (7+) cards.
 */

import type { AIStrategy, DraftCardEntry } from '../engine';
import { makePRNG } from '../engine';

export const STRATEGY_NAME = 'midrange-v1' as const;

export function scoreForMidrange(card: DraftCardEntry): number {
  const oracle = (card.oracleText ?? '').toLowerCase();
  const isCreature = card.type.toLowerCase().includes('creature');

  // 3–4 CMC is the sweet spot.
  const cmcBonus =
    (card.cmc === 3 || card.cmc === 4) ? 5 :
    card.cmc === 5 ? 3 :
    card.cmc === 2 ? 2 : 0;

  // Efficient midrange creatures.
  const creatureBonus = isCreature && card.cmc >= 3 && card.cmc <= 5 ? 3 : 0;

  // Removal keeps the board clear.
  const removalBonus = /destroy|exile|damage.*creature|fight/i.test(oracle) ? 3 : 0;

  // Card advantage in the mid-game.
  const cardAdvBonus = /draw a card|draw two|investigate|create a clue/i.test(oracle) ? 2 : 0;

  const r = { mythic: 2, rare: 1.5, uncommon: 1, common: 0.5 }[card.rarity.toLowerCase()] ?? 0.5;

  return cmcBonus + creatureBonus + removalBonus + cardAdvBonus + r;
}

export const midrangeV1Strategy: AIStrategy = ({
  packCards, allPackCardDetails, requiredSelections, requiredBurns, seed, round, turnInPack, seatPosition,
}) => {
  const available = packCards.filter(c => c.status === 'IN_PACK').map(c => c.id);
  const detailById = new Map<string, DraftCardEntry>(allPackCardDetails.map(d => [d.cubeCardId, d]));

  const rng = makePRNG(`midrange:${seed}:${seatPosition}:${round}:${turnInPack}`);
  const scored = available
    .map(id => ({ id, score: (detailById.get(id) ? scoreForMidrange(detailById.get(id)!) : 1) + rng() * 0.01 }))
    .sort((a, b) => b.score - a.score);

  const pickedCardIds = scored.slice(0, requiredSelections).map(x => x.id);
  const remaining = scored.slice(requiredSelections);
  const burnedCardIds = requiredBurns > 0 ? remaining.slice(-requiredBurns).map(x => x.id) : [];

  return { pickedCardIds, burnedCardIds };
};
