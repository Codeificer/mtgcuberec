/**
 * Shared types and helpers for meta-adaptation strategies.
 *
 * A meta-adaptation strategy receives draft-history data — which archetypes
 * were drafted and how well they performed — and recommends swaps that
 * strengthen under-performing archetypes and optionally trim over-performing
 * ones to restore balance.
 */

// ---------------------------------------------------------------------------
// Card shape
// ---------------------------------------------------------------------------

export type MetaCard = {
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
// Draft history input
// ---------------------------------------------------------------------------

/**
 * Performance data for a single archetype across one or more drafts.
 */
export type ArchetypePerformance = {
  /** Archetype name, e.g. "aggro", "reanimator". */
  archetype: string;
  /**
   * Number of drafters who attempted the archetype vs total drafters.
   * Low pickRate → the archetype wasn't visible/supported.
   */
  pickRate: number;
  /**
   * Average final record for decks of this archetype (0–1 win-rate equivalent).
   * Low winRate → the archetype is under-powered.
   */
  winRate: number;
  /** Number of drafts included in this sample. */
  sampleSize: number;
};

// ---------------------------------------------------------------------------
// Context & report shapes
// ---------------------------------------------------------------------------

export type MetaAdaptationContext = {
  /** Cards currently in the cube. */
  cubeCards: MetaCard[];
  /** Pool of candidate replacements. */
  candidates: MetaCard[];
  /** Per-archetype performance history. */
  performance: ArchetypePerformance[];
  /**
   * Win-rate threshold below which an archetype is considered "weak".
   * Defaults to 0.40 if omitted.
   */
  weakThreshold?: number;
  /**
   * Win-rate threshold above which an archetype is considered "dominant".
   * Defaults to 0.60 if omitted.
   */
  dominantThreshold?: number;
};

export type MetaSwap = {
  cut: MetaCard;
  add: MetaCard;
  /** Which archetype this swap targets. */
  targetArchetype: string;
  /** 'strengthen' | 'trim' */
  direction: 'strengthen' | 'trim';
  reason: string;
};

export type MetaAdaptationReport = {
  weakArchetypes: string[];
  dominantArchetypes: string[];
  swaps: MetaSwap[];
  summary: string;
};

// ---------------------------------------------------------------------------
// Strategy type
// ---------------------------------------------------------------------------

export type MetaAdaptationStrategy = (
  ctx: MetaAdaptationContext,
  limit: number,
) => MetaAdaptationReport;

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

export const ARCHETYPE_SIGNALS: Record<string, string[]> = {
  reanimator:  ['graveyard', 'return', 'unearth', 'flashback', 'dredge', 'mill', 'discard'],
  storm:       ['storm', 'copy', 'mana', 'draw a card', 'ritual'],
  aristocrats: ['sacrifice', 'dies', 'token', 'whenever a creature', 'drain'],
  tokens:      ['token', 'populate', 'create', 'anthem', '+1/+1 counter'],
  aggro:       ['haste', 'first strike', 'double strike', 'trample', 'attack'],
  control:     ['counter', 'destroy', 'exile', 'draw a card', 'wrath'],
  combo:       ['tutor', 'search', 'untap', 'extra turn', 'copy'],
  midrange:    ['enters the battlefield', 'planeswalker'],
  ramp:        ['add', 'mana', 'search your library for a land'],
  tempo:       ['flash', 'return', 'bounce', 'tap', 'flying'],
};

export function archetypeScore(card: MetaCard, archetype: string): number {
  const signals = ARCHETYPE_SIGNALS[archetype] ?? [];
  const text = ((card.oracleText ?? '') + ' ' + card.type).toLowerCase();
  return signals.filter(s => text.includes(s)).length;
}

export function isLand(c: MetaCard): boolean {
  return c.type.toLowerCase().includes('land');
}
