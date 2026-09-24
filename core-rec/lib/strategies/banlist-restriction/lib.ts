/**
 * Shared types and helpers for banlist/restriction-update strategies.
 *
 * A banlist-restriction strategy receives the current cube, a set of cards
 * to ban or restrict, and a candidate pool, then produces a swap plan that
 * removes the flagged cards and fills the gaps in a way that preserves the
 * desired play experience.
 */

// ---------------------------------------------------------------------------
// Card shape
// ---------------------------------------------------------------------------

export type BanlistCard = {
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
// Play-experience goal
// ---------------------------------------------------------------------------

/**
 * Broad description of the experience the cube owner wants to achieve after
 * the banlist update.
 */
export type PlayExperience =
  | 'more-interactive'     // cut oppressive lock pieces; add interaction
  | 'less-swingy'          // cut high-variance bombs; add consistent threats
  | 'faster-games'         // cut slow inevitability cards; add proactive threats
  | 'slower-games'         // cut aggro enablers; add stabilisers and lategame
  | 'balanced';            // generic: just replace the banned card with a role equivalent

// ---------------------------------------------------------------------------
// Context & report shapes
// ---------------------------------------------------------------------------

export type BanlistRestrictionContext = {
  /** Full current cube card pool. */
  cubeCards: BanlistCard[];
  /**
   * Cards to remove from the cube.
   * May include cards not currently in cubeCards — those are silently ignored.
   */
  bannedCards: BanlistCard[];
  /** Pool of candidate replacements. */
  candidates: BanlistCard[];
  goal: PlayExperience;
};

export type BanlistSwap = {
  cut: BanlistCard;
  add: BanlistCard;
  /** Why this replacement aligns with the play-experience goal. */
  reason: string;
  goalAlignmentScore: number;
};

export type BanlistReport = {
  goal: PlayExperience;
  swaps: BanlistSwap[];
  /** Cards flagged for banning that had no suitable replacement found. */
  unresolved: BanlistCard[];
  summary: string;
};

// ---------------------------------------------------------------------------
// Strategy type
// ---------------------------------------------------------------------------

export type BanlistRestrictionStrategy = (
  ctx: BanlistRestrictionContext,
  limit: number,
) => BanlistReport;

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

export function isLand(c: BanlistCard): boolean {
  return c.type.toLowerCase().includes('land');
}

export function isCreature(c: BanlistCard): boolean {
  return c.type.toLowerCase().includes('creature');
}

/**
 * Signals associated with each play-experience goal.
 * Used to score how well a candidate card moves the cube toward that goal.
 */
export const GOAL_SIGNALS: Record<PlayExperience, { want: string[]; avoid: string[] }> = {
  'more-interactive': {
    want:  ['counter', 'destroy', 'exile', 'return', 'discard', 'removal', 'interaction'],
    avoid: ['lock', 'stax', 'emblem', 'can\'t be countered', 'protection from'],
  },
  'less-swingy': {
    want:  ['consistent', 'draw', 'surveil', 'scry', 'enters the battlefield'],
    avoid: ['flip', 'random', 'extra turn', 'annihilator', 'infect', 'poison'],
  },
  'faster-games': {
    want:  ['haste', 'first strike', 'double strike', 'trample', 'prowess', 'attack'],
    avoid: ['defender', 'fog', 'prevent all', 'doesn\'t untap', 'stax'],
  },
  'slower-games': {
    want:  ['wrath', 'sweeper', 'life gain', 'draw a card', 'ramp', 'defender'],
    avoid: ['haste', 'free', 'ritual', 'one drop', 'burn', 'prowess'],
  },
  balanced: {
    want:  [],
    avoid: [],
  },
};
