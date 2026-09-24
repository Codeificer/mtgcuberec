/**
 * aggro-v1 — Aggro pick strategy.
 *
 * Drafts low-CMC creatures and pump/burn spells to build a fast aggressive deck.
 * Prioritises creatures at CMC 1–2 and hasty/evasive threats.
 * Burns the highest-CMC cards since aggro doesn't need late-game.
 */

import type { AIStrategy, DraftCardEntry } from '../engine';
import { makePRNG } from '../engine';

export const STRATEGY_NAME = 'aggro-v1' as const;

export function scoreForAggro(card: DraftCardEntry): number {
  const oracle = (card.oracleText ?? '').toLowerCase();
  const isCreature = card.type.toLowerCase().includes('creature');

  // Low CMC is the core signal — aggro curves end at 3.
  const cmcScore = Math.max(0, 6 - card.cmc);

  // Cheap creatures are the backbone.
  const creatureBonus = isCreature && card.cmc <= 2 ? 4 : isCreature ? 2 : 0;

  // Haste, first strike, menace, trample push damage through.
  const keywordBonus = /haste|first strike|menace|trample|can't be blocked/i.test(oracle) ? 2 : 0;

  // Pump spells and burn.
  const spellBonus = /gets \+\d\/\+\d|deals? \d+ damage|target creature or player/i.test(oracle) ? 2 : 0;

  // Rarity breaks ties.
  const r = { mythic: 1.5, rare: 1.2, uncommon: 0.8, common: 0.4 }[card.rarity.toLowerCase()] ?? 0.4;

  return cmcScore + creatureBonus + keywordBonus + spellBonus + r;
}

export const aggroV1Strategy: AIStrategy = ({
  packCards, allPackCardDetails, requiredSelections, requiredBurns, seed, round, turnInPack, seatPosition,
}) => {
  const available = packCards.filter(c => c.status === 'IN_PACK').map(c => c.id);
  const detailById = new Map<string, DraftCardEntry>(allPackCardDetails.map(d => [d.cubeCardId, d]));

  const rng = makePRNG(`aggro:${seed}:${seatPosition}:${round}:${turnInPack}`);
  const scored = available
    .map(id => ({ id, score: (detailById.get(id) ? scoreForAggro(detailById.get(id)!) : 1) + rng() * 0.01 }))
    .sort((a, b) => b.score - a.score);

  const pickedCardIds = scored.slice(0, requiredSelections).map(x => x.id);
  const remaining = scored.slice(requiredSelections);
  // Burn high-CMC cards — aggro has no use for expensive spells.
  const burnedCardIds = requiredBurns > 0
    ? [...remaining].sort((a, b) => {
        const ca = detailById.get(a.id)?.cmc ?? 0;
        const cb = detailById.get(b.id)?.cmc ?? 0;
        return cb - ca;
      }).slice(0, requiredBurns).map(x => x.id)
    : [];

  return { pickedCardIds, burnedCardIds };
};
