/**
 * spellslinger-v1 — Non-creature spell heavy cube strategy.
 *
 * Maximises instants and sorceries; includes creatures that care about casting
 * spells (e.g. prowess, magecraft).  Avoids too many vanilla creatures.
 */

import type { CubeStrategy, CandidateCard } from './lib';
import { rarityRank, isLand, isCreature } from './lib';

const SPELL_SYNERGY_WORDS = ['prowess', 'magecraft', 'whenever you cast', 'instant or sorcery', 'spells you cast'];

function hasSpellSynergy(c: CandidateCard): boolean {
  const text = (c.oracleText ?? '').toLowerCase();
  return SPELL_SYNERGY_WORDS.some(w => text.includes(w));
}

function isInstantOrSorcery(c: CandidateCard): boolean {
  const t = c.type.toLowerCase();
  return t.includes('instant') || t.includes('sorcery');
}

export const spellslingerV1Strategy: CubeStrategy = (candidates, params) => {
  const { targetSize } = params;

  const score = (c: CandidateCard): number => {
    let s = rarityRank(c.rarity) * 4;
    if (isInstantOrSorcery(c)) s += 10;
    if (hasSpellSynergy(c)) s += 8;
    if (isCreature(c) && !hasSpellSynergy(c)) s -= 3;  // penalise plain creatures
    return s;
  };

  const nonLands = candidates.filter(c => !isLand(c)).sort((a, b) => score(b) - score(a));
  const lands    = candidates.filter(isLand);
  const landSlots = Math.round(targetSize * 0.14);
  const spellSlots = targetSize - landSlots;

  return [
    ...nonLands.slice(0, spellSlots),
    ...lands.slice(0, landSlots),
  ].slice(0, targetSize);
};
