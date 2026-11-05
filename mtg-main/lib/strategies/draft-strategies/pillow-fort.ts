/**
 * pillow-fort-v1 — Pillow Fort pick strategy.
 *
 * Drafts tax effects, prison enchantments, deathtouch blockers, and fog effects.
 * Builds a shell that makes it painful or impossible for opponents to attack,
 * then wins with large finishers drafted in the late picks.
 * Burns cheap aggressive creatures and burn spells.
 */

import type { AIStrategy, DraftCardEntry } from '../engine';
import { makePRNG } from '../engine';

export const STRATEGY_NAME = 'pillow-fort-v1' as const;

export function scoreForPillowFort(card: DraftCardEntry): number {
  const typeText = card.type.toLowerCase();
  const oracle = (card.oracleText ?? '').toLowerCase();

  // Tax effects discourage attacks.
  const taxBonus =
    /spells your opponents cast cost .* more|can't attack (you|unless)/i.test(oracle) ? 8 : 0;

  // Prison effects lock down opposing creatures.
  const prisonBonus =
    (typeText.includes('enchantment') || typeText.includes('artifact')) &&
    /can't attack|can't block|doesn't untap/i.test(oracle) ? 7 : 0;

  // Fog effects prevent combat damage.
  const fogBonus = /prevent all (combat )?damage/i.test(oracle) ? 5 : 0;

  // Deathtouch creatures deter attackers.
  const deathtouchBonus = typeText.includes('creature') && /deathtouch/i.test(oracle) ? 5 : 0;

  // High toughness defensive creatures.
  const defBonus = typeText.includes('creature') && /defender|reach/i.test(oracle) ? 3 : 0;

  // Late-game finishers end the game once the fort is established.
  const finisherBonus = card.cmc >= 6 ? 3 : 0;

  const r = { mythic: 1.5, rare: 1.2, uncommon: 0.8, common: 0.3 }[card.rarity.toLowerCase()] ?? 0.3;

  return taxBonus + prisonBonus + fogBonus + deathtouchBonus + defBonus + finisherBonus + r;
}

export const pillowFortV1Strategy: AIStrategy = ({
  packCards, allPackCardDetails, requiredSelections, requiredBurns, seed, round, turnInPack, seatPosition,
}) => {
  const available = packCards.filter(c => c.status === 'IN_PACK').map(c => c.id);
  const detailById = new Map<string, DraftCardEntry>(allPackCardDetails.map(d => [d.cubeCardId, d]));

  const rng = makePRNG(`pillowfort:${seed}:${seatPosition}:${round}:${turnInPack}`);
  const scored = available
    .map(id => ({ id, score: (detailById.get(id) ? scoreForPillowFort(detailById.get(id)!) : 1) + rng() * 0.01 }))
    .sort((a, b) => b.score - a.score);

  const pickedCardIds = scored.slice(0, requiredSelections).map(x => x.id);
  const remaining = scored.slice(requiredSelections);
  const burnedCardIds = requiredBurns > 0 ? remaining.slice(-requiredBurns).map(x => x.id) : [];

  return { pickedCardIds, burnedCardIds };
};
