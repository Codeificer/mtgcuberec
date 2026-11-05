/**
 * aristocrats-v1 — Aristocrats pick strategy.
 *
 * Drafts sacrifice outlets, death triggers, token producers, and recursive
 * creatures. The engine revolves around small creatures dying repeatedly
 * to drain the opponent's life total.
 * Burns large expensive creatures that don't interact with the sacrifice engine.
 */

import type { AIStrategy, DraftCardEntry } from '../engine';
import { makePRNG } from '../engine';

export const STRATEGY_NAME = 'aristocrats-v1' as const;

export function scoreForAristocrats(card: DraftCardEntry): number {
  const oracle = (card.oracleText ?? '').toLowerCase();
  const isCreature = card.type.toLowerCase().includes('creature');

  // Sacrifice outlets with a payoff.
  const sacOutletBonus =
    /sacrifice (a |another |a creature|target creature)|whenever .* dies|whenever .* is put into a graveyard/i.test(oracle) ? 7 : 0;

  // Death trigger payoffs.
  const deathTriggerBonus = /whenever a creature (you control )?dies/i.test(oracle) ? 6 : 0;

  // Token producers fill the sacrifice engine.
  const tokenBonus = /create.*token|put.*token/i.test(oracle) ? 4 : 0;

  // Recursive creatures return after being sacrificed.
  const recursionBonus =
    /return .* to (your hand|the battlefield) from (the|your) graveyard/i.test(oracle) && isCreature ? 4 : 0;

  // Life-drain is the payoff.
  const drainBonus = /lifelink|you gain.*life|opponent.*loses.*life/i.test(oracle) ? 2 : 0;

  // Cheap creatures feed the engine.
  const cmcBonus = isCreature && card.cmc <= 2 ? 2 : 0;

  const r = { mythic: 1.5, rare: 1.2, uncommon: 0.8, common: 0.4 }[card.rarity.toLowerCase()] ?? 0.4;

  return sacOutletBonus + deathTriggerBonus + tokenBonus + recursionBonus + drainBonus + cmcBonus + r;
}

export const aristocratsV1Strategy: AIStrategy = ({
  packCards, allPackCardDetails, requiredSelections, requiredBurns, seed, round, turnInPack, seatPosition,
}) => {
  const available = packCards.filter(c => c.status === 'IN_PACK').map(c => c.id);
  const detailById = new Map<string, DraftCardEntry>(allPackCardDetails.map(d => [d.cubeCardId, d]));

  const rng = makePRNG(`aristocrats:${seed}:${seatPosition}:${round}:${turnInPack}`);
  const scored = available
    .map(id => ({ id, score: (detailById.get(id) ? scoreForAristocrats(detailById.get(id)!) : 1) + rng() * 0.01 }))
    .sort((a, b) => b.score - a.score);

  const pickedCardIds = scored.slice(0, requiredSelections).map(x => x.id);
  const remaining = scored.slice(requiredSelections);
  // Burn expensive non-synergistic creatures.
  const burnedCardIds = requiredBurns > 0
    ? [...remaining]
        .sort((a, b) => {
          const ca = detailById.get(a.id);
          const cb = detailById.get(b.id);
          // Prefer to burn high CMC cards with no relevant oracle text.
          const burnA = (ca?.cmc ?? 0) >= 5 ? 5 : 0;
          const burnB = (cb?.cmc ?? 0) >= 5 ? 5 : 0;
          return burnB - burnA;
        })
        .slice(0, requiredBurns).map(x => x.id)
    : [];

  return { pickedCardIds, burnedCardIds };
};
