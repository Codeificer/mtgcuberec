/**
 * control-v1 — Reactive, late-game cube strategy.
 *
 * Prefers instants/sorceries (removal, counters, card draw) and high-CMC
 * finishers.  Creatures are included but weighted lower; token producers,
 * planeswalkers, and board wipes are scored up.
 */

import type { CubeStrategy, CandidateCard } from './lib';
import { rarityRank, isLand, isCreature } from './lib';

function isInstantOrSorcery(c: CandidateCard): boolean {
  const t = c.type.toLowerCase();
  return t.includes('instant') || t.includes('sorcery');
}

function isPlaneswalker(c: CandidateCard): boolean {
  return c.type.toLowerCase().includes('planeswalker');
}

export const controlV1Strategy: CubeStrategy = (candidates, params) => {
  const { targetSize } = params;

  const score = (c: CandidateCard): number => {
    let s = rarityRank(c.rarity) * 5;
    if (isInstantOrSorcery(c)) s += 8;
    if (isPlaneswalker(c)) s += 7;
    if (isCreature(c)) s -= 2;
    // Reward mid-to-high CMC for late-game threats
    if (c.cmc >= 5) s += 4;
    else if (c.cmc >= 3) s += 2;
    return s;
  };

  const nonLands = candidates.filter(c => !isLand(c)).sort((a, b) => score(b) - score(a));
  const lands    = candidates.filter(isLand);
  const landSlots = Math.round(targetSize * 0.18);
  const spellSlots = targetSize - landSlots;

  return [
    ...nonLands.slice(0, spellSlots),
    ...lands.slice(0, landSlots),
  ].slice(0, targetSize);
};
