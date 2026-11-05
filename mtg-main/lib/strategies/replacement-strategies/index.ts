/**
 * Replacement Strategy Registry
 *
 * A replacement strategy receives a target card, the cube's current card
 * pool, and a pool of candidate cards — and returns an ordered list of
 * replacement suggestions.
 *
 * Adding a new strategy
 * ─────────────────────
 * 1. Create `lib/strategies/replacement-strategies/<name>.ts` and export a
 *    `ReplacementStrategy`.
 * 2. Import it below and add an entry to `REPLACEMENT_REGISTRY`.
 */

export type { ReplacementCard, ReplacementContext, ReplacementStrategy } from './lib';
export type { StrategyMeta } from '../meta';

import type { ReplacementStrategy } from './lib';
import type { StrategyMeta } from '../meta';
import { defineMeta } from '../meta';
import { upgradeV1Strategy }  from './upgrade';
import { budgetV1Strategy }   from './budget';
import { budgetV2Strategy }   from './budget2';
import { budgetV3Strategy }   from './budget3';
import { recolorV1Strategy }  from './recolor';
import { synergyV1Strategy }  from './synergy';

// ---------------------------------------------------------------------------
// Registry entry
// ---------------------------------------------------------------------------

export type ReplacementStrategyEntry = {
  /** Stable versioned key passed in the tRPC input. */
  name: string;
  /** Structured metadata for the admin UI and versioning. */
  meta: StrategyMeta;
  fn: ReplacementStrategy;
};

// ---------------------------------------------------------------------------
// All available strategies
// ---------------------------------------------------------------------------

const REPLACEMENT_REGISTRY: ReplacementStrategyEntry[] = [
  {
    name: 'upgrade-v1',
    meta: defineMeta({ key: 'upgrade-v1', label: 'Strictly Better', description: 'Same role, higher power level.', strategyType: 'replacement', createdAt: '2024-01-01' }),
    fn: upgradeV1Strategy,
  },
  {
    name: 'budget-v1',
    meta: defineMeta({ key: 'budget-v1', label: 'Cheaper Option', description: 'Cheaper printings of the same card first, then similar cards at a lower price.', strategyType: 'replacement', createdAt: '2024-01-01' }),
    fn: budgetV1Strategy,
  },
  {
    name: 'budget-v2',
    meta: defineMeta({
      key: 'budget-v2',
      label: 'Cheaper Option v2',
      description: 'Prioritises absolute dollar savings over percentage savings, adds a rarity quality floor, and applies role scoring to same-card reprints.',
      strategyType: 'replacement',
      createdAt: '2025-07-30',
    }),
    fn: budgetV2Strategy,
  },
  {
    name: 'budget-v3',
    meta: defineMeta({
      key: 'budget-v3',
      label: 'Cheaper Option v3',
      description: 'Prioritises cheaper cards that share mana value, card type, and subtype, while including alternate printings.',
      strategyType: 'replacement',
      createdAt: '2026-07-31',
    }),
    fn: budgetV3Strategy,
  },
  {
    name: 'recolor-v1',
    meta: defineMeta({ key: 'recolor-v1', label: 'Different Color', description: 'Same card type and CMC in a different colour — e.g. a 4-mana blue Planeswalker → 4-mana white Planeswalker.', strategyType: 'replacement', createdAt: '2024-01-01' }),
    fn: recolorV1Strategy,
  },
  {
    name: 'synergy-v1',
    meta: defineMeta({ key: 'synergy-v1', label: 'Cube Synergy', description: "Cards that fit the rest of your cube's themes.", strategyType: 'replacement', createdAt: '2024-01-01' }),
    fn: synergyV1Strategy,
  },
];

export const DEFAULT_REPLACEMENT_STRATEGY = 'upgrade-v1';

export function listReplacementStrategies(): ReplacementStrategyEntry[] {
  return REPLACEMENT_REGISTRY;
}

export function resolveReplacementStrategy(name: string): ReplacementStrategy {
  return (
    REPLACEMENT_REGISTRY.find(e => e.name === name)?.fn ?? upgradeV1Strategy
  );
}
