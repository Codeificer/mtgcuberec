/**
 * Archetype Builder Strategy Registry
 *
 * An archetype-builder strategy receives an existing cube, a candidate pool,
 * and a target archetype name, then returns cards that strengthen (or bootstrap)
 * that archetype within the cube.
 *
 * Adding a new strategy
 * ─────────────────────
 * 1. Create `lib/strategies/archetype-builder/<name>.ts` and export an `ArchetypeBuilderStrategy`.
 * 2. Import it below and add an entry to `ARCHETYPE_BUILDER_REGISTRY`.
 */

export type { ArchetypeCard, ArchetypeContext, ArchetypeBuilderStrategy, ArchetypeName } from './lib';
export type { StrategyMeta } from '../meta';

import type { ArchetypeBuilderStrategy } from './lib';
import type { StrategyMeta } from '../meta';
import { defineMeta } from '../meta';
import { archetypeBuilderV1Strategy } from './builder-v1';

export type ArchetypeBuilderEntry = {
  name: string;
  meta: StrategyMeta;
  fn: ArchetypeBuilderStrategy;
};

const ARCHETYPE_BUILDER_REGISTRY: ArchetypeBuilderEntry[] = [
  {
    name: 'builder-v1',
    meta: defineMeta({
      key: 'builder-v1',
      label: 'Archetype Builder',
      description: 'Generates or strengthens a supported archetype (e.g. Reanimator, Storm, Aristocrats).',
      strategyType: 'archetype-builder',
      createdAt: '2025-01-01',
    }),
    fn: archetypeBuilderV1Strategy,
  },
];

export const DEFAULT_ARCHETYPE_BUILDER_STRATEGY = 'builder-v1';

export function listArchetypeBuilderStrategies(): ArchetypeBuilderEntry[] {
  return ARCHETYPE_BUILDER_REGISTRY;
}

export function resolveArchetypeBuilderStrategy(name: string): ArchetypeBuilderStrategy {
  return ARCHETYPE_BUILDER_REGISTRY.find(e => e.name === name)?.fn ?? archetypeBuilderV1Strategy;
}
