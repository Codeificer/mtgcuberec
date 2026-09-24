/**
 * Theme Expansion Strategy Registry
 *
 * A theme-expansion strategy receives an existing cube, a candidate pool,
 * and a theme keyword or tribe name, then returns candidates that deepen
 * support for that mechanic or tribe in the cube.
 *
 * Adding a new strategy
 * ─────────────────────
 * 1. Create `lib/strategies/theme-expansion/<name>.ts` and export a `ThemeExpansionStrategy`.
 * 2. Import it below and add an entry to `THEME_EXPANSION_REGISTRY`.
 */

export type { ThemeCard, ThemeExpansionContext, ThemeExpansionStrategy } from './lib';
export type { StrategyMeta } from '../meta';

import type { ThemeExpansionStrategy } from './lib';
import type { StrategyMeta } from '../meta';
import { defineMeta } from '../meta';
import { themeExpansionV1Strategy } from './expansion-v1';

export type ThemeExpansionEntry = {
  name: string;
  meta: StrategyMeta;
  fn: ThemeExpansionStrategy;
};

const THEME_EXPANSION_REGISTRY: ThemeExpansionEntry[] = [
  {
    name: 'expansion-v1',
    meta: defineMeta({
      key: 'expansion-v1',
      label: 'Theme Expansion',
      description: 'Adds support for a particular mechanic or tribe (e.g. "flying", "sacrifice", "Elf").',
      strategyType: 'theme-expansion',
      createdAt: '2025-01-01',
    }),
    fn: themeExpansionV1Strategy,
  },
];

export const DEFAULT_THEME_EXPANSION_STRATEGY = 'expansion-v1';

export function listThemeExpansionStrategies(): ThemeExpansionEntry[] {
  return THEME_EXPANSION_REGISTRY;
}

export function resolveThemeExpansionStrategy(name: string): ThemeExpansionStrategy {
  return THEME_EXPANSION_REGISTRY.find(e => e.name === name)?.fn ?? themeExpansionV1Strategy;
}
