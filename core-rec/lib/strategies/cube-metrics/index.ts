/**
 * Cube Metrics Strategy Registry
 *
 * Cube-metrics strategies receive a cube's full card pool and return a
 * MetricReport — a health score plus labelled data points and findings.
 *
 * Adding a new strategy
 * ─────────────────────
 * 1. Create `lib/strategies/cube-metrics/<name>.ts` and export a `CubeMetricStrategy`.
 * 2. Import it below and add an entry to `CUBE_METRICS_REGISTRY`.
 */

export type { MetricCard, MetricReport, MetricDataPoint, CubeMetricStrategy } from './lib';
export type { StrategyMeta } from '../meta';

import type { CubeMetricStrategy } from './lib';
import type { StrategyMeta } from '../meta';
import { defineMeta } from '../meta';
import { colorBalanceV1Strategy }          from './color-balance-v1';
import { manaCurveAnalysisV1Strategy }     from './mana-curve-analysis-v1';
import { cardTypeDistributionV1Strategy }  from './card-type-distribution-v1';
import { interactionDensityV1Strategy }   from './interaction-density-v1';
import { removalDensityV1Strategy }        from './removal-density-v1';
import { creatureDensityV1Strategy }       from './creature-density-v1';

export type CubeMetricEntry = {
  name: string;
  meta: StrategyMeta;
  fn: CubeMetricStrategy;
};

const CUBE_METRICS_REGISTRY: CubeMetricEntry[] = [
  {
    name: 'color-balance-v1',
    meta: defineMeta({ key: 'color-balance-v1', label: 'Color Balance', description: 'Counts non-land cards per colour and scores how evenly the five colours are represented.', strategyType: 'cube-metrics', createdAt: '2025-01-01' }),
    fn: colorBalanceV1Strategy,
  },
  {
    name: 'mana-curve-analysis-v1',
    meta: defineMeta({ key: 'mana-curve-analysis-v1', label: 'Mana Curve Analysis', description: 'Measures CMC distribution across all buckets and scores how closely it matches an ideal bell curve.', strategyType: 'cube-metrics', createdAt: '2025-01-01' }),
    fn: manaCurveAnalysisV1Strategy,
  },
  {
    name: 'card-type-distribution-v1',
    meta: defineMeta({ key: 'card-type-distribution-v1', label: 'Card Type Distribution', description: 'Analyses the split between creatures, instants, sorceries, enchantments, artifacts, planeswalkers, and lands.', strategyType: 'cube-metrics', createdAt: '2025-01-01' }),
    fn: cardTypeDistributionV1Strategy,
  },
  {
    name: 'interaction-density-v1',
    meta: defineMeta({ key: 'interaction-density-v1', label: 'Interaction Density', description: 'Measures the fraction of non-land cards that interact with the opponent: removal, counters, discard, bounce, and sweepers.', strategyType: 'cube-metrics', createdAt: '2025-01-01' }),
    fn: interactionDensityV1Strategy,
  },
  {
    name: 'removal-density-v1',
    meta: defineMeta({ key: 'removal-density-v1', label: 'Removal Density', description: 'Counts targeted removal and sweepers and checks whether the cube is in the healthy 12–20% range.', strategyType: 'cube-metrics', createdAt: '2025-01-01' }),
    fn: removalDensityV1Strategy,
  },
  {
    name: 'creature-density-v1',
    meta: defineMeta({ key: 'creature-density-v1', label: 'Creature Density', description: 'Measures the creature count and its CMC distribution against healthy draft-cube benchmarks.', strategyType: 'cube-metrics', createdAt: '2025-01-01' }),
    fn: creatureDensityV1Strategy,
  },
];

export const DEFAULT_CUBE_METRIC_STRATEGY = 'color-balance-v1';

export function listCubeMetricStrategies(): CubeMetricEntry[] {
  return CUBE_METRICS_REGISTRY;
}

export function resolveCubeMetricStrategy(name: string): CubeMetricStrategy {
  return CUBE_METRICS_REGISTRY.find(e => e.name === name)?.fn ?? colorBalanceV1Strategy;
}
