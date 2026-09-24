/**
 * Shared types and helpers for theme-expansion strategies.
 *
 * A theme-expansion strategy receives an existing cube and a candidate pool,
 * and returns cards that deepen support for a specific mechanic or creature
 * tribe that is already (or is intended to be) present in the cube.
 */

// ---------------------------------------------------------------------------
// Card shape
// ---------------------------------------------------------------------------

export type ThemeCard = {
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
// Params & context
// ---------------------------------------------------------------------------

export type ThemeExpansionContext = {
  /** Cards currently in the cube. */
  cubeCards: ThemeCard[];
  /** Pre-filtered pool of candidate additions. */
  candidates: ThemeCard[];
  /**
   * The mechanic keyword or creature tribe to expand.
   * Examples: "flying", "sacrifice", "Elf", "Zombie", "+1/+1 counter"
   */
  theme: string;
};

// ---------------------------------------------------------------------------
// Strategy type
// ---------------------------------------------------------------------------

/**
 * A theme-expansion strategy function.
 * Returns up to `limit` candidates ordered by theme relevance, then by
 * how well they complement the existing cube cards that share the theme.
 */
export type ThemeExpansionStrategy = (
  ctx: ThemeExpansionContext,
  limit: number,
) => ThemeCard[];

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

export function isLand(c: ThemeCard): boolean {
  return c.type.toLowerCase().includes('land');
}

/**
 * How many times the theme keyword appears in the card's oracle text and
 * type line (case-insensitive).  Returns 0 if the theme is not mentioned.
 */
export function themeHitCount(card: ThemeCard, theme: string): number {
  const haystack = ((card.oracleText ?? '') + ' ' + card.type).toLowerCase();
  const needle   = theme.toLowerCase();
  let count = 0;
  let idx = haystack.indexOf(needle);
  while (idx !== -1) {
    count++;
    idx = haystack.indexOf(needle, idx + 1);
  }
  return count;
}

/**
 * Returns the fraction of cube cards (non-land) that mention the theme,
 * giving a measure of how established the theme is in the cube.
 */
export function themeDensity(cubeCards: ThemeCard[], theme: string): number {
  const nonLands = cubeCards.filter(c => !isLand(c));
  if (!nonLands.length) return 0;
  const hits = nonLands.filter(c => themeHitCount(c, theme) > 0).length;
  return hits / nonLands.length;
}

export function rarityRank(rarity: string): number {
  switch (rarity.toLowerCase()) {
    case 'mythic':   return 4;
    case 'rare':     return 3;
    case 'uncommon': return 2;
    default:         return 1;
  }
}
