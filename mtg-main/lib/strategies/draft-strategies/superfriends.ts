/**
 * superfriends-v1 — Superfriends pick strategy.
 *
 * Always takes a planeswalker over anything else.
 * Backs walkers with proliferate effects, cheap removal, and blockers.
 * Burns cards with no relevance to the planeswalker plan.
 */

import type { AIStrategy, DraftCardEntry } from '../engine';
import { makePRNG } from '../engine';

export const STRATEGY_NAME = 'superfriends-v1' as const;

export function scoreForSuperfriends(card: DraftCardEntry): number {
  const typeText = card.type.toLowerCase();
  const oracle = (card.oracleText ?? '').toLowerCase();

  // Planeswalkers are the whole point — always snap-pick.
  const walkerBonus = typeText.includes('planeswalker') ? 12 : 0;

  // Proliferate adds loyalty counters to every walker.
  const proliferateBonus = /proliferate|add a loyalty counter/i.test(oracle) ? 5 : 0;

  // Cheap removal protects walkers from attackers.
  const removalBonus = card.cmc <= 3 && /destroy|exile|damage.*creature|bounces|return.*to.*hand/i.test(oracle) ? 4 : 0;

  // Cheap blockers and token-makers protect walkers.
  const defBonus =
    typeText.includes('creature') && card.cmc <= 3 && /flying|deathtouch|defender|vigilance/i.test(oracle) ? 3 :
    typeText.includes('creature') && /create.*token/i.test(oracle) ? 3 : 0;

  // Card draw keeps the walker collection growing.
  const drawBonus = /draw a card|draw two/i.test(oracle) ? 2 : 0;

  const r = { mythic: 1.5, rare: 1.2, uncommon: 0.7, common: 0.3 }[card.rarity.toLowerCase()] ?? 0.3;

  return walkerBonus + proliferateBonus + removalBonus + defBonus + drawBonus + r;
}

export const superfriendsV1Strategy: AIStrategy = ({
  packCards, allPackCardDetails, requiredSelections, requiredBurns, seed, round, turnInPack, seatPosition,
}) => {
  const available = packCards.filter(c => c.status === 'IN_PACK').map(c => c.id);
  const detailById = new Map<string, DraftCardEntry>(allPackCardDetails.map(d => [d.cubeCardId, d]));

  const rng = makePRNG(`superfriends:${seed}:${seatPosition}:${round}:${turnInPack}`);
  const scored = available
    .map(id => ({ id, score: (detailById.get(id) ? scoreForSuperfriends(detailById.get(id)!) : 1) + rng() * 0.01 }))
    .sort((a, b) => b.score - a.score);

  const pickedCardIds = scored.slice(0, requiredSelections).map(x => x.id);
  const remaining = scored.slice(requiredSelections);
  const burnedCardIds = requiredBurns > 0 ? remaining.slice(-requiredBurns).map(x => x.id) : [];

  return { pickedCardIds, burnedCardIds };
};
