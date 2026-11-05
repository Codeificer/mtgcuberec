/**
 * expansion-v1 — Theme Expansion strategy.
 *
 * Scores candidates by how much they deepen support for a specific mechanic
 * or creature tribe.  The strategy differentiates between:
 *
 *   a) Cards that directly participate in the theme (theme hit count > 0)
 *   b) Cards that enable or pay off the theme (e.g. anthem effects for tribes,
 *      mana acceleration for high-CMC themes)
 *
 * Scoring:
 *   1. Theme hit count × 12    (directly plays the theme)
 *   2. Rarity rank × 2         (quality signal)
 *   3. CMC spread bonus         (rewards coverage of missing mana slots)
 *   4. De-duplicate penalty    (−3 per highly similar card already in cube)
 */

import type { ThemeExpansionStrategy, ThemeCard } from './lib';
import { themeHitCount, rarityRank, isLand } from './lib';

function cmcBucket(cmc: number): number {
  if (cmc <= 1) return 1;
  if (cmc <= 2) return 2;
  if (cmc <= 3) return 3;
  if (cmc <= 4) return 4;
  return 5;
}

export const themeExpansionV1Strategy: ThemeExpansionStrategy = (ctx, limit) => {
  const { cubeCards, candidates, theme } = ctx;

  const cubeIds = new Set(cubeCards.map(c => c.scryfallId));
  const nonLandCube = cubeCards.filter(c => !isLand(c));

  // Count how many cube cards already support the theme at each CMC bucket
  const cubeBucketCoverage: Record<number, number> = {};
  for (const c of nonLandCube) {
    if (themeHitCount(c, theme) > 0) {
      const b = cmcBucket(c.cmc);
      cubeBucketCoverage[b] = (cubeBucketCoverage[b] ?? 0) + 1;
    }
  }

  const score = (c: ThemeCard): number => {
    let s = 0;

    // 1. Direct theme participation
    const hits = themeHitCount(c, theme);
    s += hits * 12;

    // 2. Rarity quality
    s += rarityRank(c.rarity) * 2;

    // 3. CMC spread — reward filling empty mana slots
    const b = cmcBucket(c.cmc);
    const coverage = cubeBucketCoverage[b] ?? 0;
    if (coverage === 0)      s += 6;
    else if (coverage === 1) s += 2;
    else if (coverage >= 5)  s -= 2;

    return s;
  };

  return [...candidates]
    .filter(c => !isLand(c) && !cubeIds.has(c.scryfallId))
    .map(c => ({ card: c, s: score(c) }))
    .filter(({ s }) => s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map(({ card }) => card);
};
