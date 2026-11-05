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
export type {
  SetImpactCard,
  SetImpactContext,
  SetImpactReport,
  SetImpactRecommendation,
  SetImpactReasonCode,
  SetImpactEvidenceItem,
  SetImpactStrategy,
  CubeConstraintsSnapshot,
} from './impact-lib';
export { validateSetImpactReport } from './impact-lib';

import type { SetUpdateStrategy } from './lib';
import type { StrategyMeta } from '../meta';
import { defineMeta } from '../meta';
import { setUpdateV1Strategy } from './update-v1';
import { setImpactV2 } from './update-v2';
import type { SetImpactStrategy } from './impact-lib';

export type SetUpdateEntry = {
  name: string;
  meta: StrategyMeta;
  fn: SetUpdateStrategy;
};

export type SetImpactEntry = {
  name: string;
  meta: StrategyMeta;
  fn: SetImpactStrategy;
};

const SET_UPDATE_REGISTRY: SetUpdateEntry[] = [
  {
    name: 'update-v1',
    meta: defineMeta({
      key: 'update-v1',
      label: 'Set Update v1',
      description: 'Recommends cards from a new set that fit the cube\'s existing themes, with suggested cuts.',
      strategyType: 'set-update',
      createdAt: '2025-01-01',
    }),
    fn: setUpdateV1Strategy,
  },
];

const SET_IMPACT_REGISTRY: SetImpactEntry[] = [
  {
    name: 'update-v2',
    meta: defineMeta({
      key: 'update-v2',
      label: 'Set Impact v2',
      description:
        'Structured impact report with archetype synergy, role fit, color fit, curve, power intent, and budget scoring. Produces validated evidence-backed recommendations.',
      strategyType: 'set-update',
      createdAt: '2025-01-01',
    }),
    fn: setImpactV2,
  },
];

export const DEFAULT_SET_UPDATE_STRATEGY = 'update-v1';
export const DEFAULT_SET_IMPACT_STRATEGY = 'update-v2';

export function listSetUpdateStrategies(): SetUpdateEntry[] {
  return SET_UPDATE_REGISTRY;
}

export function resolveSetUpdateStrategy(name: string): SetUpdateStrategy {
  return SET_UPDATE_REGISTRY.find(e => e.name === name)?.fn ?? setUpdateV1Strategy;
}

export function listSetImpactStrategies(): SetImpactEntry[] {
  return SET_IMPACT_REGISTRY;
}

export function resolveSetImpactStrategy(name: string): SetImpactStrategy {
  return SET_IMPACT_REGISTRY.find(e => e.name === name)?.fn ?? setImpactV2;
}
