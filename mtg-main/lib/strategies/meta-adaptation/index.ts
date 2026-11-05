/**
 * Meta Adaptation Strategy Registry
 *
 * A meta-adaptation strategy receives the current cube, a candidate pool, and
 * per-archetype draft-performance data, then recommends swaps that strengthen
 * under-performing archetypes and trim over-performing ones.
 *
 * Adding a new strategy
 * ─────────────────────
 * 1. Create `lib/strategies/meta-adaptation/<name>.ts` and export a `MetaAdaptationStrategy`.
 * 2. Import it below and add an entry to `META_ADAPTATION_REGISTRY`.
 */

export type { MetaCard, MetaAdaptationContext, MetaAdaptationReport, MetaAdaptationStrategy, ArchetypePerformance } from './lib';
export type { StrategyMeta } from '../meta';

import type { MetaAdaptationStrategy } from './lib';
import type { StrategyMeta } from '../meta';
import { defineMeta } from '../meta';
import { metaAdaptationV1Strategy } from './adaptation-v1';

export type MetaAdaptationEntry = {
  name: string;
  meta: StrategyMeta;
  fn: MetaAdaptationStrategy;
};

const META_ADAPTATION_REGISTRY: MetaAdaptationEntry[] = [
  {
    name: 'adaptation-v1',
    meta: defineMeta({
      key: 'adaptation-v1',
      label: 'Meta Adaptation',
      description: 'Adjusts the cube after repeated drafts reveal weak or dominant archetypes, based on win-rate data.',
      strategyType: 'meta-adaptation',
      createdAt: '2025-01-01',
    }),
    fn: metaAdaptationV1Strategy,
  },
];

export const DEFAULT_META_ADAPTATION_STRATEGY = 'adaptation-v1';

export function listMetaAdaptationStrategies(): MetaAdaptationEntry[] {
  return META_ADAPTATION_REGISTRY;
}

export function resolveMetaAdaptationStrategy(name: string): MetaAdaptationStrategy {
  return META_ADAPTATION_REGISTRY.find(e => e.name === name)?.fn ?? metaAdaptationV1Strategy;
}
