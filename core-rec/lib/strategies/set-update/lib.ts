/**
 * Shared types and helpers for set-update strategies.
 *
 * A set-update strategy receives the current cube and a pool of cards from
 * a specific new set, then recommends which newcomers are worth adding and
 * which existing cube cards they could replace.
 */

// ---------------------------------------------------------------------------
// Card shape
// ---------------------------------------------------------------------------

export type SetUpdateCard = {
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

export type SetUpdateContext = {
  /** Cards currently in the cube. */
  cubeCards: SetUpdateCard[];
  /**
   * Cards from the new set to evaluate.
   * The strategy scores each one for cube-fit and returns the top picks
   * along with a suggested cut.
   */
  newSetCards: SetUpdateCard[];
  /**
   * Optional: restrict evaluation to cards from this set code (e.g. "MOM").
   * When omitted, all newSetCards are considered.
   */
  setCode?: string;
};

export type SetUpdatePick = {
  /** The new card being recommended. */
  add: SetUpdateCard;
  /** The existing cube card it would most naturally replace. */
  suggestedCut: SetUpdateCard | null;
  /** How well it fits the cube's existing themes (0–1). */
  fitScore: number;
  reason: string;
};

export type SetUpdateReport = {
  evaluatedCount: number;
  picks: SetUpdatePick[];
  summary: string;
};

// ---------------------------------------------------------------------------
// Strategy type
// ---------------------------------------------------------------------------

/**
 * A set-update strategy function.
 * Returns up to `limit` picks ordered by fit score.
 */
export type SetUpdateStrategy = (
  ctx: SetUpdateContext,
  limit: number,
) => SetUpdateReport;

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

export function isLand(c: SetUpdateCard): boolean {
  return c.type.toLowerCase().includes('land');
}

export function isBasicLand(c: SetUpdateCard): boolean {
  return c.type.toLowerCase().includes('basic land');
}

export function isToken(c: SetUpdateCard): boolean {
  const t = c.type.toLowerCase();
  return t.includes('token') || t.includes('emblem');
}

export function isNonPlayable(c: SetUpdateCard): boolean {
  const t = c.type.toLowerCase();
  return t.includes('art card') || t.includes('card') && t.includes('scheme')
    || t.includes('phenomenon') || t.includes('plane,') || t.includes('plane —')
    || t.includes('vanguard') || t.includes('conspiracy');
}

export function usdPrice(c: SetUpdateCard): number {
  const v = c.prices?.usd;
  if (!v) return 0;
  const n = parseFloat(v);
  return isNaN(n) ? 0 : n;
}

export function rarityRank(rarity: string): number {
  switch (rarity.toLowerCase()) {
    case 'mythic':   return 4;
    case 'rare':     return 3;
    case 'uncommon': return 2;
    default:         return 1;
  }
}

/** Count keyword hits for a given card against a list of signal strings. */
export function keywordHits(card: SetUpdateCard, signals: string[]): number {
  const text = ((card.oracleText ?? '') + ' ' + card.type).toLowerCase();
  return signals.filter(s => text.includes(s)).length;
}
