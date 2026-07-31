/**
 * Set Update Strategy Registry
 *
 * A set-update strategy receives the current cube and a pool of cards from a
 * new set, then recommends the most cube-relevant additions along with
 * suggested cuts.
 *
 * Adding a new strategy
 * ─────────────────────
 * 1. Create `lib/strategies/set-update/<name>.ts` and export a `SetUpdateStrategy`.
 * 2. Import it below and add an entry to `SET_UPDATE_REGISTRY`.
 */

export type { SetUpdateCard, SetUpdateContext, SetUpdateReport, SetUpdateStrategy } from './lib';
export type { StrategyMeta } from '../meta';

import type { SetUpdateStrategy } from './lib';
import type { StrategyMeta } from '../meta';
import { defineMeta } from '../meta';
import { setUpdateV1Strategy } from './update-v1';

export type SetUpdateEntry = {
  name: string;
  meta: StrategyMeta;
  fn: SetUpdateStrategy;
};

const SET_UPDATE_REGISTRY: SetUpdateEntry[] = [
  {
    name: 'update-v1',
    meta: defineMeta({
      key: 'update-v1',
      label: 'Set Update',
      description: 'Recommends cards from a new set that fit the cube\'s existing themes, with suggested cuts.',
      strategyType: 'set-update',
      createdAt: '2025-01-01',
    }),
    fn: setUpdateV1Strategy,
  },
];

export const DEFAULT_SET_UPDATE_STRATEGY = 'update-v1';

export function listSetUpdateStrategies(): SetUpdateEntry[] {
  return SET_UPDATE_REGISTRY;
}

export function resolveSetUpdateStrategy(name: string): SetUpdateStrategy {
  return SET_UPDATE_REGISTRY.find(e => e.name === name)?.fn ?? setUpdateV1Strategy;
}
