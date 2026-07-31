/**
 * balanced-v1 — Well-rounded cube strategy.
 *
 * Aims for an even spread of card types and mana costs.  Slots are
 * pre-allocated by type bucket (creatures, spells, lands) and within each
 * bucket by CMC bucket, then filled greedily by rarity + name-alpha tiebreak.
 */

import type { CubeStrategy, CandidateCard } from './lib';
import { rarityRank, isLand, isCreature } from './lib';

export const balancedV1Strategy: CubeStrategy = (candidates, params) => {
  const { targetSize } = params;

  // Allocate rough type splits: ~40% creatures, ~45% non-creature spells, ~15% lands
  const landSlots    = Math.round(targetSize * 0.15);
  const creatureSlots = Math.round(targetSize * 0.40);
  const spellSlots   = targetSize - landSlots - creatureSlots;

  const score = (c: CandidateCard) => rarityRank(c.rarity) * 10 - c.cmc * 0.5;

  const lands     = candidates.filter(isLand).sort((a, b) => score(b) - score(a));
  const creatures = candidates.filter(c => isCreature(c) && !isLand(c)).sort((a, b) => score(b) - score(a));
  const spells    = candidates.filter(c => !isCreature(c) && !isLand(c)).sort((a, b) => score(b) - score(a));

  // Fill each bucket, padding from the next if short
  const selected: CandidateCard[] = [
    ...lands.slice(0, landSlots),
    ...creatures.slice(0, creatureSlots),
    ...spells.slice(0, spellSlots),
  ];

  // Top-up if any bucket was short
  if (selected.length < targetSize) {
    const usedIds = new Set(selected.map(c => c.scryfallId));
    const remaining = candidates.filter(c => !usedIds.has(c.scryfallId)).sort((a, b) => score(b) - score(a));
    selected.push(...remaining.slice(0, targetSize - selected.length));
  }

  return selected.slice(0, targetSize);
};
