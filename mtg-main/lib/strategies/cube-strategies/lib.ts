/**
 * Shared types and helpers for cube-building strategies.
 *
 * A cube-building strategy receives a pool of candidate cards (fetched from
 * CardCache using the user-supplied parameters) and returns an ordered
 * selection of up to `targetSize` cards to populate the new cube.
 */

// ---------------------------------------------------------------------------
// Parameter types
// ---------------------------------------------------------------------------

/** User-supplied parameters that constrain the card pool before the strategy runs. */
export type CubeParams = {
  /** Target total card count. */
  targetSize: number;
  /**
   * Colours to include.  Empty = all five colours (plus colourless).
   * Each element is a single WUBRG letter.
   */
  colors: string[];
  /**
   * Maximum single-card USD price (undefined = no cap).
   */
  budgetMax?: number;
  /**
   * CMC upper limit (undefined = no limit).
   */
  cmcMax?: number;
  /**
   * Rarity distribution hint: 'any' | 'no-mythic' | 'no-rare' | 'common-uncommon'.
   */
  rarityFilter: 'any' | 'no-mythic' | 'no-rare' | 'common-uncommon';
  /**
   * Optional free-text theme applied as an oracle-text keyword search
   * (e.g. "flying", "graveyard", "+1/+1 counter").
   */
  themeKeyword?: string;
  /**
   * One or more creature subtypes for the tribal strategy.
   * Each tribe gets an equal share of the non-land slots.
   */
  tribalTypes?: string[];
  /**
   * How many slots to fill with high-rarity staples after the primary
   * strategy selection, to pad the cube to targetSize.
   * 0 = disabled.
   */
  staplesCount?: number;
};

// ---------------------------------------------------------------------------
// Card shape passed into strategies
// ---------------------------------------------------------------------------

/** Subset of CardCache fields used by all cube strategies. */
export type CandidateCard = {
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
  prices: { usd?: string | null } | null;
};

// ---------------------------------------------------------------------------
// Strategy type
// ---------------------------------------------------------------------------

/**
 * A cube-building strategy function.
 * Receives the filtered candidate pool and the original params.
 * Returns cards in the desired order; the router slices to `targetSize`.
 */
export type CubeStrategy = (
  candidates: CandidateCard[],
  params: CubeParams,
) => CandidateCard[];

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

export function rarityRank(rarity: string): number {
  switch (rarity.toLowerCase()) {
    case 'mythic':   return 4;
    case 'rare':     return 3;
    case 'uncommon': return 2;
    case 'common':   return 1;
    default:         return 0;
  }
}

export function isLand(card: CandidateCard): boolean {
  return card.type.toLowerCase().includes('land');
}

export function isCreature(card: CandidateCard): boolean {
  return card.type.toLowerCase().includes('creature');
}

export function cmcBucket(cmc: number): number {
  if (cmc <= 1) return 0;
  if (cmc <= 2) return 1;
  if (cmc <= 3) return 2;
  if (cmc <= 4) return 3;
  return 4;
}

/** Shuffle with a seeded-ish pseudo-random (good enough for generation). */
export function shuffle<T>(arr: T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
