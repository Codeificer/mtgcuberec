/**
 * stompy-v1 — Stompy pick strategy.
 *
 * Drafts outrageously cheap and oversized creatures plus pump spells.
 * Curve tops at 3 — anything above 4 CMC is burned immediately.
 * Trample and other evasion keywords are a bonus.
 */

import type { AIStrategy, DraftCardEntry } from '../engine';
import { makePRNG } from '../engine';

export const STRATEGY_NAME = 'stompy-v1' as const;

export function scoreForStompy(card: DraftCardEntry): number {
  const oracle = (card.oracleText ?? '').toLowerCase();
  const isCreature = card.type.toLowerCase().includes('creature');

  // Cheap creatures are the whole plan.
  const creatureBonus = isCreature && card.cmc <= 2 ? 6 : isCreature && card.cmc === 3 ? 4 : 0;

  // CMC is the primary signal — curve tops at 3.
  const cmcScore = Math.max(0, 5 - card.cmc);

  // Pump spells and combat tricks.
  const pumpBonus = /gets \+\d\/\+\d|trample|gets \+\d\/\+0|\+1\/\+1 counter/i.test(oracle) ? 3 : 0;

  // Trample and evasion push damage through blockers.
  const evasionBonus = /trample|can't be blocked/i.test(oracle) ? 2 : 0;

  // Rarity barely matters for stompy.
  const r = { mythic: 0.5, rare: 0.4, uncommon: 0.3, common: 0.2 }[card.rarity.toLowerCase()] ?? 0.2;

  return creatureBonus + cmcScore + pumpBonus + evasionBonus + r;
}

export const stompyV1Strategy: AIStrategy = ({
  packCards, allPackCardDetails, requiredSelections, requiredBurns, seed, round, turnInPack, seatPosition,
}) => {
  const available = packCards.filter(c => c.status === 'IN_PACK').map(c => c.id);
  const detailById = new Map<string, DraftCardEntry>(allPackCardDetails.map(d => [d.cubeCardId, d]));

  const rng = makePRNG(`stompy:${seed}:${seatPosition}:${round}:${turnInPack}`);
  const scored = available
    .map(id => ({ id, score: (detailById.get(id) ? scoreForStompy(detailById.get(id)!) : 1) + rng() * 0.01 }))
    .sort((a, b) => b.score - a.score);

  const pickedCardIds = scored.slice(0, requiredSelections).map(x => x.id);
  const remaining = scored.slice(requiredSelections);
  // Burn the most expensive cards first — stompy never needs 5+ drops.
  const burnedCardIds = requiredBurns > 0
    ? [...remaining].sort((a, b) => (detailById.get(b.id)?.cmc ?? 0) - (detailById.get(a.id)?.cmc ?? 0))
        .slice(0, requiredBurns).map(x => x.id)
    : [];

  return { pickedCardIds, burnedCardIds };
};
