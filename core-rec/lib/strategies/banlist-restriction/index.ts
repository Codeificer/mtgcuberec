/**
 * Banlist / Restriction Update Strategy Registry
 *
 * A banlist-restriction strategy receives the current cube, the cards to
 * remove, a candidate pool, and a play-experience goal, then produces a swap
 * plan that fills the gaps in a way that moves the cube toward the desired
 * play experience.
 *
 * Adding a new strategy
 * ─────────────────────
 * 1. Create `lib/strategies/banlist-restriction/<name>.ts` and export a `BanlistRestrictionStrategy`.
 * 2. Import it below and add an entry to `BANLIST_REGISTRY`.
 */

export type { BanlistCard, BanlistRestrictionContext, BanlistReport, BanlistRestrictionStrategy, PlayExperience } from './lib';
export type { StrategyMeta } from '../meta';

import type { BanlistRestrictionStrategy } from './lib';
import type { StrategyMeta } from '../meta';
import { defineMeta } from '../meta';
import { banlistRestrictionV1Strategy } from './restriction-v1';

export type BanlistEntry = {
  name: string;
  meta: StrategyMeta;
  fn: BanlistRestrictionStrategy;
};

const BANLIST_REGISTRY: BanlistEntry[] = [
  {
    name: 'restriction-v1',
    meta: defineMeta({
      key: 'restriction-v1',
      label: 'Banlist / Restriction Update',
      description: 'Removes banned or restricted cards and replaces them with options that support the desired play experience.',
      strategyType: 'banlist-restriction',
      createdAt: '2025-01-01',
    }),
    fn: banlistRestrictionV1Strategy,
  },
];

export const DEFAULT_BANLIST_STRATEGY = 'restriction-v1';

export function listBanlistStrategies(): BanlistEntry[] {
  return BANLIST_REGISTRY;
}

export function resolveBanlistStrategy(name: string): BanlistRestrictionStrategy {
  return BANLIST_REGISTRY.find(e => e.name === name)?.fn ?? banlistRestrictionV1Strategy;
}
