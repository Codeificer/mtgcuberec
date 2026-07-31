/**
 * aggro-v1 — Low-curve, combat-focused cube strategy.
 *
 * Strongly prefers creatures and non-creature spells with CMC ≤ 3.
 * Penalises high-CMC cards heavily so the cube plays fast.
 */

import type { CubeStrategy, CandidateCard } from './lib';
import { rarityRank, isLand, isCreature } from './lib';

export const aggroV1Strategy: CubeStrategy = (candidates, params) => {
  const { targetSize } = params;

  const score = (c: CandidateCard): number => {
    let s = rarityRank(c.rarity) * 5;
    if (isCreature(c)) s += 6;
    // Steep CMC penalty above 3
    if (c.cmc <= 1) s += 8;
    else if (c.cmc === 2) s += 6;
    else if (c.cmc === 3) s += 3;
    else s -= (c.cmc - 3) * 4;
    return s;
  };

  const nonLands = candidates.filter(c => !isLand(c)).sort((a, b) => score(b) - score(a));
  const lands    = candidates.filter(isLand);

  const landSlots   = Math.round(targetSize * 0.12);
  const spellSlots  = targetSize - landSlots;

  return [
    ...nonLands.slice(0, spellSlots),
    ...lands.slice(0, landSlots),
  ].slice(0, targetSize);
};
