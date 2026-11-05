/**
 * Budget Conversion Strategy Registry
 *
 * A budget-conversion strategy receives the current cube, a candidate pool,
 * and a maximum per-card price, then returns swap suggestions that replace
 * expensive cards while preserving the cube's gameplay patterns.
 *
 * Adding a new strategy
 * ─────────────────────
 * 1. Create `lib/strategies/budget-conversion/<name>.ts` and export a `BudgetConversionStrategy`.
 * 2. Import it below and add an entry to `BUDGET_CONVERSION_REGISTRY`.
 */

export type { BudgetCard, BudgetConversionContext, BudgetConversionReport, BudgetConversionStrategy } from './lib';
export type { StrategyMeta } from '../meta';

import type { BudgetConversionStrategy } from './lib';
import type { StrategyMeta } from '../meta';
import { defineMeta } from '../meta';
import { budgetConversionV1Strategy } from './conversion-v1';

export type BudgetConversionEntry = {
  name: string;
  meta: StrategyMeta;
  fn: BudgetConversionStrategy;
};

const BUDGET_CONVERSION_REGISTRY: BudgetConversionEntry[] = [
  {
    name: 'conversion-v1',
    meta: defineMeta({
      key: 'conversion-v1',
      label: 'Budget Conversion',
      description: 'Replaces expensive cards with cheaper alternatives while preserving gameplay role.',
      strategyType: 'budget-conversion',
      createdAt: '2025-01-01',
    }),
    fn: budgetConversionV1Strategy,
  },
];

export const DEFAULT_BUDGET_CONVERSION_STRATEGY = 'conversion-v1';

export function listBudgetConversionStrategies(): BudgetConversionEntry[] {
  return BUDGET_CONVERSION_REGISTRY;
}

export function resolveBudgetConversionStrategy(name: string): BudgetConversionStrategy {
  return BUDGET_CONVERSION_REGISTRY.find(e => e.name === name)?.fn ?? budgetConversionV1Strategy;
}
