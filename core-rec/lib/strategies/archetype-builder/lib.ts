/**
 * Shared types and helpers for archetype-builder strategies.
 *
 * An archetype-builder strategy receives an existing cube and a candidate
 * pool, and returns a set of cards that strengthens (or bootstraps) a
 * specific draft archetype within the cube.
 */

// ---------------------------------------------------------------------------
// Card shape
// ---------------------------------------------------------------------------

export type ArchetypeCard = {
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

/**
 * Named archetypes the strategy can target.
 * Each value maps to a set of oracle-text and type-line signals.
 */
export type ArchetypeName =
  | 'reanimator'
  | 'storm'
  | 'aristocrats'
  | 'tokens'
  | 'aggro'
  | 'control'
  | 'combo'
  | 'midrange'
  | 'ramp'
  | 'tempo';

export type ArchetypeContext = {
  /** Cards currently in the cube. */
  cubeCards: ArchetypeCard[];
  /** Pre-filtered pool of candidate additions. */
  candidates: ArchetypeCard[];
  /** The archetype to build or strengthen. */
  archetype: ArchetypeName;
};

// ---------------------------------------------------------------------------
// Strategy type
// ---------------------------------------------------------------------------

/**
 * An archetype-builder strategy function.
 * Returns up to `limit` cards from the candidate pool ordered by how
 * strongly they support the target archetype.
 */
export type ArchetypeBuilderStrategy = (
  ctx: ArchetypeContext,
  limit: number,
) => ArchetypeCard[];

// ---------------------------------------------------------------------------
// Archetype signal definitions
// ---------------------------------------------------------------------------

/** Oracle-text and type signals for each archetype. */
export const ARCHETYPE_SIGNALS: Record<ArchetypeName, string[]> = {
  reanimator:  ['graveyard', 'return', 'reanimate', 'unearth', 'flashback', 'delve', 'dredge', 'mill', 'discard'],
  storm:       ['storm', 'copy', 'instant', 'sorcery', 'mana', 'draw a card', 'cantrip', 'ritual'],
  aristocrats: ['sacrifice', 'dies', 'death trigger', 'token', 'blood artist', 'drain', 'lifelink', 'whenever a creature'],
  tokens:      ['token', 'populate', 'convoke', 'create', 'anthem', 'go wide', '+1/+1 counter'],
  aggro:       ['haste', 'first strike', 'double strike', 'trample', 'prowess', 'equipment', 'attack'],
  control:     ['counter', 'destroy', 'exile', 'draw a card', 'wrath', 'sweep', 'lock', 'stax'],
  combo:       ['infinite', 'tutor', 'search', 'untap', 'extra turn', 'copy', 'loop'],
  midrange:    ['enters the battlefield', 'value', 'resilient', 'threat', 'planeswalker'],
  ramp:        ['add', 'mana', 'land', 'search your library for a land', 'ramp', 'accelerate'],
  tempo:       ['flash', 'return', 'bounce', 'tap', 'flying', 'evasion', 'cheap', 'cantrip'],
};

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

export function isLand(c: ArchetypeCard): boolean {
  return c.type.toLowerCase().includes('land');
}

export function oracleMatches(card: ArchetypeCard, signals: string[]): number {
  const text = (card.oracleText ?? '').toLowerCase() + ' ' + card.type.toLowerCase();
  return signals.filter(sig => text.includes(sig)).length;
}

export function rarityRank(rarity: string): number {
  switch (rarity.toLowerCase()) {
    case 'mythic':   return 4;
    case 'rare':     return 3;
    case 'uncommon': return 2;
    default:         return 1;
  }
}
