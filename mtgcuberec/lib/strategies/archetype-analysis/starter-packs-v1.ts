/**
 * starter-packs-v1 — Archetype Starter Packs strategy.
 *
 * For each archetype, assembles a "starter pack" — a curated list of cards
 * from the cube that best represent the archetype at each CMC slot (1–5+).
 * This is useful for explaining to new drafters what a given archetype looks
 * like and what its key cards are.
 *
 * Returns one ArchetypeProfile per archetype (ordered by viability), with
 * the `strongSignals` field populated with the names of the top representative
 * cards instead of raw signal strings, so the caller can display them directly.
 */

import type { ArchetypeAnalysisStrategy, ArchAnalysisCard, ArchetypeProfile } from './lib';
import { isLand, signalHits, rarityRank, buildArchetypeProfile, ARCHETYPE_SIGNALS, ARCHETYPES } from './lib';

function cmcBucket(cmc: number): number {
  if (cmc <= 1) return 1;
  if (cmc <= 2) return 2;
  if (cmc <= 3) return 3;
  if (cmc <= 4) return 4;
  return 5;
}

function buildStarterPack(arch: string, nonLands: ArchAnalysisCard[]): string[] {
  const signals = ARCHETYPE_SIGNALS[arch] ?? [];
  // Best 1–2 cards per CMC bucket
  const byBucket = new Map<number, ArchAnalysisCard[]>();
  for (const c of nonLands) {
    if (signalHits(c, signals) === 0) continue;
    const b = cmcBucket(c.cmc);
    const existing = byBucket.get(b) ?? [];
    existing.push(c);
    byBucket.set(b, existing);
  }
  const pack: string[] = [];
  for (const [, cards] of [...byBucket.entries()].sort((a, b) => a[0] - b[0])) {
    const top = cards
      .sort((a, b) => rarityRank(b.rarity) - rarityRank(a.rarity))
      .slice(0, 2)
      .map(c => c.name);
    pack.push(...top);
  }
  return pack.slice(0, 8); // up to 8 key cards per starter pack
}

export const starterPacksV1Strategy: ArchetypeAnalysisStrategy = (cards, limit) => {
  const nonLands = cards.filter(c => !isLand(c));

  return ARCHETYPES
    .map(arch => {
      const profile = buildArchetypeProfile(arch, nonLands);
      const starterCards = buildStarterPack(arch, nonLands);
      return {
        ...profile,
        strongSignals: starterCards.length ? starterCards : profile.strongSignals,
      } satisfies ArchetypeProfile;
    })
    .filter(p => p.supportCount >= 4) // only archetypes with enough cards to draft
    .sort((a, b) => b.viabilityScore - a.viabilityScore)
    .slice(0, limit);
};
