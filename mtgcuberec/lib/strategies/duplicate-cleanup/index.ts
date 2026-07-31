/**
 * Duplicate Cleanup Strategy Registry
 *
 * A duplicate-cleanup strategy receives the current cube and a candidate pool,
 * then identifies cards with redundant effects or overcrowded archetype roles
 * and recommends cuts (with optional replacements).
 *
 * Adding a new strategy
 * ─────────────────────
 * 1. Create `lib/strategies/duplicate-cleanup/<name>.ts` and export a `DuplicateCleanupStrategy`.
 * 2. Import it below and add an entry to `DUPLICATE_CLEANUP_REGISTRY`.
 */

export type { CleanupCard, DuplicateCleanupContext, DuplicateCleanupReport, DuplicateCleanupStrategy, DuplicateFlag } from './lib';
export type { StrategyMeta } from '../meta';

import type { DuplicateCleanupStrategy } from './lib';
import type { StrategyMeta } from '../meta';
import { defineMeta } from '../meta';
import { duplicateCleanupV1Strategy } from './cleanup-v1';

export type DuplicateCleanupEntry = {
  name: string;
  meta: StrategyMeta;
  fn: DuplicateCleanupStrategy;
};

const DUPLICATE_CLEANUP_REGISTRY: DuplicateCleanupEntry[] = [
  {
    name: 'cleanup-v1',
    meta: defineMeta({
      key: 'cleanup-v1',
      label: 'Duplicate Cleanup',
      description: 'Detects redundant effects and overcrowded archetype roles, and recommends cards to cut.',
      strategyType: 'duplicate-cleanup',
      createdAt: '2025-01-01',
    }),
    fn: duplicateCleanupV1Strategy,
  },
];

export const DEFAULT_DUPLICATE_CLEANUP_STRATEGY = 'cleanup-v1';

export function listDuplicateCleanupStrategies(): DuplicateCleanupEntry[] {
  return DUPLICATE_CLEANUP_REGISTRY;
}

export function resolveDuplicateCleanupStrategy(name: string): DuplicateCleanupStrategy {
  return DUPLICATE_CLEANUP_REGISTRY.find(e => e.name === name)?.fn ?? duplicateCleanupV1Strategy;
}
