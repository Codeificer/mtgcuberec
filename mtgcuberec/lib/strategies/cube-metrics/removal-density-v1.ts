/**
 * removal-density-v1 — Removal Density metric strategy.
 *
 * Counts targeted removal spells (destroy, exile, -X/-X) and sweepers,
 * then measures whether the cube has a healthy removal-to-threat ratio.
 *
 * Healthy removal density: 12–20% of non-land cards.
 * Healthy sweeper ratio:    2–5% of non-land cards.
 */

import type { CubeMetricStrategy, MetricReport } from './lib';
import { isLand } from './lib';

const SINGLE_TARGET_REMOVAL = [
  'destroy target creature', 'exile target creature',
  'destroy target permanent', 'exile target permanent',
  '-x/-x', 'deals damage to target creature',
  'put target creature', 'return target creature to its owner',
];

const SWEEPERS = [
  'destroy all creatures', 'exile all creatures',
  'deal damage to each creature', 'each creature gets -',
  'wrath of god', 'damnation', 'day of judgment', 'pyroclasm',
];

export const removalDensityV1Strategy: CubeMetricStrategy = (cards) => {
  const nonLands = cards.filter(c => !isLand(c));
  const total = nonLands.length || 1;

  const targeted = nonLands.filter(c => {
    const text = ((c.oracleText ?? '') + ' ' + c.type).toLowerCase();
    return SINGLE_TARGET_REMOVAL.some(s => text.includes(s));
  });

  const sweepers = nonLands.filter(c => {
    const text = ((c.oracleText ?? '') + ' ' + c.type).toLowerCase();
    return SWEEPERS.some(s => text.includes(s));
  });

  const totalRemoval = new Set([...targeted, ...sweepers].map(c => c.scryfallId)).size;
  const density = totalRemoval / total;
  const sweeperDensity = sweepers.length / total;

  const IDEAL_LOW = 0.12, IDEAL_HIGH = 0.20;
  const healthScore = density < IDEAL_LOW
    ? Math.round(100 * density / IDEAL_LOW)
    : density > IDEAL_HIGH
      ? Math.round(100 * IDEAL_HIGH / density)
      : 100;

  const dataPoints = [
    { label: 'Total Removal',    value: totalRemoval, benchmark: Math.round(0.16 * total), flagged: density < IDEAL_LOW || density > IDEAL_HIGH, note: `${Math.round(density * 100)}% (target 12–20%)` },
    { label: 'Targeted Removal', value: targeted.length, note: `${Math.round(targeted.length / total * 100)}%` },
    { label: 'Sweepers',         value: sweepers.length, flagged: sweeperDensity < 0.02 || sweeperDensity > 0.05, note: `${Math.round(sweeperDensity * 100)}% (target 2–5%)` },
  ];

  const findings = [
    `Removal density: ${Math.round(density * 100)}% (${totalRemoval} cards). Sweepers: ${sweepers.length}.`,
    density < IDEAL_LOW ? 'Low removal — creature-heavy decks may be too hard to beat.' :
    density > IDEAL_HIGH ? 'High removal count — creatures may feel undervalued.' :
    'Removal density is in the healthy range.',
    sweeperDensity < 0.02 ? 'Very few sweepers — wide-board strategies may be too dominant.' : '',
  ].filter(Boolean);

  return { metric: 'Removal Density', healthScore, dataPoints, findings } satisfies MetricReport;
};
