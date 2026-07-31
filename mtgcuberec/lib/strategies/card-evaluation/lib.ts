/**
 * Shared types and helpers for card-evaluation strategies.
 *
 * Card-evaluation strategies receive a card pool (cube or draft pool) and
 * return per-card assessments: role labels, synergy scores, replacement
 * suggestions, underrated picks, or trap-card warnings.
 */

// ---------------------------------------------------------------------------
// Card shape
// ---------------------------------------------------------------------------

export type EvalCard = {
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
// Role labels
// ---------------------------------------------------------------------------

export type CardRole =
  | 'aggro-threat'
  | 'finisher'
  | 'removal'
  | 'counter'
  | 'draw-engine'
  | 'ramp'
  | 'discard'
  | 'graveyard'
  | 'token-generator'
  | 'anthem'
  | 'combo-piece'
  | 'glue'
  | 'land-fixer'
  | 'utility'
  | 'unknown';

// ---------------------------------------------------------------------------
// Per-card evaluation result
// ---------------------------------------------------------------------------

export type CardEvaluation = {
  card: EvalCard;
  primaryRole: CardRole;
  secondaryRoles: CardRole[];
  /** 0–100 fit score within the given pool context. */
  fitScore: number;
  notes: string;
};

// ---------------------------------------------------------------------------
// Context & strategy type
// ---------------------------------------------------------------------------

export type CardEvaluationContext = {
  /** Cards to evaluate. */
  targets: EvalCard[];
  /** The broader pool to measure against (cube or draft pool). */
  pool: EvalCard[];
};

export type CardEvaluationStrategy = (
  ctx: CardEvaluationContext,
  limit: number,
) => CardEvaluation[];

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

export function isLand(c: EvalCard): boolean {
  return c.type.toLowerCase().includes('land');
}

export function isCreature(c: EvalCard): boolean {
  return c.type.toLowerCase().includes('creature');
}

export function rarityRank(rarity: string): number {
  switch (rarity.toLowerCase()) {
    case 'mythic':   return 4;
    case 'rare':     return 3;
    case 'uncommon': return 2;
    default:         return 1;
  }
}

export const ROLE_SIGNALS: Record<CardRole, string[]> = {
  'aggro-threat':    ['haste', 'first strike', 'double strike', 'prowess', 'unleash'],
  'finisher':        ['trample', 'flying', 'indestructible', 'annihilator', 'infect'],
  'removal':         ['destroy target', 'exile target', '-x/-x', 'deals damage', 'lightning'],
  'counter':         ['counter target', 'counter spell', 'counter a spell'],
  'draw-engine':     ['draw a card', 'draw two', 'draw three', 'scry', 'surveil', 'investigate'],
  'ramp':            ['add', 'search your library for a land', 'put a land'],
  'discard':         ['discard', 'target player discards'],
  'graveyard':       ['graveyard', 'flashback', 'dredge', 'unearth', 'mill'],
  'token-generator': ['create', 'token', 'populate', 'convoke'],
  'anthem':          ['creatures you control get', '+1/+1', 'lord'],
  'combo-piece':     ['untap', 'storm', 'infinite', 'copy', 'tutor', 'search your library'],
  'glue':            ['enters the battlefield', 'whenever', 'triggers'],
  'land-fixer':      ['search your library for a basic land', 'dual', 'fetch'],
  'utility':         ['flash', 'hexproof', 'ward', 'protection'],
  'unknown':         [],
};
