/**
 * builder-v1 — Archetype Builder strategy.
 *
 * Scores candidates by how strongly they support the target archetype,
 * then returns the top picks. The existing cube is used to calibrate
 * scores — cards that overlap with already-present archetype support are
 * slightly de-prioritised in favour of covering gaps.
 *
 * Scoring (per candidate):
 *   1. Archetype signal hits × 10           (primary — does it belong?)
 *   2. Rarity rank × 3                      (quality floor)
 *   3. Gap bonus: +5 if a related subtype/keyword is thin in the cube
 *   4. CMC-spread penalty: -2 per cmc bucket already well-covered
 */

import type { ArchetypeBuilderStrategy, ArchetypeCard } from './lib';
import { ARCHETYPE_SIGNALS, oracleMatches, rarityRank, isLand } from './lib';

function cmcBucket(cmc: number): number {
  if (cmc <= 1) return 1;
  if (cmc <= 2) return 2;
  if (cmc <= 3) return 3;
  if (cmc <= 4) return 4;
  return 5;
}

export const archetypeBuilderV1Strategy: ArchetypeBuilderStrategy = (ctx, limit) => {
  const { cubeCards, candidates, archetype } = ctx;
  const signals = ARCHETYPE_SIGNALS[archetype] ?? [];

  const nonLandCube = cubeCards.filter(c => !isLand(c));
  const cubeIds = new Set(cubeCards.map(c => c.scryfallId));

  // Count CMC buckets already covered by archetype supporters in the cube
  const cubeBucketCoverage: Record<number, number> = {};
  for (const c of nonLandCube) {
    if (oracleMatches(c, signals) > 0) {
      const b = cmcBucket(c.cmc);
      cubeBucketCoverage[b] = (cubeBucketCoverage[b] ?? 0) + 1;
    }
  }

  const score = (c: ArchetypeCard): number => {
    let s = 0;

    // 1. Archetype signal strength
    s += oracleMatches(c, signals) * 10;

    // 2. Rarity quality
    s += rarityRank(c.rarity) * 3;

    // 3. CMC gap bonus — reward filling under-covered mana slots
    const b = cmcBucket(c.cmc);
    const coverage = cubeBucketCoverage[b] ?? 0;
    if (coverage === 0) s += 5;
    else if (coverage >= 4) s -= 2;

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
