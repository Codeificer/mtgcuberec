/**
 * curve-optimization-v1 — Curve Optimization strategy.
 *
 * Analyses the mainboard's CMC distribution and recommends swaps to smooth
 * the mana curve toward an ideal shape for the deck's colour pair / archetype.
 *
 * Ideal targets (non-land slots):
 *   CMC 1:  ~15%
 *   CMC 2:  ~25%
 *   CMC 3:  ~25%
 *   CMC 4:  ~20%
 *   CMC 5+: ~15%
 *
 * Cards in over-represented buckets are candidates for cutting.
 * Available cards in under-represented buckets are candidates for adding.
 */

import type { DeckAdvisorStrategy, DeckAdvisorReport } from './lib';
import { isLand, rarityRank, cmcBucket } from './lib';

const IDEAL_FRACS = [0.15, 0.25, 0.25, 0.20, 0.15];
const BUCKET_LABELS = ['1', '2', '3', '4', '5+'];

export const curveOptimizationV1Strategy: DeckAdvisorStrategy = (ctx, limit) => {
  const { mainboard, available } = ctx;
  const nonLand = mainboard.filter(c => !isLand(c));
  const total = nonLand.length || 1;

  // Count current bucket sizes
  const counts = [0, 0, 0, 0, 0];
  for (const c of nonLand) counts[cmcBucket(c.cmc)]!++;

  // Find the most over- and under-represented buckets
  const deltas = IDEAL_FRACS.map((ideal, i) => (counts[i]! / total) - ideal);
  const overBuckets  = deltas.map((d, i) => ({ bucket: i, delta: d })).filter(x => x.delta > 0.05).sort((a, b) => b.delta - a.delta);
  const underBuckets = deltas.map((d, i) => ({ bucket: i, delta: d })).filter(x => x.delta < -0.05).sort((a, b) => a.delta - b.delta);

  const mainIds = new Set(nonLand.map(c => c.scryfallId));

  const recommendations = [];

  for (const { bucket: over } of overBuckets) {
    if (recommendations.length >= limit) break;
    for (const { bucket: under } of underBuckets) {
      if (recommendations.length >= limit) break;

      // Find weakest card in the over-represented bucket
      const cutCandidates = nonLand
        .filter(c => cmcBucket(c.cmc) === over)
        .sort((a, b) => rarityRank(a.rarity) - rarityRank(b.rarity));

      // Find strongest available card in the under-represented bucket
      const addCandidates = available
        .filter(c => !isLand(c) && !mainIds.has(c.scryfallId) && cmcBucket(c.cmc) === under)
        .sort((a, b) => rarityRank(b.rarity) - rarityRank(a.rarity));

      const cut = cutCandidates[0];
      const add = addCandidates[0];
      if (!cut || !add) continue;

      mainIds.add(add.scryfallId);
      mainIds.delete(cut.scryfallId);
      recommendations.push({
        cut,
        add,
        reason: `CMC-${BUCKET_LABELS[over]} is over-represented; CMC-${BUCKET_LABELS[under]} is thin. Swap ${cut.name} → ${add.name}.`,
      });
    }
  }

  // Build curve summary string
  const curveLine = BUCKET_LABELS
    .map((label, i) => `${label}: ${counts[i]} (${Math.round(counts[i]! / total * 100)}%)`)
    .join(' | ');

  const avgCmc = nonLand.reduce((s, c) => s + c.cmc, 0) / total;

  return {
    title: 'Curve Optimization',
    summary: `Curve — ${curveLine}. Average CMC: ${avgCmc.toFixed(2)}. ${recommendations.length} adjustment(s) suggested.`,
    recommendations,
  } satisfies DeckAdvisorReport;
};
