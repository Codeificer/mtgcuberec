/**
 * Deck Advisor Strategy Registry
 *
 * Deck-advisor strategies operate on an already-drafted card pool and return
 * actionable recommendations to improve the list: optimise the mana base,
 * smooth the curve, build a sideboard, make final cuts, or evaluate a splash.
 *
 * Adding a new strategy
 * ─────────────────────
 * 1. Create `lib/strategies/deck-advisor/<name>.ts` and export a `DeckAdvisorStrategy`.
 * 2. Import it below and add an entry to `DECK_ADVISOR_REGISTRY`.
 */

export type { AdvisorCard, DeckAdvisorContext, DeckAdvisorReport, DeckAdvisorStrategy, CutAddPair } from './lib';
export type { StrategyMeta } from '../meta';

import type { DeckAdvisorStrategy } from './lib';
import type { StrategyMeta } from '../meta';
import { defineMeta } from '../meta';
import { deckOptimizationV1Strategy }  from './deck-optimization-v1';
import { manaBaseBuilderV1Strategy }   from './mana-base-builder-v1';
import { curveOptimizationV1Strategy } from './curve-optimization-v1';
import { sideboardGuideV1Strategy }    from './sideboard-guide-v1';
import { finalCutsAdvisorV1Strategy }  from './final-cuts-advisor-v1';
import { splashEvaluatorV1Strategy }   from './splash-evaluator-v1';

export type DeckAdvisorEntry = {
  name: string;
  meta: StrategyMeta;
  fn: DeckAdvisorStrategy;
};

const DECK_ADVISOR_REGISTRY: DeckAdvisorEntry[] = [
  {
    name: 'deck-optimization-v1',
    meta: defineMeta({ key: 'deck-optimization-v1', label: 'Deck Optimization', description: 'Swaps the weakest mainboard cards for stronger available options to improve overall deck quality.', strategyType: 'deck-advisor', createdAt: '2025-01-01' }),
    fn: deckOptimizationV1Strategy,
  },
  {
    name: 'mana-base-builder-v1',
    meta: defineMeta({ key: 'mana-base-builder-v1', label: 'Mana Base Builder', description: 'Computes the optimal basic land split from pip analysis and recommends fixing lands for multi-colour decks.', strategyType: 'deck-advisor', createdAt: '2025-01-01' }),
    fn: manaBaseBuilderV1Strategy,
  },
  {
    name: 'curve-optimization-v1',
    meta: defineMeta({ key: 'curve-optimization-v1', label: 'Curve Optimization', description: 'Identifies over- and under-loaded CMC slots and suggests swaps to smooth the mana curve.', strategyType: 'deck-advisor', createdAt: '2025-01-01' }),
    fn: curveOptimizationV1Strategy,
  },
  {
    name: 'sideboard-guide-v1',
    meta: defineMeta({ key: 'sideboard-guide-v1', label: 'Sideboard Guide', description: 'Identifies the best sideboard options from your available cards and explains what matchup each answers.', strategyType: 'deck-advisor', createdAt: '2025-01-01' }),
    fn: sideboardGuideV1Strategy,
  },
  {
    name: 'final-cuts-advisor-v1',
    meta: defineMeta({ key: 'final-cuts-advisor-v1', label: 'Final Cuts Advisor', description: 'When your deck is over-size, surfaces the weakest cards to cut based on role duplication and curve fit.', strategyType: 'deck-advisor', createdAt: '2025-01-01' }),
    fn: finalCutsAdvisorV1Strategy,
  },
  {
    name: 'splash-evaluator-v1',
    meta: defineMeta({ key: 'splash-evaluator-v1', label: 'Splash Evaluator', description: 'Weighs the power gain vs consistency cost of splashing a third colour and recommends the best splash options.', strategyType: 'deck-advisor', createdAt: '2025-01-01' }),
    fn: splashEvaluatorV1Strategy,
  },
];

export const DEFAULT_DECK_ADVISOR_STRATEGY = 'deck-optimization-v1';

export function listDeckAdvisorStrategies(): DeckAdvisorEntry[] {
  return DECK_ADVISOR_REGISTRY;
}

export function resolveDeckAdvisorStrategy(name: string): DeckAdvisorStrategy {
  return DECK_ADVISOR_REGISTRY.find(e => e.name === name)?.fn ?? deckOptimizationV1Strategy;
}
