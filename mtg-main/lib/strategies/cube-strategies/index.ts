/**
 * Cube-Building Strategy Registry
 *
 * A cube-building strategy receives a pool of candidate cards and selects
 * the best subset according to its heuristic.
 *
 * Adding a new strategy
 * ─────────────────────
 * 1. Create `lib/strategies/cube-strategies/<name>.ts` and export a `CubeStrategy`.
 * 2. Import it below and add an entry to `CUBE_REGISTRY`.
 * 3. Include a `meta` field using `defineMeta` with `strategyType: 'cube'`.
 */

export type { CandidateCard, CubeParams, CubeStrategy } from './lib';
export type { StrategyMeta } from '../meta';

import type { CubeStrategy } from './lib';
import type { StrategyMeta } from '../meta';
import { defineMeta } from '../meta';
import { balancedV1Strategy }     from './balanced';
import { aggroV1Strategy }        from './aggro';
import { controlV1Strategy }      from './control';
import { tribalV1Strategy }       from './tribal';
import { spellslingerV1Strategy } from './spellslinger';

// ---------------------------------------------------------------------------
// Registry entry
// ---------------------------------------------------------------------------

export type CubeStrategyEntry = {
  /** Stable versioned key. */
  name: string;
  /** Structured metadata for the admin UI and versioning. */
  meta: StrategyMeta;
  /** Whether this strategy uses the tribalType param. */
  usesTribe?: boolean;
  fn: CubeStrategy;
};

// ---------------------------------------------------------------------------
// All available strategies
// ---------------------------------------------------------------------------

const CUBE_REGISTRY: CubeStrategyEntry[] = [
  {
    name: 'balanced-v1',
    meta: defineMeta({
      key: 'balanced-v1',
      label: 'Balanced',
      description: 'Even spread of creatures, spells, and mana costs — good all-around cube.',
      strategyType: 'cube',
      createdAt: '2024-01-01',
    }),
    fn: balancedV1Strategy,
  },
  {
    name: 'aggro-v1',
    meta: defineMeta({
      key: 'aggro-v1',
      label: 'Aggro',
      description: 'Low-curve, combat-focused. Prioritises cheap creatures and fast spells.',
      strategyType: 'cube',
      createdAt: '2024-01-01',
    }),
    fn: aggroV1Strategy,
  },
  {
    name: 'control-v1',
    meta: defineMeta({
      key: 'control-v1',
      label: 'Control',
      description: 'Reactive and late-game. Loads up on removal, counters, and finishers.',
      strategyType: 'cube',
      createdAt: '2024-01-01',
    }),
    fn: controlV1Strategy,
  },
  {
    name: 'tribal-v1',
    meta: defineMeta({
      key: 'tribal-v1',
      label: 'Tribal',
      description: 'Creature-subtype synergy. Specify a tribe (e.g. Elf, Zombie, Dragon).',
      strategyType: 'cube',
      createdAt: '2024-01-01',
    }),
    usesTribe: true,
    fn: tribalV1Strategy,
  },
  {
    name: 'spellslinger-v1',
    meta: defineMeta({
      key: 'spellslinger-v1',
      label: 'Spellslinger',
      description: 'Instants and sorceries with creatures that reward casting spells.',
      strategyType: 'cube',
      createdAt: '2024-01-01',
    }),
    fn: spellslingerV1Strategy,
  },
];

export const DEFAULT_CUBE_STRATEGY = 'balanced-v1';

export function listCubeStrategies(): CubeStrategyEntry[] {
  return CUBE_REGISTRY;
}

export function resolveCubeStrategy(name: string): CubeStrategy {
  return CUBE_REGISTRY.find(e => e.name === name)?.fn ?? balancedV1Strategy;
}
