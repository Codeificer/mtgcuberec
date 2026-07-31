/**
 * Cube Optimization Strategy Registry
 *
 * A cube-optimization strategy receives the current cube, a candidate pool,
 * and an optimization goal, then returns a prioritised list of swap suggestions
 * that improve the cube toward that goal.
 *
 * Adding a new strategy
 * ─────────────────────
 * 1. Create `lib/strategies/cube-optimization/<name>.ts` and export a `CubeOptimizationStrategy`.
 * 2. Import it below and add an entry to `CUBE_OPTIMIZATION_REGISTRY`.
 */

export type { OptimizationCard, OptimizationContext, OptimizationReport, CubeOptimizationStrategy, OptimizationGoal } from './lib';
export type { StrategyMeta } from '../meta';

import type { CubeOptimizationStrategy } from './lib';
import type { StrategyMeta } from '../meta';
import { defineMeta } from '../meta';
import { optimizationV1Strategy } from './optimization-v1';

export type CubeOptimizationEntry = {
  name: string;
  meta: StrategyMeta;
  fn: CubeOptimizationStrategy;
};

const CUBE_OPTIMIZATION_REGISTRY: CubeOptimizationEntry[] = [
  {
    name: 'optimization-v1',
    meta: defineMeta({
      key: 'optimization-v1',
      label: 'Cube Optimization',
      description: 'Suggests improvements based on a chosen goal: higher synergy, faster games, or more interaction.',
      strategyType: 'cube-optimization',
      createdAt: '2025-01-01',
    }),
    fn: optimizationV1Strategy,
  },
];

export const DEFAULT_CUBE_OPTIMIZATION_STRATEGY = 'optimization-v1';

export function listCubeOptimizationStrategies(): CubeOptimizationEntry[] {
  return CUBE_OPTIMIZATION_REGISTRY;
}

export function resolveCubeOptimizationStrategy(name: string): CubeOptimizationStrategy {
  return CUBE_OPTIMIZATION_REGISTRY.find(e => e.name === name)?.fn ?? optimizationV1Strategy;
}
