/**
 * Card List Generator Registry
 *
 * Every built-in generator is registered here.  The lists router calls
 * `resolveListGenerator(key)` to look up the correct function.
 *
 * Folder structure
 * ─────────────────
 * lib/lists/shared/     — cross-format staple / popularity lists
 * lib/lists/tribal/     — creature-type themed lists  (future)
 * lib/lists/format/     — format-legal card lists     (future)
 *
 * Packages (listType = 'package') are static data seeded via
 * `node scripts/seed-packages.mjs` — they don't need a generator.
 *
 * Adding a new generator
 * ─────────────────────
 * 1. Create `lib/lists/<folder>/<name>.ts` and export a `ListGeneratorEntry`.
 * 2. Import it below and add it to `GENERATOR_REGISTRY`.
 */

export type { ListCard, GeneratedList, ListGenerator, ListGeneratorEntry, ABTestResult, ABSide, ABRankedCard } from './lib';
export { runABTest } from './ab-test';
export type { ABTestOptions } from './ab-test';

import type { ListGeneratorEntry } from './lib';
import { topCubeCardsGenerator } from './shared/top-cube-cards';

const GENERATOR_REGISTRY: ListGeneratorEntry[] = [
  topCubeCardsGenerator,
];

export function listGenerators(): ListGeneratorEntry[] {
  return GENERATOR_REGISTRY;
}

export function resolveListGenerator(key: string): ListGeneratorEntry | undefined {
  return GENERATOR_REGISTRY.find(g => g.key === key);
}
