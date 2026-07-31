/**
 * tempo-v1 — Tempo pick strategy.
 *
 * Drafts efficient 2–3 CMC threats paired with cheap interaction (counters,
 * bounce, tap effects) to stay ahead on the board while disrupting the opponent.
 * Burns high-CMC cards with no interaction text.
 */

import type { AIStrategy, DraftCardEntry } from '../engine';
import { makePRNG } from '../engine';

export const STRATEGY_NAME = 'tempo-v1' as const;

export function scoreForTempo(card: DraftCardEntry): number {
  const oracle = (card.oracleText ?? '').toLowerCase();
  const isCreature = card.type.toLowerCase().includes('creature');

  // 2–3 CMC is the tempo sweet spot.
  const cmcBonus =
    (card.cmc === 2 || card.cmc === 3) ? 5 :
    (card.cmc === 1 || card.cmc === 4) ? 2 : 0;

  // Creatures in the sweet spot are the threat base.
  const creatureBonus = isCreature && (card.cmc === 2 || card.cmc === 3) ? 3 : 0;

  // Interaction keywords keep the AI ahead.
  const interactionBonus = /counter|bounce|return.*to.*hand|tap|flash/i.test(oracle) ? 3 : 0;

  // Flying gives evasion at low cost.
  const evasionBonus = /flying/i.test(oracle) ? 1 : 0;

  const r = { mythic: 1.5, rare: 1.2, uncommon: 0.8, common: 0.4 }[card.rarity.toLowerCase()] ?? 0.4;

  return cmcBonus + creatureBonus + interactionBonus + evasionBonus + r;
}

export const tempoV1Strategy: AIStrategy = ({
  packCards, allPackCardDetails, requiredSelections, requiredBurns, seed, round, turnInPack, seatPosition,
}) => {
  const available = packCards.filter(c => c.status === 'IN_PACK').map(c => c.id);
  const detailById = new Map<string, DraftCardEntry>(allPackCardDetails.map(d => [d.cubeCardId, d]));

  const rng = makePRNG(`tempo:${seed}:${seatPosition}:${round}:${turnInPack}`);
  const scored = available
    .map(id => ({ id, score: (detailById.get(id) ? scoreForTempo(detailById.get(id)!) : 1) + rng() * 0.01 }))
    .sort((a, b) => b.score - a.score);

  const pickedCardIds = scored.slice(0, requiredSelections).map(x => x.id);
  const remaining = scored.slice(requiredSelections);
  // Burn expensive cards — tempo stays low to the ground.
  const burnedCardIds = requiredBurns > 0
    ? [...remaining].sort((a, b) => (detailById.get(b.id)?.cmc ?? 0) - (detailById.get(a.id)?.cmc ?? 0))
        .slice(0, requiredBurns).map(x => x.id)
    : [];

  return { pickedCardIds, burnedCardIds };
};
