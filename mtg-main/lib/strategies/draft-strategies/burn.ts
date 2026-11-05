/**
 * burn-v1 — Burn pick strategy.
 *
 * Drafts direct-damage spells and hasty cheap creatures that can race to zero.
 * Scores instants/sorceries that deal damage highest; avoids expensive cards.
 * Burns high-CMC cards.
 */

import type { AIStrategy, DraftCardEntry } from '../engine';
import { makePRNG } from '../engine';

export const STRATEGY_NAME = 'burn-v1' as const;

export function scoreForBurn(card: DraftCardEntry): number {
  const typeText = card.type.toLowerCase();
  const oracle = (card.oracleText ?? '').toLowerCase();
  const isSpell = typeText.includes('instant') || typeText.includes('sorcery');
  const isCreature = typeText.includes('creature');

  // Damage spells are the heart of burn.
  const dealsDamage = /deals? \d+ damage|damage to (any target|target player|each opponent)/i.test(oracle);
  const burnBonus = isSpell && dealsDamage ? 8 : dealsDamage ? 4 : 0;

  // Hasty small creatures supplement burn.
  const creatureBonus =
    isCreature && card.cmc <= 2 && /haste|first strike/i.test(oracle) ? 4 :
    isCreature && card.cmc <= 1 ? 3 : 0;

  // Rarity is almost irrelevant for burn — speed matters more.
  const cmcScore = Math.max(0, 5 - card.cmc);

  const r = { mythic: 0.5, rare: 0.4, uncommon: 0.3, common: 0.2 }[card.rarity.toLowerCase()] ?? 0.2;

  return burnBonus + creatureBonus + cmcScore + r;
}

export const burnV1Strategy: AIStrategy = ({
  packCards, allPackCardDetails, requiredSelections, requiredBurns, seed, round, turnInPack, seatPosition,
}) => {
  const available = packCards.filter(c => c.status === 'IN_PACK').map(c => c.id);
  const detailById = new Map<string, DraftCardEntry>(allPackCardDetails.map(d => [d.cubeCardId, d]));

  const rng = makePRNG(`burn:${seed}:${seatPosition}:${round}:${turnInPack}`);
  const scored = available
    .map(id => ({ id, score: (detailById.get(id) ? scoreForBurn(detailById.get(id)!) : 1) + rng() * 0.01 }))
    .sort((a, b) => b.score - a.score);

  const pickedCardIds = scored.slice(0, requiredSelections).map(x => x.id);
  const remaining = scored.slice(requiredSelections);
  const burnedCardIds = requiredBurns > 0
    ? [...remaining].sort((a, b) => (detailById.get(b.id)?.cmc ?? 0) - (detailById.get(a.id)?.cmc ?? 0))
        .slice(0, requiredBurns).map(x => x.id)
    : [];

  return { pickedCardIds, burnedCardIds };
};
