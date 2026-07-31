/**
 * ramp-v1 — Ramp pick strategy.
 *
 * Drafts land-search spells, mana accelerants, and massive late-game threats.
 * Picks cheap ramp pieces early, then pivots to large finishers.
 * Burns cheap aggressive creatures and burn spells — ramp doesn't race.
 */

import type { AIStrategy, DraftCardEntry } from '../engine';
import { makePRNG } from '../engine';

export const STRATEGY_NAME = 'ramp-v1' as const;

export function scoreForRamp(card: DraftCardEntry): number {
  const oracle = (card.oracleText ?? '').toLowerCase();
  const isCreature = card.type.toLowerCase().includes('creature');

  // Land-search and mana-adding spells are the engine.
  const rampBonus =
    card.cmc <= 3 && /search your library for.*land|put.*land.*onto the battlefield|add.*mana|you may play an additional land/i.test(oracle) ? 8 : 0;

  // Big finishers (CMC 6+) are the payoff.
  const fattyBonus = card.cmc >= 7 ? 6 : card.cmc >= 6 ? 4 : card.cmc >= 5 ? 2 : 0;

  // Defensive bodies buy time.
  const defBonus = isCreature && card.cmc <= 3 && /reach|defender|vigilance/i.test(oracle) ? 2 : 0;

  // Mid-range value that also ramps or draws.
  const valueBonus =
    card.cmc >= 4 && card.cmc <= 5 && /draw|search your library|create.*token/i.test(oracle) ? 3 : 0;

  const r = { mythic: 1.5, rare: 1.2, uncommon: 0.8, common: 0.3 }[card.rarity.toLowerCase()] ?? 0.3;

  return rampBonus + fattyBonus + defBonus + valueBonus + r;
}

export const rampV1Strategy: AIStrategy = ({
  packCards, allPackCardDetails, requiredSelections, requiredBurns, seed, round, turnInPack, seatPosition,
}) => {
  const available = packCards.filter(c => c.status === 'IN_PACK').map(c => c.id);
  const detailById = new Map<string, DraftCardEntry>(allPackCardDetails.map(d => [d.cubeCardId, d]));

  const rng = makePRNG(`ramp:${seed}:${seatPosition}:${round}:${turnInPack}`);
  const scored = available
    .map(id => ({ id, score: (detailById.get(id) ? scoreForRamp(detailById.get(id)!) : 1) + rng() * 0.01 }))
    .sort((a, b) => b.score - a.score);

  const pickedCardIds = scored.slice(0, requiredSelections).map(x => x.id);
  const remaining = scored.slice(requiredSelections);
  // Burn cheap aggressive cards — ramp doesn't want to race.
  const burnedCardIds = requiredBurns > 0
    ? [...remaining]
        .sort((a, b) => {
          const ca = detailById.get(a.id);
          const cb = detailById.get(b.id);
          const burnA = (ca?.cmc ?? 0) <= 2 && ca?.type.toLowerCase().includes('creature') ? 10 : 0;
          const burnB = (cb?.cmc ?? 0) <= 2 && cb?.type.toLowerCase().includes('creature') ? 10 : 0;
          return burnB - burnA;
        })
        .slice(0, requiredBurns).map(x => x.id)
    : [];

  return { pickedCardIds, burnedCardIds };
};
