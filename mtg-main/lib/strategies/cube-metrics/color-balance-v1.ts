/**
 * color-balance-v1 — Color Balance metric strategy.
 *
 * Counts non-land cards per colour (W/U/B/R/G/C) and computes how evenly
 * they are distributed.  A perfectly balanced 5-colour cube scores 100.
 *
 * Health score formula:
 *   Ideal share per active colour = 1 / colourCount.
 *   Each colour's deviation from ideal reduces the score.
 *   Score = 100 × (1 − average absolute deviation / ideal share).
 */

import type { CubeMetricStrategy, MetricReport } from './lib';
import { isLand } from './lib';

const COLOUR_LABELS: Record<string, string> = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green', C: 'Colourless' };

export const colorBalanceV1Strategy: CubeMetricStrategy = (cards) => {
  const nonLands = cards.filter(c => !isLand(c));
  const total = nonLands.length || 1;

  const counts: Record<string, number> = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
  for (const c of nonLands) {
    if (!c.colors.length) { counts['C']!++; continue; }
    for (const col of c.colors) {
      if (col in counts) counts[col]!++;
    }
  }

  const active = Object.entries(counts).filter(([, n]) => n > 0);
  const idealShare = active.length > 0 ? 1 / active.length : 1;
  const avgDeviation = active.reduce((s, [, n]) => s + Math.abs(n / total - idealShare), 0) / (active.length || 1);
  const healthScore = Math.round(Math.max(0, 100 * (1 - avgDeviation / idealShare)));

  const dataPoints = Object.entries(counts).map(([col, n]) => {
    const share = n / total;
    const deviation = Math.abs(share - idealShare);
    return {
      label: COLOUR_LABELS[col] ?? col,
      value: n,
      benchmark: Math.round(idealShare * total),
      flagged: deviation > idealShare * 0.25,
      note: `${Math.round(share * 100)}% of non-land cards`,
    };
  });

  const findings: string[] = [];
  const flagged = dataPoints.filter(d => d.flagged);
  if (flagged.length === 0) {
    findings.push('Colour distribution is well-balanced across all active colours.');
  } else {
    for (const d of flagged) {
      const over = d.value > (d.benchmark ?? 0);
      findings.push(`${d.label} is ${over ? 'over' : 'under'}-represented (${d.value} cards vs ideal ${d.benchmark}).`);
    }
  }

  return { metric: 'Color Balance', healthScore, dataPoints, findings } satisfies MetricReport;
};
