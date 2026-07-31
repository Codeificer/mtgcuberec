/**
 * Archetype Analysis Strategy Registry
 *
 * Archetype-analysis strategies receive a cube's card pool and return
 * structured reports about archetype viability, balance, gaps, starter
 * packs, and tier rankings.
 *
 * Adding a new strategy
 * ─────────────────────
 * 1. Create `lib/strategies/archetype-analysis/<name>.ts` and export an `ArchetypeAnalysisStrategy`.
 * 2. Import it below and add an entry to `ARCHETYPE_ANALYSIS_REGISTRY`.
 */

export type { ArchAnalysisCard, ArchetypeProfile, ArchetypeAnalysisStrategy } from './lib';
export type { StrategyMeta } from '../meta';

import type { ArchetypeAnalysisStrategy } from './lib';
import type { StrategyMeta } from '../meta';
import { defineMeta } from '../meta';
import { archetypeGeneratorV1Strategy } from './archetype-generator-v1';
import { balanceAnalysisV1Strategy }    from './balance-analysis-v1';
import { supportScoreV1Strategy }       from './support-score-v1';
import { gapFinderV1Strategy }          from './gap-finder-v1';
import { starterPacksV1Strategy }       from './starter-packs-v1';
import { tierRankingV1Strategy }        from './tier-ranking-v1';

export type ArchetypeAnalysisEntry = {
  name: string;
  meta: StrategyMeta;
  fn: ArchetypeAnalysisStrategy;
};

const ARCHETYPE_ANALYSIS_REGISTRY: ArchetypeAnalysisEntry[] = [
  {
    name: 'archetype-generator-v1',
    meta: defineMeta({ key: 'archetype-generator-v1', label: 'Archetype Generator', description: 'Auto-generates all playable archetype profiles from the cube, ordered by viability score.', strategyType: 'archetype-analysis', createdAt: '2025-01-01' }),
    fn: archetypeGeneratorV1Strategy,
  },
  {
    name: 'balance-analysis-v1',
    meta: defineMeta({ key: 'balance-analysis-v1', label: 'Archetype Balance Analysis', description: 'Measures how evenly archetypes are supported and flags dominant or weak outliers.', strategyType: 'archetype-analysis', createdAt: '2025-01-01' }),
    fn: balanceAnalysisV1Strategy,
  },
  {
    name: 'support-score-v1',
    meta: defineMeta({ key: 'support-score-v1', label: 'Archetype Support Score', description: 'Produces a detailed support score breakdown (density, signal coverage, card quality) for every archetype.', strategyType: 'archetype-analysis', createdAt: '2025-01-01' }),
    fn: supportScoreV1Strategy,
  },
  {
    name: 'gap-finder-v1',
    meta: defineMeta({ key: 'gap-finder-v1', label: 'Archetype Gap Finder', description: 'Identifies exactly which archetype signals are missing or thin in the cube.', strategyType: 'archetype-analysis', createdAt: '2025-01-01' }),
    fn: gapFinderV1Strategy,
  },
  {
    name: 'starter-packs-v1',
    meta: defineMeta({ key: 'starter-packs-v1', label: 'Archetype Starter Packs', description: 'Assembles a curated key-card list for each draftable archetype, useful for teaching new drafters.', strategyType: 'archetype-analysis', createdAt: '2025-01-01' }),
    fn: starterPacksV1Strategy,
  },
  {
    name: 'tier-ranking-v1',
    meta: defineMeta({ key: 'tier-ranking-v1', label: 'Archetype Tier Ranking', description: 'Assigns each archetype to a tier (S/A/B/C/D) based on its viability score and returns the full tier list.', strategyType: 'archetype-analysis', createdAt: '2025-01-01' }),
    fn: tierRankingV1Strategy,
  },
];

export const DEFAULT_ARCHETYPE_ANALYSIS_STRATEGY = 'archetype-generator-v1';

export function listArchetypeAnalysisStrategies(): ArchetypeAnalysisEntry[] {
  return ARCHETYPE_ANALYSIS_REGISTRY;
}

export function resolveArchetypeAnalysisStrategy(name: string): ArchetypeAnalysisStrategy {
  return ARCHETYPE_ANALYSIS_REGISTRY.find(e => e.name === name)?.fn ?? archetypeGeneratorV1Strategy;
}
