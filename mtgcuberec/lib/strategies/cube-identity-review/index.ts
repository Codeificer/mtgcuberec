/**
 * Cube Identity Review Strategy Registry
 *
 * A cube-identity-review strategy receives the full card pool and returns a
 * structured report describing the cube's unique character — dominant themes,
 * fragmented themes, colour identity — and actionable recommendations to
 * reinforce or focus that identity.
 *
 * Adding a new strategy
 * ─────────────────────
 * 1. Create `lib/strategies/cube-identity-review/<name>.ts` and export a `CubeIdentityReviewStrategy`.
 * 2. Import it below and add an entry to `CUBE_IDENTITY_REGISTRY`.
 */

export type { IdentityCard, CubeIdentityReport, CubeIdentityReviewStrategy } from './lib';
export type { StrategyMeta } from '../meta';

import type { CubeIdentityReviewStrategy } from './lib';
import type { StrategyMeta } from '../meta';
import { defineMeta } from '../meta';
import { identityReviewV1Strategy } from './review-v1';

export type CubeIdentityEntry = {
  name: string;
  meta: StrategyMeta;
  fn: CubeIdentityReviewStrategy;
};

const CUBE_IDENTITY_REGISTRY: CubeIdentityEntry[] = [
  {
    name: 'review-v1',
    meta: defineMeta({
      key: 'review-v1',
      label: 'Cube Identity Review',
      description: "Explains what makes the cube unique and recommends ways to reinforce its identity.",
      strategyType: 'cube-identity-review',
      createdAt: '2025-01-01',
    }),
    fn: identityReviewV1Strategy,
  },
];

export const DEFAULT_CUBE_IDENTITY_STRATEGY = 'review-v1';

export function listCubeIdentityStrategies(): CubeIdentityEntry[] {
  return CUBE_IDENTITY_REGISTRY;
}

export function resolveCubeIdentityStrategy(name: string): CubeIdentityReviewStrategy {
  return CUBE_IDENTITY_REGISTRY.find(e => e.name === name)?.fn ?? identityReviewV1Strategy;
}
