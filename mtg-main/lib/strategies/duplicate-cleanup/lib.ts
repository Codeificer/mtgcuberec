/**
 * Shared types and helpers for duplicate-cleanup strategies.
 *
 * A duplicate-cleanup strategy receives the current cube and identifies
 * cards with redundant effects or overcrowded archetype roles, then
 * recommends which copies to cut (and optionally what to add instead).
 */

// ---------------------------------------------------------------------------
// Card shape
// ---------------------------------------------------------------------------

export type CleanupCard = {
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
// Redundancy types
// ---------------------------------------------------------------------------

/**
 * The reason a card was flagged for potential removal.
 */
export type RedundancyReason =
  | 'effect-duplicate'      // near-identical oracle-text effect exists elsewhere
  | 'archetype-overload'    // the archetype already has too many similar roleplayers
  | 'role-overlap'          // same CMC + same type + largely same keywords
  | 'strictly-worse';       // another card in the cube does everything this does, better

// ---------------------------------------------------------------------------
// Context & report shapes
// ---------------------------------------------------------------------------

export type DuplicateCleanupContext = {
  /** Full current cube card pool. */
  cubeCards: CleanupCard[];
  /**
   * Pool of fresh candidates to suggest as replacements for cut slots.
   * May be empty — the strategy will still surface cuts without replacements.
   */
  candidates: CleanupCard[];
  /**
   * Maximum number of cards allowed per archetype role before the strategy
   * considers extras as overcrowded.  Defaults to 6 if omitted.
   */
  maxPerRole?: number;
};

export type DuplicateFlag = {
  card: CleanupCard;
  reason: RedundancyReason;
  /** The card(s) it overlaps with. */
  overlapsWith: CleanupCard[];
  /** 0–1: how severe the redundancy is. */
  severity: number;
  /** Suggested replacement from candidates, if any. */
  suggestedAdd: CleanupCard | null;
};

export type DuplicateCleanupReport = {
  flaggedCount: number;
  flags: DuplicateFlag[];
  summary: string;
};

// ---------------------------------------------------------------------------
// Strategy type
// ---------------------------------------------------------------------------

export type DuplicateCleanupStrategy = (
  ctx: DuplicateCleanupContext,
  limit: number,
) => DuplicateCleanupReport;

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

export const ROLE_KEYWORDS = [
  'flying', 'trample', 'haste', 'vigilance', 'lifelink', 'deathtouch',
  'first strike', 'double strike', 'reach', 'hexproof', 'flash', 'menace',
  'draw a card', 'sacrifice', 'exile', 'counter', 'destroy', 'token',
  'graveyard', '+1/+1', 'proliferate', 'scry', 'surveil',
] as const;

export function isLand(c: CleanupCard): boolean {
  return c.type.toLowerCase().includes('land');
}

export function isCreature(c: CleanupCard): boolean {
  return c.type.toLowerCase().includes('creature');
}

/** Bitmask-style keyword fingerprint for fast similarity checks. */
export function keywordFingerprint(card: CleanupCard): Set<string> {
  const text = ((card.oracleText ?? '') + ' ' + card.type).toLowerCase();
  return new Set(ROLE_KEYWORDS.filter(kw => text.includes(kw)));
}

/** Jaccard similarity between two keyword fingerprints. */
export function keywordSimilarity(a: Set<string>, b: Set<string>): number {
  if (!a.size && !b.size) return 1;
  const intersection = [...a].filter(k => b.has(k)).length;
  const union = new Set([...a, ...b]).size;
  return intersection / union;
}
