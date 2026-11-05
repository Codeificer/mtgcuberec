/**
 * Shared types and pure helpers for replacement strategies.
 *
 * A replacement strategy receives a ReplacementContext (the target card being
 * replaced, the cube's existing card pool, and a pre-filtered candidate pool)
 * and returns an ordered list of up to `limit` replacement suggestions.
 *
 * Adding a new strategy
 * ─────────────────────
 * 1. Create `lib/strategies/replacement-strategies/<name>.ts` and export a
 *    `ReplacementStrategy`.
 * 2. Import it in `index.ts` and add an entry to `REPLACEMENT_REGISTRY`.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/**
 * Minimal card shape passed to every replacement strategy.
 * Sourced from CardCache rows, so all fields are already normalised.
 */
export type ReplacementCard = {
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
  imageUrl: string | null;
  previewImageUrl: string | null;
  prices: { usd?: string | null } | null;
};

/**
 * Everything a replacement strategy needs to produce suggestions.
 */
export type ReplacementContext = {
  /** The cube card being considered for replacement. */
  target: ReplacementCard;
  /**
   * All current cards in the cube (excluding the target).
   * Used by synergy strategies to model the cube's identity.
   */
  cubeCards: ReplacementCard[];
  /**
   * Pre-filtered pool of candidate replacement cards.
   * Strategies must not modify this array in place.
   */
  candidates: ReplacementCard[];
};

/**
 * A replacement strategy function.
 * Receives context and returns up to `limit` candidates in scored order.
 */
export type ReplacementStrategy = (
  ctx: ReplacementContext,
  limit: number,
) => ReplacementCard[];

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

/** True if the type line contains "land". */
export function isLand(c: ReplacementCard): boolean {
  return c.type.toLowerCase().includes('land');
}

/** True if the type line contains "creature". */
export function isCreature(c: ReplacementCard): boolean {
  return c.type.toLowerCase().includes('creature');
}

/** Rarity → numeric rank for ordering: common=1, uncommon=2, rare=3, mythic=4. */
export function rarityRank(rarity: string): number {
  switch (rarity.toLowerCase()) {
    case 'mythic':   return 4;
    case 'special':
    case 'bonus':
    case 'rare':     return 3;
    case 'uncommon': return 2;
    default:         return 1;
  }
}

/** USD price as a float, or Infinity when unpriceable. */
export function usdPrice(c: ReplacementCard): number {
  const v = c.prices?.usd;
  if (!v) return Infinity;
  const n = parseFloat(v);
  return isNaN(n) ? Infinity : n;
}

/**
 * Count how many oracle-text keywords the candidate shares with the target.
 * A rough role-similarity signal.
 */
const KEYWORDS = [
  'flying', 'trample', 'haste', 'vigilance', 'lifelink', 'deathtouch',
  'first strike', 'double strike', 'reach', 'hexproof', 'flash', 'menace',
  'ward', 'draw a card', 'sacrifice', 'exile', 'graveyard', 'counter',
  'destroy', 'discard', 'add {', '+1/+1', 'token', 'proliferate', 'scry', 'surveil',
] as const;

export function sharedKeywords(a: ReplacementCard, b: ReplacementCard): number {
  const aText = (a.oracleText ?? '').toLowerCase();
  const bText = (b.oracleText ?? '').toLowerCase();
  return KEYWORDS.filter(kw => aText.includes(kw) && bText.includes(kw)).length;
}

/**
 * Count shared creature subtypes (e.g. "Elf", "Zombie") between two cards.
 */
export function sharedSubtypes(a: ReplacementCard, b: ReplacementCard): number {
  const subs = (card: ReplacementCard) =>
    new Set((card.type.split(' — ')[1] ?? '').split(' ').map(s => s.trim().toLowerCase()).filter(Boolean));
  const aSet = subs(a);
  const bSet = subs(b);
  return [...aSet].filter(s => bSet.has(s)).length;
}

/**
 * 0–1 signal: how well the candidate's colour identity fits within the
 * colour distribution of the cube.
 */
export function cubeColorFit(c: ReplacementCard, cubeCards: ReplacementCard[]): number {
  if (!cubeCards.length) return 0;
  const cubeColors = new Set(cubeCards.flatMap(card => card.colorIdentity));
  if (!c.colorIdentity.length) return 1; // colourless fits everywhere
  const fits = c.colorIdentity.filter(col => cubeColors.has(col)).length;
  return fits / c.colorIdentity.length;
}
