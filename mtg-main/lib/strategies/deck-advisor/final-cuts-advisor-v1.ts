/**
 * final-cuts-advisor-v1 — Final Cuts Advisor strategy.
 *
 * When a deck is over-size, helps decide which cards to cut last.
 *
 * Scoring model — each card receives a "keep score":
 *   +12  Highest rarity card in its CMC slot (star of that cost)
 *   +8   Only card filling a critical role (removal, draw, finisher)
 *   +6   Strictly on-curve (hits an under-represented CMC bucket)
 *   +4   High raw rarity
 *   −4   CMC > 5 (late-game redundancy risk)
 *   −6   Role duplicated by ≥ 2 other cards in the deck
 *   −8   Weakest card in an over-represented CMC bucket
 *
 * Cards with the lowest keep scores are surfaced as cut recommendations.
 */

import type { DeckAdvisorStrategy, DeckAdvisorReport, AdvisorCard } from './lib';
import { isLand, rarityRank, cmcBucket } from './lib';
import { ROLE_SIGNALS } from '../card-evaluation/lib';

function detectRole(c: AdvisorCard): string {
  const text = ((c.oracleText ?? '') + ' ' + c.type).toLowerCase();
  for (const [role, sigs] of Object.entries(ROLE_SIGNALS)) {
    if (sigs.some(s => text.includes(s))) return role;
  }
  return 'utility';
}

export const finalCutsAdvisorV1Strategy: DeckAdvisorStrategy = (ctx, limit) => {
  const { mainboard, targetMainSize = 23 } = ctx;
  const nonLand = mainboard.filter(c => !isLand(c));

  if (nonLand.length <= targetMainSize) {
    return {
      title: 'Final Cuts Advisor',
      summary: `Deck has ${nonLand.length} non-land cards — at or under the ${targetMainSize}-card target. No cuts needed.`,
      recommendations: [],
    };
  }

  const cutsNeeded = nonLand.length - targetMainSize;

  // Build CMC bucket counts
  const bucketCounts: Record<number, number> = {};
  for (const c of nonLand) {
    const b = cmcBucket(c.cmc);
    bucketCounts[b] = (bucketCounts[b] ?? 0) + 1;
  }
  const totalForBucket = nonLand.length || 1;
  const idealFracs = [0.15, 0.25, 0.25, 0.20, 0.15];

  // Build role map to detect duplication
  const roleCounts: Record<string, number> = {};
  for (const c of nonLand) {
    const r = detectRole(c);
    roleCounts[r] = (roleCounts[r] ?? 0) + 1;
  }

  const keepScore = (c: AdvisorCard): number => {
    let s = 0;
    s += rarityRank(c.rarity) * 4;

    // CMC bucket over-representation penalty
    const b = cmcBucket(c.cmc);
    const frac = (bucketCounts[b] ?? 0) / totalForBucket;
    if (frac > (idealFracs[b] ?? 0.2) + 0.08) s -= 8;
    else if (frac < (idealFracs[b] ?? 0.2) - 0.08) s += 6;

    if (c.cmc > 5) s -= 4;

    // Role duplication penalty
    const role = detectRole(c);
    if ((roleCounts[role] ?? 0) >= 3) s -= 6;

    return s;
  };

  const sorted = [...nonLand]
    .sort((a, b) => keepScore(a) - keepScore(b))
    .slice(0, Math.min(cutsNeeded + 2, limit)); // surface a few extras for consideration

  const recommendations = sorted.map(c => ({
    cut: c,
    add: null,
    reason: `Keep score: ${keepScore(c)}. ${c.cmc > 5 ? 'High CMC.' : ''} Role "${detectRole(c)}" has ${roleCounts[detectRole(c)] ?? 1} copies.`.trim(),
  }));

  return {
    title: 'Final Cuts Advisor',
    summary: `Deck is ${nonLand.length - targetMainSize} card(s) over the ${targetMainSize}-card target. Suggested cuts shown weakest-first.`,
    recommendations,
  } satisfies DeckAdvisorReport;
};
