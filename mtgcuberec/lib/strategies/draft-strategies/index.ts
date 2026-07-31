/**
 * AI Strategy Registry
 *
 * Every versioned strategy is registered here.  The draft router calls
 * `resolveAIStrategy(name)` to look up the correct function by the name
 * stored in `DraftParticipant.aiStrategy`.
 *
 * Adding a new strategy
 * ─────────────────────
 * 1. Create `lib/strategies/draft-strategies/<name>.ts` and export an `AIStrategy`.
 * 2. Import it below and add an entry to `REGISTRY` with a `meta` field.
 * 3. (Optional) set it as the default AI strategy by updating `DEFAULT_AI_STRATEGY`.
 *
 * Versioning convention
 * ─────────────────────
 * Strategy names include a version suffix, e.g. "greedy-v1", "greedy-v2".
 * Each participant row stores the exact version used, so historical drafts
 * always replay with the same logic.
 */

import type { AIStrategy } from '../engine';
import type { StrategyMeta } from '../meta';
import { defineMeta } from '../meta';

import { randomV1Strategy } from './random';
import { greedyV1Strategy } from './greedy';
import { synergyV1Strategy } from './synergy';
import { aggroV1Strategy } from './aggro';
import { controlV1Strategy } from './control';
import { comboV1Strategy } from './combo';
import { burnV1Strategy } from './burn';
import { midrangeV1Strategy } from './midrange';
import { tempoV1Strategy } from './tempo';
import { rampV1Strategy } from './ramp';
import { reanimatorV1Strategy } from './reanimator';
import { stompyV1Strategy } from './stompy';
import { tribalV1Strategy } from './tribal';
import { voltronV1Strategy } from './voltron';
import { aristocratsV1Strategy } from './aristocrats';
import { pillowFortV1Strategy } from './pillow-fort';
import { superfriendsV1Strategy } from './superfriends';

// ---------------------------------------------------------------------------
// Registry entry
// ---------------------------------------------------------------------------

export type StrategyEntry = {
  /** Stable versioned key stored in the DB. */
  name: string;
  /** Structured metadata for the admin UI and versioning. */
  meta: StrategyMeta;
  fn: AIStrategy;
};

// ---------------------------------------------------------------------------
// All available strategies
// ---------------------------------------------------------------------------

const REGISTRY: StrategyEntry[] = [
  // ── Generic strategies ────────────────────────────────────────────────────
  {
    name: 'random-v1',
    meta: defineMeta({ key: 'random-v1', label: 'Random', description: 'Picks cards at random — pure chaos.', strategyType: 'draft', createdAt: '2024-01-01' }),
    fn: randomV1Strategy,
  },
  {
    name: 'greedy-v1',
    meta: defineMeta({ key: 'greedy-v1', label: 'Greedy', description: 'Always picks the highest-rarity, most impactful cards regardless of theme.', strategyType: 'draft', createdAt: '2024-01-01' }),
    fn: greedyV1Strategy,
  },
  {
    name: 'synergy-v1',
    meta: defineMeta({ key: 'synergy-v1', label: 'Synergy', description: 'Greedy base plus colour/type affinity bonuses from the drafted pool.', strategyType: 'draft', createdAt: '2024-01-01' }),
    fn: synergyV1Strategy,
  },

  // ── Archetype-aligned strategies ─────────────────────────────────────────
  {
    name: 'aggro-v1',
    meta: defineMeta({ key: 'aggro-v1', label: 'Aggro', description: 'Drafts cheap aggressive creatures and pump spells to overwhelm early.', strategyType: 'draft', createdAt: '2024-01-01' }),
    fn: aggroV1Strategy,
  },
  {
    name: 'burn-v1',
    meta: defineMeta({ key: 'burn-v1', label: 'Burn', description: 'Drafts direct-damage spells and hasty creatures — races to deal 20 fast.', strategyType: 'draft', createdAt: '2024-01-01' }),
    fn: burnV1Strategy,
  },
  {
    name: 'control-v1',
    meta: defineMeta({ key: 'control-v1', label: 'Control', description: 'Drafts removal, counterspells, card draw, and late-game finishers.', strategyType: 'draft', createdAt: '2024-01-01' }),
    fn: controlV1Strategy,
  },
  {
    name: 'combo-v1',
    meta: defineMeta({ key: 'combo-v1', label: 'Combo', description: 'Drafts tutors, draw engines, and mana accelerants to assemble a combo.', strategyType: 'draft', createdAt: '2024-01-01' }),
    fn: comboV1Strategy,
  },
  {
    name: 'midrange-v1',
    meta: defineMeta({ key: 'midrange-v1', label: 'Midrange', description: 'Drafts efficient 3–4 CMC threats backed by removal and card advantage.', strategyType: 'draft', createdAt: '2024-01-01' }),
    fn: midrangeV1Strategy,
  },
  {
    name: 'tempo-v1',
    meta: defineMeta({ key: 'tempo-v1', label: 'Tempo', description: 'Drafts 2–3 CMC threats with bounce/counter interaction to stay ahead.', strategyType: 'draft', createdAt: '2024-01-01' }),
    fn: tempoV1Strategy,
  },
  {
    name: 'ramp-v1',
    meta: defineMeta({ key: 'ramp-v1', label: 'Ramp', description: 'Drafts land-search spells and mana accelerants, then slams massive finishers.', strategyType: 'draft', createdAt: '2024-01-01' }),
    fn: rampV1Strategy,
  },
  {
    name: 'reanimator-v1',
    meta: defineMeta({ key: 'reanimator-v1', label: 'Reanimator', description: 'Drafts discard outlets, self-mill, and reanimation spells plus huge targets.', strategyType: 'draft', createdAt: '2024-01-01' }),
    fn: reanimatorV1Strategy,
  },
  {
    name: 'stompy-v1',
    meta: defineMeta({ key: 'stompy-v1', label: 'Stompy', description: 'Drafts cheap oversized creatures and pump spells — curve tops at 3.', strategyType: 'draft', createdAt: '2024-01-01' }),
    fn: stompyV1Strategy,
  },
  {
    name: 'tribal-v1',
    meta: defineMeta({ key: 'tribal-v1', label: 'Tribal', description: 'Commits to the most common creature type in the pool and drafts lords/anthems.', strategyType: 'draft', createdAt: '2024-01-01' }),
    fn: tribalV1Strategy,
  },
  {
    name: 'voltron-v1',
    meta: defineMeta({ key: 'voltron-v1', label: 'Voltron', description: 'Drafts Auras, Equipment, and a single evasive/protected creature to suit up.', strategyType: 'draft', createdAt: '2024-01-01' }),
    fn: voltronV1Strategy,
  },
  {
    name: 'aristocrats-v1',
    meta: defineMeta({ key: 'aristocrats-v1', label: 'Aristocrats', description: 'Drafts sacrifice outlets, death triggers, token producers, and recursive creatures.', strategyType: 'draft', createdAt: '2024-01-01' }),
    fn: aristocratsV1Strategy,
  },
  {
    name: 'pillow-fort-v1',
    meta: defineMeta({ key: 'pillow-fort-v1', label: 'Pillow Fort', description: 'Drafts tax effects, prison enchantments, and deathtouch blockers to deter attacks.', strategyType: 'draft', createdAt: '2024-01-01' }),
    fn: pillowFortV1Strategy,
  },
  {
    name: 'superfriends-v1',
    meta: defineMeta({ key: 'superfriends-v1', label: 'Superfriends', description: 'Always takes a planeswalker — backs them with proliferate and cheap removal.', strategyType: 'draft', createdAt: '2024-01-01' }),
    fn: superfriendsV1Strategy,
  },
];

// Legacy alias — the old "random" string maps to the same behaviour as random-v1.
const LEGACY_ALIASES: Record<string, string> = {
  random: 'random-v1',
};

// ---------------------------------------------------------------------------
// Lookup helpers
// ---------------------------------------------------------------------------

/** The name written to new AI participant rows unless overridden. */
export const DEFAULT_AI_STRATEGY = 'synergy-v1';

/** Returns all registered strategies (useful for admin / draft-creation UI). */
export function listStrategies(): StrategyEntry[] {
  return REGISTRY;
}

/**
 * Resolve a strategy function by its versioned name.
 *
 * Falls back to `random-v1` for unknown names so the draft always makes
 * forward progress (spec §22).
 */
export function resolveAIStrategy(name: string): AIStrategy {
  const canonical = LEGACY_ALIASES[name] ?? name;
  return REGISTRY.find(e => e.name === canonical)?.fn ?? randomV1Strategy;
}
