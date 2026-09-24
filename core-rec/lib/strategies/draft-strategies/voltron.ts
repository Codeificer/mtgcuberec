/**
 * voltron-v1 — Voltron pick strategy.
 *
 * Drafts one or two high-quality creatures with evasion or protection, then
 * piles on Auras, Equipment, and pump spells.
 * Burns cards with no enchantment/equipment text and no evasion keywords.
 */

import type { AIStrategy, DraftCardEntry } from '../engine';
import { makePRNG } from '../engine';

export const STRATEGY_NAME = 'voltron-v1' as const;

export function scoreForVoltron(card: DraftCardEntry): number {
  const typeText = card.type.toLowerCase();
  const oracle = (card.oracleText ?? '').toLowerCase();

  // Auras and Equipment are the engine.
  const isEquipOrAura = typeText.includes('equipment') || typeText.includes('aura');
  const enchantBonus = isEquipOrAura ? 9 : 0;

  // Ideal Voltron targets: evasion + protection.
  const targetBonus =
    typeText.includes('creature') &&
    /flying|hexproof|indestructible|double strike|shroud|protection/i.test(oracle)
      ? 7 : 0;

  // Pump and protection spells.
  const pumpBonus = !isEquipOrAura && /gets \+\d\/\+\d|protection from|hexproof|indestructible/i.test(oracle) ? 3 : 0;

  // Cheap creatures are better targets (played early, suits up quickly).
  const cmcBonus = typeText.includes('creature') && card.cmc <= 3 ? 2 : 0;

  const r = { mythic: 1.5, rare: 1.2, uncommon: 0.8, common: 0.3 }[card.rarity.toLowerCase()] ?? 0.3;

  return enchantBonus + targetBonus + pumpBonus + cmcBonus + r;
}

export const voltronV1Strategy: AIStrategy = ({
  packCards, allPackCardDetails, requiredSelections, requiredBurns, seed, round, turnInPack, seatPosition,
}) => {
  const available = packCards.filter(c => c.status === 'IN_PACK').map(c => c.id);
  const detailById = new Map<string, DraftCardEntry>(allPackCardDetails.map(d => [d.cubeCardId, d]));

  const rng = makePRNG(`voltron:${seed}:${seatPosition}:${round}:${turnInPack}`);
  const scored = available
    .map(id => ({ id, score: (detailById.get(id) ? scoreForVoltron(detailById.get(id)!) : 1) + rng() * 0.01 }))
    .sort((a, b) => b.score - a.score);

  const pickedCardIds = scored.slice(0, requiredSelections).map(x => x.id);
  const remaining = scored.slice(requiredSelections);
  const burnedCardIds = requiredBurns > 0 ? remaining.slice(-requiredBurns).map(x => x.id) : [];

  return { pickedCardIds, burnedCardIds };
};
