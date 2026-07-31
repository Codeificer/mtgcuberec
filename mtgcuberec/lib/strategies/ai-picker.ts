/**
 * AI card-selection strategy bridge.
 *
 * Re-exports the registry and the canonical resolver so that the draft router
 * and any other callers have a single stable import path.
 *
 * To add a new strategy, see lib/strategies/draft-strategies/index.ts.
 */

export type { AIStrategy, AITurnInput, AITurnOutput } from './engine';

export {
  resolveAIStrategy,
  listStrategies,
  DEFAULT_AI_STRATEGY,
  type StrategyEntry,
} from './draft-strategies/index';

// Individual strategy exports for direct use or testing
export { randomV1Strategy } from './draft-strategies/random';
export { greedyV1Strategy, scoreCard } from './draft-strategies/greedy';
export { synergyV1Strategy } from './draft-strategies/synergy';

// ---------------------------------------------------------------------------
// Legacy exports — kept so any existing imports don't break
// ---------------------------------------------------------------------------

/** @deprecated Use randomV1Strategy from lib/strategies/draft-strategies/random */
export { randomAIStrategy } from './engine';

/** @deprecated Use DraftCardEntry from lib/strategies/engine instead */
export type DraftCard = {
  scryfallId: string;
  _slot?: string;
  name: string;
  imageUrl?: string | null;
  colors: string[];
  type?: string | null;
  rarity?: string | null;
  manaCost?: string | null;
};

/** @deprecated slot key is now slotKey on DraftPackCard */
export function cardKey(card: DraftCard): string {
  return card._slot ?? card.scryfallId;
}

/** @deprecated Use AITurnInput from lib/strategies/engine instead */
export type AIPickContext = {
  alreadyPicked: DraftCard[];
  seatPosition: number;
  packIndex: number;
  pickInPack: number;
};

/** @deprecated Use resolveAIStrategy from lib/strategies/ai-picker directly */
export function selectAIPick(
  pack: DraftCard[],
  _context: AIPickContext,
): DraftCard | undefined {
  if (pack.length === 0) return undefined;
  const idx = Math.floor(Math.random() * pack.length);
  return pack[idx];
}
