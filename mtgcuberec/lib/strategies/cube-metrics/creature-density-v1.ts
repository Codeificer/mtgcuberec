/**
 * creature-density-v1 — Creature Density metric strategy.
 *
 * Measures the fraction of non-land cards that are creatures and how the
 * creature population is distributed across CMC buckets and power/toughness
 * tiers.
 *
 * Healthy creature density for a draft cube: 35–50% of non-land cards.
 */

import type { CubeMetricStrategy, MetricReport } from './lib';
import { isLand, isCreature, cmcBucket } from './lib';

const BUCKET_LABELS = ['CMC 0–1', 'CMC 2', 'CMC 3', 'CMC 4', 'CMC 5+'];
const IDEAL_CREATURE_FRACS = [0.15, 0.25, 0.25, 0.20, 0.15];

export const creatureDensityV1Strategy: CubeMetricStrategy = (cards) => {
  const nonLands = cards.filter(c => !isLand(c));
  const total = nonLands.length || 1;

  const creatures = nonLands.filter(isCreature);
  const density = creatures.length / total;

  // CMC distribution within creatures
  const bucketCounts = [0, 0, 0, 0, 0];
  for (const c of creatures) bucketCounts[cmcBucket(c.cmc)]!++;

  const IDEAL_LOW = 0.35, IDEAL_HIGH = 0.50;
  const healthScore = density < IDEAL_LOW
    ? Math.round(100 * density / IDEAL_LOW)
    : density > IDEAL_HIGH
      ? Math.round(100 * IDEAL_HIGH / density)
      : 100;

  const dataPoints = [
    {
      label: 'Total Creatures',
      value: creatures.length,
      benchmark: Math.round(0.42 * total),
      flagged: density < IDEAL_LOW || density > IDEAL_HIGH,
      note: `${Math.round(density * 100)}% of non-land cards (target 35–50%)`,
    },
    ...BUCKET_LABELS.map((label, i) => {
      const n = bucketCounts[i] ?? 0;
      const actualFrac = creatures.length > 0 ? n / creatures.length : 0;
      const ideal = IDEAL_CREATURE_FRACS[i] ?? 0;
      return {
        label,
        value: n,
        benchmark: Math.round(ideal * creatures.length),
        flagged: Math.abs(actualFrac - ideal) > 0.10,
        note: `${Math.round(actualFrac * 100)}% of creatures`,
      };
    }),
  ];

  const findings: string[] = [
    `Creature density: ${Math.round(density * 100)}% (${creatures.length} of ${nonLands.length} non-land cards).`,
    density < IDEAL_LOW ? 'Low creature count — decks may struggle to apply pressure or block.' :
    density > IDEAL_HIGH ? 'Very high creature count — spells and interaction may feel thin.' :
    'Creature count is in the healthy 35–50% range.',
  ];

  return { metric: 'Creature Density', healthScore, dataPoints, findings } satisfies MetricReport;
};
