/**
 * Shared types and helpers for deck-advisor strategies.
 *
 * Deck-advisor strategies operate on an already-drafted card pool and return
 * recommendations that improve an existing deck list: optimising the mana
 * base, smoothing the curve, building a sideboard, making final cuts, or
 * evaluating a colour splash.
 */

// ---------------------------------------------------------------------------
// Card shapes
// ---------------------------------------------------------------------------

export type AdvisorCard = {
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
// Context passed to every deck-advisor strategy
// ---------------------------------------------------------------------------

export type DeckAdvisorContext = {
  /** Current mainboard cards (non-land). */
  mainboard: AdvisorCard[];
  /** Current lands in the deck. */
  lands: AdvisorCard[];
  /** Cards in hand but not yet in the deck (sideboard / draft leftovers). */
  available: AdvisorCard[];
  /** Target mainboard size, not counting lands (default 23). */
  targetMainSize?: number;
  /** Total land slots (default 17). */
  targetLandSlots?: number;
};

// ---------------------------------------------------------------------------
// Report shapes
// ---------------------------------------------------------------------------

export type CutAddPair = {
  cut: AdvisorCard | null;
  add: AdvisorCard | null;
  reason: string;
};

export type DeckAdvisorReport = {
  /** Short title for the advice category. */
  title: string;
  /** Human-readable summary of findings. */
  summary: string;
  /** Ordered list of specific swap or action recommendations. */
  recommendations: CutAddPair[];
  /** Optional score improvement estimate (0–100 delta). */
  scoreDelta?: number;
};

// ---------------------------------------------------------------------------
// Strategy type
// ---------------------------------------------------------------------------

export type DeckAdvisorStrategy = (
  ctx: DeckAdvisorContext,
  limit: number,
) => DeckAdvisorReport;

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

export function isLand(c: AdvisorCard): boolean {
  return c.type.toLowerCase().includes('land');
}

export function isCreature(c: AdvisorCard): boolean {
  return c.type.toLowerCase().includes('creature');
}

export function isInstant(c: AdvisorCard): boolean {
  return c.type.toLowerCase().includes('instant');
}

export function isSorcery(c: AdvisorCard): boolean {
  return c.type.toLowerCase().includes('sorcery');
}

export function rarityRank(rarity: string): number {
  switch (rarity.toLowerCase()) {
    case 'mythic':   return 4;
    case 'rare':     return 3;
    case 'uncommon': return 2;
    default:         return 1;
  }
}

export function cmcBucket(cmc: number): number {
  if (cmc <= 1) return 0;
  if (cmc <= 2) return 1;
  if (cmc <= 3) return 2;
  if (cmc <= 4) return 3;
  return 4;
}

/** Count coloured pips of a single colour in a Scryfall mana cost string. */
export function pipCount(manaCost: string | null, colour: string): number {
  if (!manaCost) return 0;
  const tokens = manaCost.match(/\{[^}]+\}/g) ?? [];
  let count = 0;
  for (const tok of tokens) {
    const inner = tok.slice(1, -1);
    if (inner === colour) count++;
    else if (inner.includes('/') && inner.split('/').includes(colour)) count += 0.5;
  }
  return count;
}

/** Aggregate coloured pip totals across a list of cards. */
export function aggregatePips(cards: AdvisorCard[]): Map<string, number> {
  const pips = new Map<string, number>();
  const COLOURS = ['W', 'U', 'B', 'R', 'G'];
  for (const c of cards) {
    for (const col of COLOURS) {
      const p = pipCount(c.manaCost, col);
      if (p > 0) pips.set(col, (pips.get(col) ?? 0) + p);
    }
  }
  return pips;
}
