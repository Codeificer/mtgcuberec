/**
 * conversion-v1 — Budget Conversion strategy.
 *
 * Identifies cards in the cube that exceed the price ceiling and replaces
 * them with the most role-preserving cheaper option from the candidate pool.
 *
 * Pass 1 — same-name cheaper printings (reprints).
 * Pass 2 — functional equivalents scored by role similarity and savings.
 *
 * The report orders swaps by total USD savings descending.
 */

import type { BudgetConversionStrategy, BudgetCard, BudgetConversionReport } from './lib';
import { usdPrice, roleSimilarity } from './lib';

export const budgetConversionV1Strategy: BudgetConversionStrategy = (ctx, limit) => {
  const { cubeCards, candidates, maxPriceUsd, preferSameCard = true } = ctx;

  // Only cards above the price cap need replacing
  const overBudget = cubeCards.filter(c => usdPrice(c) > maxPriceUsd);

  if (overBudget.length === 0) {
    return {
      totalSavings: 0,
      swaps: [],
      summary: `All ${cubeCards.length} cube cards are already at or below $${maxPriceUsd.toFixed(2)}.`,
    };
  }

  const cubeIds = new Set(cubeCards.map(c => c.scryfallId));
  const swaps = [];
  const usedCandidates = new Set<string>();
  let totalSavings = 0;

  for (const cut of overBudget) {
    if (swaps.length >= limit) break;
    const cutPrice = usdPrice(cut);

    // Pass 1: same-name cheaper printing
    let match: BudgetCard | null = null;
    if (preferSameCard) {
      match = [...candidates]
        .filter(c =>
          !usedCandidates.has(c.scryfallId) &&
          !cubeIds.has(c.scryfallId) &&
          c.name.toLowerCase() === cut.name.toLowerCase() &&
          c.scryfallId !== cut.scryfallId &&
          usdPrice(c) <= maxPriceUsd,
        )
        .sort((a, b) => usdPrice(a) - usdPrice(b))[0] ?? null;
    }

    // Pass 2: functional equivalent
    if (!match) {
      match = [...candidates]
        .filter(c =>
          !usedCandidates.has(c.scryfallId) &&
          !cubeIds.has(c.scryfallId) &&
          usdPrice(c) <= maxPriceUsd,
        )
        .map(c => ({ card: c, sim: roleSimilarity(cut, c), savings: cutPrice - usdPrice(c) }))
        .filter(({ sim }) => sim > 0.3)
        .sort((a, b) => (b.sim * 0.6 + b.savings * 0.001) - (a.sim * 0.6 + a.savings * 0.001))
        .map(({ card }) => card)[0] ?? null;
    }

    if (!match) continue;

    usedCandidates.add(match.scryfallId);
    const savings = cutPrice - usdPrice(match);
    totalSavings += savings;
    const sim = roleSimilarity(cut, match);

    swaps.push({
      cut,
      add: match,
      savings: Math.round(savings * 100) / 100,
      roleSimilarity: Math.round(sim * 100) / 100,
      reason: match.name.toLowerCase() === cut.name.toLowerCase()
        ? `Cheaper printing of ${cut.name} (saves $${savings.toFixed(2)}).`
        : `Functional replacement for ${cut.name} at a lower price (saves $${savings.toFixed(2)}, ${Math.round(sim * 100)}% role similarity).`,
    });
  }

  swaps.sort((a, b) => b.savings - a.savings);

  return {
    totalSavings: Math.round(totalSavings * 100) / 100,
    swaps,
    summary: `${overBudget.length} card(s) exceeded the $${maxPriceUsd.toFixed(2)} cap. Generated ${swaps.length} swap(s), saving $${totalSavings.toFixed(2)} in total.`,
  } satisfies BudgetConversionReport;
};
