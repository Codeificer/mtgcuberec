/**
 * interaction-density-v1 — Interaction Density metric strategy.
 *
 * Measures the overall density of interactive spells in the cube.
 * "Interactive" cards are those that respond to or affect the opponent's
 * permanents or spells: removal, counterspells, discard, bounce, and combat
 * tricks.
 *
 * Healthy interaction density for a draft cube: 25–35% of non-land cards.
 */

import type { CubeMetricStrategy, MetricReport } from './lib';
import { isLand } from './lib';

const INTERACTION_SIGNALS = [
  'counter target',
  'destroy target',
  'exile target',
  'return target',
  '-x/-x',
  'deals damage to target',
  'target player discards',
  'tap target',
  'prevent all damage',
  'fight',
  'deathtouch',
  'reach',
];

const INTERACTION_BUCKETS: Record<string, string[]> = {
  Counterspells:  ['counter target spell', 'counter target creature', 'negate', 'force of'],
  Removal:        ['destroy target creature', 'exile target creature', '-x/-x', 'deals damage to target creature'],
  Bounce:         ['return target', 'return target creature', 'unsummon', 'repulse'],
  Discard:        ['target player discards', 'each opponent discards', 'thoughtseize', 'inquisition'],
  Sweepers:       ['destroy all', 'exile all', 'deal damage to each', 'wrath', 'damnation'],
  CombatTricks:   ['until end of turn', 'gets +', 'gains first strike', 'gains trample'],
};

export const interactionDensityV1Strategy: CubeMetricStrategy = (cards) => {
  const nonLands = cards.filter(c => !isLand(c));
  const total = nonLands.length || 1;

  const bucketCounts: Record<string, number> = {};
  for (const [bucket, sigs] of Object.entries(INTERACTION_BUCKETS)) {
    bucketCounts[bucket] = nonLands.filter(c => {
      const text = ((c.oracleText ?? '') + ' ' + c.type).toLowerCase();
      return sigs.some(s => text.includes(s));
    }).length;
  }

  const totalInteractive = nonLands.filter(c => {
    const text = ((c.oracleText ?? '') + ' ' + c.type).toLowerCase();
    return INTERACTION_SIGNALS.some(s => text.includes(s));
  }).length;

  const density = totalInteractive / total;
  const IDEAL_LOW = 0.25, IDEAL_HIGH = 0.35;
  const healthScore = density < IDEAL_LOW
    ? Math.round(100 * (density / IDEAL_LOW))
    : density > IDEAL_HIGH
      ? Math.round(100 * (IDEAL_HIGH / density))
      : 100;

  const dataPoints = [
    { label: 'Total Interactive', value: totalInteractive, benchmark: Math.round(0.30 * total), flagged: density < IDEAL_LOW || density > IDEAL_HIGH, note: `${Math.round(density * 100)}% (target 25–35%)` },
    ...Object.entries(bucketCounts).map(([label, n]) => ({ label, value: n, note: `${Math.round(n / total * 100)}% of non-lands` })),
  ];

  const findings: string[] = [
    `Interaction density: ${Math.round(density * 100)}% of non-land cards (${totalInteractive} cards).`,
    density < IDEAL_LOW ? 'Cube is low on interaction — drafters may feel unable to disrupt opponents.' :
    density > IDEAL_HIGH ? 'Cube may have too much interaction — games could stall or feel reactive.' :
    'Interaction density is in the healthy 25–35% range.',
  ];

  return { metric: 'Interaction Density', healthScore, dataPoints, findings } satisfies MetricReport;
};
