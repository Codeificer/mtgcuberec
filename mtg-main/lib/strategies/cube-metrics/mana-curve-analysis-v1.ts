/**
 * mana-curve-analysis-v1 — Mana Curve Analysis metric strategy.
 *
 * Analyses the CMC distribution of non-land cards and measures how closely
 * it matches an ideal bell-curve distribution.
 *
 * Ideal fractions (non-land cards):
 *   CMC 1:  15%
 *   CMC 2:  22%
 *   CMC 3:  25%
 *   CMC 4:  20%
 *   CMC 5:  12%
 *   CMC 6+:  6%
 */

import type { CubeMetricStrategy, MetricReport } from './lib';
import { isLand, mean } from './lib';

const IDEAL_FRACS: Record<number, number> = { 0: 0.00, 1: 0.15, 2: 0.22, 3: 0.25, 4: 0.20, 5: 0.12, 6: 0.06 };
const BUCKET_LABELS: Record<number, string> = { 0: 'CMC 0', 1: 'CMC 1', 2: 'CMC 2', 3: 'CMC 3', 4: 'CMC 4', 5: 'CMC 5', 6: 'CMC 6+' };

export const manaCurveAnalysisV1Strategy: CubeMetricStrategy = (cards) => {
  const nonLands = cards.filter(c => !isLand(c));
  const total = nonLands.length || 1;

  const counts: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  for (const c of nonLands) {
    const b = Math.min(6, Math.floor(c.cmc));
    counts[b]!++;
  }

  const avgCmc = mean(nonLands.map(c => c.cmc));
  let totalDeviation = 0;

  const dataPoints = Object.entries(counts).map(([bStr, n]) => {
    const b = Number(bStr);
    const actual = n / total;
    const ideal = IDEAL_FRACS[b] ?? 0;
    const dev = Math.abs(actual - ideal);
    totalDeviation += dev;
    return {
      label: BUCKET_LABELS[b] ?? `CMC ${b}`,
      value: n,
      benchmark: Math.round(ideal * total),
      flagged: dev > 0.08,
      note: `${Math.round(actual * 100)}% (ideal ${Math.round(ideal * 100)}%)`,
    };
  });

  const healthScore = Math.round(Math.max(0, 100 * (1 - totalDeviation / 1.0)));

  const findings: string[] = [`Average CMC: ${avgCmc.toFixed(2)}.`];
  const flagged = dataPoints.filter(d => d.flagged);
  for (const d of flagged) {
    const over = d.value > (d.benchmark ?? 0);
    findings.push(`${d.label} is ${over ? 'over' : 'under'}-loaded: ${d.value} cards vs ideal ${d.benchmark}.`);
  }
  if (!flagged.length) findings.push('Mana curve is well-shaped across all CMC slots.');

  return { metric: 'Mana Curve Analysis', healthScore, dataPoints, findings } satisfies MetricReport;
};
