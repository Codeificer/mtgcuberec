/**
 * Card Evaluation Strategy Registry
 *
 * Card-evaluation strategies receive a card pool and return per-card
 * assessments: role labels, synergy scores, replacement suggestions,
 * underrated picks, or trap-card warnings.
 *
 * Adding a new strategy
 * ─────────────────────
 * 1. Create `lib/strategies/card-evaluation/<name>.ts` and export a `CardEvaluationStrategy`.
 * 2. Import it below and add an entry to `CARD_EVALUATION_REGISTRY`.
 */

export type { EvalCard, CardEvaluationContext, CardEvaluation, CardEvaluationStrategy, CardRole } from './lib';
export type { StrategyMeta } from '../meta';

import type { CardEvaluationStrategy } from './lib';
import type { StrategyMeta } from '../meta';
import { defineMeta } from '../meta';
import { roleIdentificationV1Strategy }  from './role-identification-v1';
import { synergyFinderV1Strategy }       from './synergy-finder-v1';
import { replacementFinderV1Strategy }   from './replacement-finder-v1';
import { underratedCardsV1Strategy }     from './underrated-cards-v1';
import { trapCardDetectionV1Strategy }   from './trap-card-detection-v1';

export type CardEvaluationEntry = {
  name: string;
  meta: StrategyMeta;
  fn: CardEvaluationStrategy;
};

const CARD_EVALUATION_REGISTRY: CardEvaluationEntry[] = [
  {
    name: 'role-identification-v1',
    meta: defineMeta({ key: 'role-identification-v1', label: 'Role Identification', description: 'Labels each card with its primary role (aggro threat, finisher, removal, engine, glue card, etc.).', strategyType: 'card-evaluation', createdAt: '2025-01-01' }),
    fn: roleIdentificationV1Strategy,
  },
  {
    name: 'synergy-finder-v1',
    meta: defineMeta({ key: 'synergy-finder-v1', label: 'Synergy Finder', description: 'Identifies the best interactions between target cards and the rest of the pool.', strategyType: 'card-evaluation', createdAt: '2025-01-01' }),
    fn: synergyFinderV1Strategy,
  },
  {
    name: 'replacement-finder-v1',
    meta: defineMeta({ key: 'replacement-finder-v1', label: 'Replacement Finder', description: 'Finds the most role-similar replacements for a target card from the available pool.', strategyType: 'card-evaluation', createdAt: '2025-01-01' }),
    fn: replacementFinderV1Strategy,
  },
  {
    name: 'underrated-cards-v1',
    meta: defineMeta({ key: 'underrated-cards-v1', label: 'Underrated Cards', description: 'Surfaces common/uncommon cards with unexpectedly high power signal counts that may be overlooked.', strategyType: 'card-evaluation', createdAt: '2025-01-01' }),
    fn: underratedCardsV1Strategy,
  },
  {
    name: 'trap-card-detection-v1',
    meta: defineMeta({ key: 'trap-card-detection-v1', label: 'Trap Card Detection', description: 'Identifies cards that look strong but are likely to underperform: win-more, parasitic mechanics, or dead hate pieces.', strategyType: 'card-evaluation', createdAt: '2025-01-01' }),
    fn: trapCardDetectionV1Strategy,
  },
];

export const DEFAULT_CARD_EVALUATION_STRATEGY = 'role-identification-v1';

export function listCardEvaluationStrategies(): CardEvaluationEntry[] {
  return CARD_EVALUATION_REGISTRY;
}

export function resolveCardEvaluationStrategy(name: string): CardEvaluationStrategy {
  return CARD_EVALUATION_REGISTRY.find(e => e.name === name)?.fn ?? roleIdentificationV1Strategy;
}
