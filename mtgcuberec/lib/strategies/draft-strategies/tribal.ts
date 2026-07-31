/**
 * tribal-v1 — Tribal / Typal pick strategy.
 *
 * Commits to the creature type most represented in its drafted pool so far
 * and drafts more creatures and lords of that type.
 * Falls back to greedy scoring when the pool is empty.
 */

import type { AIStrategy, DraftCardEntry } from '../engine';
import { makePRNG } from '../engine';
import { scoreCard } from './greedy';

export const STRATEGY_NAME = 'tribal-v1' as const;

function getSubtypes(typeText: string): string[] {
  const dashIdx = typeText.indexOf('—');
  if (dashIdx === -1) return [];
  return typeText.slice(dashIdx + 1).trim().split(/\s+/).filter(Boolean);
}

function dominantType(draftedDetails: DraftCardEntry[]): string {
  const creatures = draftedDetails.filter(c => c.type.toLowerCase().includes('creature'));
  const counts = new Map<string, number>();
  for (const c of creatures) {
    for (const st of getSubtypes(c.type)) {
      counts.set(st, (counts.get(st) ?? 0) + 1);
    }
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
}

export function scoreForTribal(card: DraftCardEntry, tribe: string): number {
  const oracle = (card.oracleText ?? '').toLowerCase();
  const isCreature = card.type.toLowerCase().includes('creature');

  // Creatures of the committed tribe.
  const tribeBonus = isCreature && tribe && card.type.includes(tribe) ? 8 : 0;

  // Lord effects ("other [tribe] creatures get +1/+1").
  const lordBonus = tribe && new RegExp(`other ${tribe.toLowerCase()} creatures get|${tribe.toLowerCase()} creatures you control get`, 'i').test(oracle) ? 7 : 0;

  // Anthem effects benefit the whole board.
  const anthemBonus = /creatures you control get \+\d\/\+\d/i.test(oracle) ? 3 : 0;

  // Cheap tribal creatures are best for curving.
  const cmcBonus = isCreature && card.cmc <= 3 ? 2 : 0;

  const r = { mythic: 1.5, rare: 1.2, uncommon: 0.8, common: 0.4 }[card.rarity.toLowerCase()] ?? 0.4;

  // Fall back to greedy scoring when tribe is not yet established.
  const base = tribe ? 0 : scoreCard(card);

  return base + tribeBonus + lordBonus + anthemBonus + cmcBonus + r;
}

export const tribalV1Strategy: AIStrategy = ({
  packCards, allPackCardDetails, alreadyDraftedIds, requiredSelections, requiredBurns,
  seed, round, turnInPack, seatPosition,
}) => {
  const available = packCards.filter(c => c.status === 'IN_PACK').map(c => c.id);
  const detailById = new Map<string, DraftCardEntry>(allPackCardDetails.map(d => [d.cubeCardId, d]));

  const draftedDetails = alreadyDraftedIds.map(id => detailById.get(id)).filter((d): d is DraftCardEntry => !!d);
  const tribe = dominantType(draftedDetails);

  const rng = makePRNG(`tribal:${seed}:${seatPosition}:${round}:${turnInPack}`);
  const scored = available
    .map(id => ({ id, score: (detailById.get(id) ? scoreForTribal(detailById.get(id)!, tribe) : 1) + rng() * 0.01 }))
    .sort((a, b) => b.score - a.score);

  const pickedCardIds = scored.slice(0, requiredSelections).map(x => x.id);
  const remaining = scored.slice(requiredSelections);
  // Burn the worst-fitting cards.
  const burnedCardIds = requiredBurns > 0 ? remaining.slice(-requiredBurns).map(x => x.id) : [];

  return { pickedCardIds, burnedCardIds };
};
