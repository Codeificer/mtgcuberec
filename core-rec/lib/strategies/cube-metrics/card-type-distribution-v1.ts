/**
 * card-type-distribution-v1 — Card Type Distribution metric strategy.
 *
 * Measures how the cube is split across the main permanent and spell types.
 *
 * Benchmark targets (% of total cards, including lands):
 *   Creatures:      35–45%
 *   Instants:        8–14%
 *   Sorceries:       8–14%
 *   Enchantments:    4–10%
 *   Artifacts:       4–10%
 *   Planeswalkers:   2–6%
 *   Lands:          12–18%
 */

import type { CubeMetricStrategy, MetricReport } from './lib';
import { isLand, isCreature, isInstant, isSorcery, isEnchantment, isArtifact, isPlaneswalker } from './lib';

type TypeBand = { low: number; high: number };
const BANDS: Record<string, TypeBand> = {
  Creatures:     { low: 0.35, high: 0.45 },
  Instants:      { low: 0.08, high: 0.14 },
  Sorceries:     { low: 0.08, high: 0.14 },
  Enchantments:  { low: 0.04, high: 0.10 },
  Artifacts:     { low: 0.04, high: 0.10 },
  Planeswalkers: { low: 0.02, high: 0.06 },
  Lands:         { low: 0.12, high: 0.18 },
};

export const cardTypeDistributionV1Strategy: CubeMetricStrategy = (cards) => {
  const total = cards.length || 1;

  const typeCounts: Record<string, number> = {
    Creatures:     cards.filter(c => isCreature(c) && !isLand(c)).length,
    Instants:      cards.filter(isInstant).length,
    Sorceries:     cards.filter(isSorcery).length,
    Enchantments:  cards.filter(c => isEnchantment(c) && !isCreature(c)).length,
    Artifacts:     cards.filter(c => isArtifact(c) && !isCreature(c)).length,
    Planeswalkers: cards.filter(isPlaneswalker).length,
    Lands:         cards.filter(isLand).length,
  };

  let deviationSum = 0;
  const dataPoints = Object.entries(typeCounts).map(([label, n]) => {
    const frac = n / total;
    const band = BANDS[label]!;
    const midpoint = (band.low + band.high) / 2;
    const deviation = frac < band.low ? band.low - frac : frac > band.high ? frac - band.high : 0;
    deviationSum += deviation;
    return {
      label,
      value: n,
      benchmark: Math.round(midpoint * total),
      flagged: deviation > 0.04,
      note: `${Math.round(frac * 100)}% (target ${Math.round(band.low * 100)}–${Math.round(band.high * 100)}%)`,
    };
  });

  const healthScore = Math.round(Math.max(0, 100 - deviationSum * 200));
  const findings: string[] = [];
  for (const d of dataPoints.filter(dp => dp.flagged)) {
    const over = d.value > (d.benchmark ?? 0);
    findings.push(`${d.label}: ${d.value} cards (${over ? 'above' : 'below'} healthy range).`);
  }
  if (!findings.length) findings.push('Card type distribution is within healthy ranges for all categories.');

  return { metric: 'Card Type Distribution', healthScore, dataPoints, findings } satisfies MetricReport;
};
