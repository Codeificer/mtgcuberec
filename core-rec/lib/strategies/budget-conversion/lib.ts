/**
 * Shared types and helpers for budget-conversion strategies.
 *
 * A budget-conversion strategy receives an existing cube, a budget target,
 * and a candidate pool, then returns swap suggestions that replace expensive
 * cards while preserving the cube's gameplay patterns as closely as possible.
 */

// ---------------------------------------------------------------------------
// Card shape
// ---------------------------------------------------------------------------

export type BudgetCard = {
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
// Context & report shapes
// ---------------------------------------------------------------------------

export type BudgetConversionContext = {
  /** Cards currently in the cube. */
  cubeCards: BudgetCard[];
  /** Pre-filtered pool of candidate replacements. */
  candidates: BudgetCard[];
  /**
   * Maximum per-card USD price allowed after conversion.
   * Cards below this threshold are not touched.
   */
  maxPriceUsd: number;
  /**
   * When true, prefer replacing a card with the cheapest printing of the
   * same card before looking for functional equivalents.
   */
  preferSameCard?: boolean;
};

export type BudgetSwap = {
  cut: BudgetCard;
  add: BudgetCard;
  /** USD saved by this swap. */
  savings: number;
  /** 0–1: how well the replacement preserves the original's gameplay role. */
  roleSimilarity: number;
  reason: string;
};

export type BudgetConversionReport = {
  totalSavings: number;
  swaps: BudgetSwap[];
  summary: string;
};

// ---------------------------------------------------------------------------
// Strategy type
// ---------------------------------------------------------------------------

export type BudgetConversionStrategy = (
  ctx: BudgetConversionContext,
  limit: number,
) => BudgetConversionReport;

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

export function usdPrice(c: BudgetCard): number {
  const v = c.prices?.usd;
  if (!v) return 0;
  const n = parseFloat(v);
  return isNaN(n) ? 0 : n;
}

export function isLand(c: BudgetCard): boolean {
  return c.type.toLowerCase().includes('land');
}

export function isCreature(c: BudgetCard): boolean {
  return c.type.toLowerCase().includes('creature');
}

const KEYWORDS = [
  'flying', 'trample', 'haste', 'vigilance', 'lifelink', 'deathtouch',
  'first strike', 'double strike', 'reach', 'hexproof', 'flash', 'menace',
  'draw a card', 'sacrifice', 'exile', 'counter', 'destroy', 'token',
  'graveyard', '+1/+1', 'proliferate', 'scry', 'surveil',
] as const;

/** 0–1 role-similarity score based on keyword and type overlap. */
export function roleSimilarity(a: BudgetCard, b: BudgetCard): number {
  const aText = (a.oracleText ?? '').toLowerCase();
  const bText = (b.oracleText ?? '').toLowerCase();
  const kwHits = KEYWORDS.filter(kw => aText.includes(kw) && bText.includes(kw)).length;

  const aIsCreature = isCreature(a);
  const bIsCreature = isCreature(b);
  const typePenalty = aIsCreature !== bIsCreature ? -0.3 : 0;

  const cmcDiff = Math.abs(a.cmc - b.cmc);
  const cmcScore = Math.max(0, 1 - cmcDiff * 0.2);

  const kwScore = Math.min(1, kwHits / 3);
  return Math.max(0, (kwScore * 0.5 + cmcScore * 0.3 + 0.2) + typePenalty);
}
