/**
 * Draft Analytics Strategy Registry
 *
 * Draft-analytics strategies receive historical pick, wheel, and deck records
 * and return structured reports about win expectations, draft diversity, pick
 * frequency, and wheel frequency.
 *
 * Adding a new strategy
 * ─────────────────────
 * 1. Create `lib/strategies/draft-analytics/<name>.ts` and export a `DraftAnalyticsStrategy`.
 * 2. Import it below and add an entry to `DRAFT_ANALYTICS_REGISTRY`.
 */

export type { PickRecord, WheelRecord, DraftDeckRecord, AnalyticsReport, DraftAnalyticsStrategy } from './lib';
export type { StrategyMeta } from '../meta';

import type { DraftAnalyticsStrategy } from './lib';
import type { StrategyMeta } from '../meta';
import { defineMeta } from '../meta';
import { winExpectationsV1Strategy }   from './win-expectations-v1';
import { diversityAnalysisV1Strategy } from './diversity-analysis-v1';
import { pickFrequencyV1Strategy }     from './pick-frequency-v1';
import { wheelFrequencyV1Strategy }    from './wheel-frequency-v1';

export type DraftAnalyticsEntry = {
  name: string;
  meta: StrategyMeta;
  fn: DraftAnalyticsStrategy;
};

const DRAFT_ANALYTICS_REGISTRY: DraftAnalyticsEntry[] = [
  {
    name: 'win-expectations-v1',
    meta: defineMeta({ key: 'win-expectations-v1', label: 'Archetype Win Expectations', description: 'Computes average win-rate per archetype from draft history to reveal strong and weak archetypes.', strategyType: 'draft-analytics', createdAt: '2025-01-01' }),
    fn: winExpectationsV1Strategy,
  },
  {
    name: 'diversity-analysis-v1',
    meta: defineMeta({ key: 'diversity-analysis-v1', label: 'Draft Diversity Analysis', description: 'Measures archetype diversity using Shannon entropy — higher entropy means a healthier, more varied meta.', strategyType: 'draft-analytics', createdAt: '2025-01-01' }),
    fn: diversityAnalysisV1Strategy,
  },
  {
    name: 'pick-frequency-v1',
    meta: defineMeta({ key: 'pick-frequency-v1', label: 'Pick Frequency Analysis', description: 'Shows how often each card was picked and at what position — reveals the most and least contested cards.', strategyType: 'draft-analytics', createdAt: '2025-01-01' }),
    fn: pickFrequencyV1Strategy,
  },
  {
    name: 'wheel-frequency-v1',
    meta: defineMeta({ key: 'wheel-frequency-v1', label: 'Wheel Frequency Analysis', description: 'Analyses which cards consistently wheel around the table, flagging potentially undervalued or cut-worthy cards.', strategyType: 'draft-analytics', createdAt: '2025-01-01' }),
    fn: wheelFrequencyV1Strategy,
  },
];

export const DEFAULT_DRAFT_ANALYTICS_STRATEGY = 'win-expectations-v1';

export function listDraftAnalyticsStrategies(): DraftAnalyticsEntry[] {
  return DRAFT_ANALYTICS_REGISTRY;
}

export function resolveDraftAnalyticsStrategy(name: string): DraftAnalyticsStrategy {
  return DRAFT_ANALYTICS_REGISTRY.find(e => e.name === name)?.fn ?? winExpectationsV1Strategy;
}
