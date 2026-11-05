/**
 * Shared types and helpers for cube-optimization strategies.
 *
 * A cube-optimization strategy receives the full existing cube card pool and
 * a goal parameter, then returns a prioritised list of swap suggestions —
 * cards to cut and cards to add — to improve the cube toward that goal.
 */

// ---------------------------------------------------------------------------
// Card shape
// ---------------------------------------------------------------------------

export type OptimizationCard = {
  scryfallId: string;
  name: string;
  manaCost: string | null;
  cmc: number;
  colors: string[];
  colorIdentity: string[];
  type: string;
  oracleText: string | null;
  rarity: string;
  set: string;
  prices: { usd?: string | null } | null;
};

// ---------------------------------------------------------------------------
// Params & report shapes
// ---------------------------------------------------------------------------

/** High-level optimization goal that drives the strategy's scoring. */
export type OptimizationGoal =
  | 'higher-synergy'
  | 'faster-games'
  | 'more-interaction';

export type SwapSuggestion = {
  cut: OptimizationCard;
  add: OptimizationCard;
  reason: string;
  improvementScore: number;
};

export type OptimizationReport = {
  goal: OptimizationGoal;
  swaps: SwapSuggestion[];
  /** Summary of what was evaluated. */
  summary: string;
};

// ---------------------------------------------------------------------------
// Context & strategy type
// ---------------------------------------------------------------------------

export type OptimizationContext = {
  /** Cards currently in the cube. */
  cubeCards: OptimizationCard[];
  /** Pre-filtered pool of candidate additions. */
  candidates: OptimizationCard[];
  goal: OptimizationGoal;
};

/**
 * A cube-optimization strategy function.
 * Returns up to `limit` swap suggestions ordered by improvement score.
 */
export type CubeOptimizationStrategy = (
  ctx: OptimizationContext,
  limit: number,
) => OptimizationReport;

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

export function isLand(c: OptimizationCard): boolean {
  return c.type.toLowerCase().includes('land');
}

export function isCreature(c: OptimizationCard): boolean {
  return c.type.toLowerCase().includes('creature');
}

export function usdPrice(c: OptimizationCard): number {
  const v = c.prices?.usd;
  if (!v) return 0;
  const n = parseFloat(v);
  return isNaN(n) ? 0 : n;
}

export const KEYWORDS = [
  'flying', 'trample', 'haste', 'vigilance', 'lifelink', 'deathtouch',
  'first strike', 'double strike', 'reach', 'hexproof', 'flash', 'menace',
  'draw a card', 'sacrifice', 'exile', 'counter', 'destroy', 'token',
  'graveyard', '+1/+1', 'proliferate', 'scry', 'surveil',
] as const;
