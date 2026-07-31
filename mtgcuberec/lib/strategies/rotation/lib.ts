/**
 * Shared types and helpers for rotation strategies.
 *
 * A rotation strategy receives the current cube, a pool of incoming cards,
 * and a set of cards flagged for removal, then produces a swap plan that
 * replaces outgoing cards while preserving the cube's archetype structure.
 */

// ---------------------------------------------------------------------------
// Card shape
// ---------------------------------------------------------------------------

export type RotationCard = {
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

export type RotationContext = {
  /** Full current cube card pool. */
  cubeCards: RotationCard[];
  /**
   * Cards being rotated out (must be a subset of cubeCards by scryfallId).
   * When empty the strategy selects the stalest/weakest cards automatically.
   */
  outgoing: RotationCard[];
  /** Pool of incoming candidate cards. */
  incoming: RotationCard[];
};

export type RotationSwap = {
  cut: RotationCard;
  add: RotationCard;
  /**
   * How well the incoming card preserves the archetype role of the outgoing
   * card (0–1).
   */
  archetypePreservation: number;
  reason: string;
};

export type RotationReport = {
  swaps: RotationSwap[];
  /**
   * Archetypes that could not find a full replacement for all cut cards —
   * i.e. require manual review.
   */
  gapsDetected: string[];
  summary: string;
};

// ---------------------------------------------------------------------------
// Strategy type
// ---------------------------------------------------------------------------

export type RotationStrategy = (
  ctx: RotationContext,
  limit: number,
) => RotationReport;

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

export function archetypeScore(card: RotationCard, archetype: string): number {
  const signals = ARCHETYPE_SIGNALS[archetype] ?? [];
  const text = ((card.oracleText ?? '') + ' ' + card.type).toLowerCase();
  return signals.filter(s => text.includes(s)).length;
}

export function isLand(c: RotationCard): boolean {
  return c.type.toLowerCase().includes('land');
}
