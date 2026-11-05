/**
 * Cube Analysis Strategy Registry
 *
 * A cube-analysis strategy receives a cube's full card pool and returns a
 * structured AnalysisReport covering type breakdown, colour distribution,
 * mana curve, rarity, archetype support, and textual findings.
 *
 * Adding a new strategy
 * ─────────────────────
 * 1. Create `lib/strategies/cube-analysis/<name>.ts` and export a `CubeAnalysisStrategy`.
 * 2. Import it below and add an entry to `CUBE_ANALYSIS_REGISTRY`.
 */

export type { AnalysisCard, AnalysisReport, CubeAnalysisStrategy } from './lib';
export type { StrategyMeta } from '../meta';

import type { CubeAnalysisStrategy } from './lib';
import type { StrategyMeta } from '../meta';
import { defineMeta } from '../meta';
import { analysisV1Strategy } from './analysis-v1';

export type CubeAnalysisEntry = {
  name: string;
  meta: StrategyMeta;
  fn: CubeAnalysisStrategy;
};

const CUBE_ANALYSIS_REGISTRY: CubeAnalysisEntry[] = [
  {
    name: 'analysis-v1',
    meta: defineMeta({
      key: 'analysis-v1',
      label: 'Cube Analysis',
      description: 'Analyses balance, archetype support, colour distribution, mana curve, fixing, and power level.',
      strategyType: 'cube-analysis',
      createdAt: '2025-01-01',
    }),
    fn: analysisV1Strategy,
  },
];

export const DEFAULT_CUBE_ANALYSIS_STRATEGY = 'analysis-v1';

export function listCubeAnalysisStrategies(): CubeAnalysisEntry[] {
  return CUBE_ANALYSIS_REGISTRY;
}

export function resolveCubeAnalysisStrategy(name: string): CubeAnalysisStrategy {
  return CUBE_ANALYSIS_REGISTRY.find(e => e.name === name)?.fn ?? analysisV1Strategy;
}
