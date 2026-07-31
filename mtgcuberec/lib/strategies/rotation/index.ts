/**
 * Rotation Strategy Registry
 *
 * A rotation strategy receives the current cube, a list of cards being
 * rotated out, and a pool of incoming candidates, then produces a swap plan
 * that replaces outgoing cards while preserving the cube's archetype structure.
 *
 * Adding a new strategy
 * ─────────────────────
 * 1. Create `lib/strategies/rotation/<name>.ts` and export a `RotationStrategy`.
 * 2. Import it below and add an entry to `ROTATION_REGISTRY`.
 */

export type { RotationCard, RotationContext, RotationReport, RotationStrategy } from './lib';
export type { StrategyMeta } from '../meta';

import type { RotationStrategy } from './lib';
import type { StrategyMeta } from '../meta';
import { defineMeta } from '../meta';
import { rotationV1Strategy } from './rotation-v1';

export type RotationEntry = {
  name: string;
  meta: StrategyMeta;
  fn: RotationStrategy;
};

const ROTATION_REGISTRY: RotationEntry[] = [
  {
    name: 'rotation-v1',
    meta: defineMeta({
      key: 'rotation-v1',
      label: 'Rotation Strategy',
      description: 'Rotates cards out while finding archetype-preserving replacements from a new incoming pool.',
      strategyType: 'rotation',
      createdAt: '2025-01-01',
    }),
    fn: rotationV1Strategy,
  },
];

export const DEFAULT_ROTATION_STRATEGY = 'rotation-v1';

export function listRotationStrategies(): RotationEntry[] {
  return ROTATION_REGISTRY;
}

export function resolveRotationStrategy(name: string): RotationStrategy {
  return ROTATION_REGISTRY.find(e => e.name === name)?.fn ?? rotationV1Strategy;
}
