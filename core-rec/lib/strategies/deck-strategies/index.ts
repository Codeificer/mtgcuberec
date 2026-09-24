/**
 * AI Deck-Building Strategy Registry
 *
 * Every versioned strategy is registered here. The draft router calls
 * `resolveDeckStrategy(name)` to look up the correct function by the name
 * stored in `DraftParticipant.deckStrategy`.
 *
 * Adding a new strategy
 * ─────────────────────
 * 1. Create `lib/strategies/deck-strategies/<name>.ts` and export a `DeckStrategy`.
 * 2. Import it below and add an entry to `DECK_REGISTRY` with a `meta` field.
 *
 * Versioning convention
 * ─────────────────────
 * Strategy names include a version suffix, e.g. "aggro-v1", "aggro-v2".
 * Each participant row stores the exact version used so historical decks
 * are always reproduced with the same logic.
 */

// Re-export shared types so callers only need one import path.
export type { DraftPoolCard, BuiltDeck, DeckStrategy } from './lib';
export { suggestLands, scoreDeck, rarityRank, isCreature, isLand } from './lib';
export type { StrategyMeta } from '../meta';

import type { DeckStrategy } from './lib';
import type { StrategyMeta } from '../meta';
import { defineMeta } from '../meta';
import { goodstuffV1Strategy } from './goodstuff';
import { aggroV1Strategy } from './aggro';
import { controlV1Strategy } from './control';
import { tempoV1Strategy } from './tempo';
import { midrangeV1Strategy } from './midrange';
import { burnV1Strategy } from './burn';
import { comboV1Strategy } from './combo';
import { rampV1Strategy } from './ramp';
import { reanimatorV1Strategy } from './reanimator';
import { aristocratsV1Strategy } from './aristocrats';
import { stompyV1Strategy } from './stompy';
import { voltronV1Strategy } from './voltron';
import { tribalV1Strategy } from './tribal';
import { pillowFortV1Strategy } from './pillow-fort';
import { superfiendsV1Strategy } from './superfriends';

// ---------------------------------------------------------------------------
// Registry entry
// ---------------------------------------------------------------------------

export type DeckStrategyEntry = {
  /** Stable versioned key stored in the DB. */
  name: string;
  /** Structured metadata for the admin UI and versioning. */
  meta: StrategyMeta;
  fn: DeckStrategy;
};

// ---------------------------------------------------------------------------
// All available strategies
// ---------------------------------------------------------------------------

const DECK_REGISTRY: DeckStrategyEntry[] = [
  {
    name: 'goodstuff-v1',
    meta: defineMeta({ key: 'goodstuff-v1', label: 'Goodstuff', description: 'Picks the highest-rarity, most impactful cards regardless of theme.', strategyType: 'deck', createdAt: '2024-01-01' }),
    fn: goodstuffV1Strategy,
  },
  {
    name: 'aggro-v1',
    meta: defineMeta({ key: 'aggro-v1', label: 'Aggro', description: 'Prioritises low-CMC creatures and spells to win fast.', strategyType: 'deck', createdAt: '2024-01-01' }),
    fn: aggroV1Strategy,
  },
  {
    name: 'control-v1',
    meta: defineMeta({ key: 'control-v1', label: 'Control', description: 'Loads up on removal, counters, and late-game finishers.', strategyType: 'deck', createdAt: '2024-01-01' }),
    fn: controlV1Strategy,
  },
  {
    name: 'tempo-v1',
    meta: defineMeta({ key: 'tempo-v1', label: 'Tempo', description: 'Balances mid-range creatures with cheap interaction.', strategyType: 'deck', createdAt: '2024-01-01' }),
    fn: tempoV1Strategy,
  },
  {
    name: 'midrange-v1',
    meta: defineMeta({ key: 'midrange-v1', label: 'Midrange', description: 'Targets the 3–4 CMC sweet spot with efficient threats and removal.', strategyType: 'deck', createdAt: '2024-01-01' }),
    fn: midrangeV1Strategy,
  },
  {
    name: 'burn-v1',
    meta: defineMeta({ key: 'burn-v1', label: 'Burn', description: 'Cheap direct-damage spells and aggressive creatures — go to the dome fast.', strategyType: 'deck', createdAt: '2024-01-01' }),
    fn: burnV1Strategy,
  },
  {
    name: 'combo-v1',
    meta: defineMeta({ key: 'combo-v1', label: 'Combo', description: 'Assembles a game-winning combination using tutors, draw engines, and mana ramp.', strategyType: 'deck', createdAt: '2024-01-01' }),
    fn: comboV1Strategy,
  },
  {
    name: 'ramp-v1',
    meta: defineMeta({ key: 'ramp-v1', label: 'Ramp', description: 'Accelerates mana to deploy enormous threats ahead of schedule.', strategyType: 'deck', createdAt: '2024-01-01' }),
    fn: rampV1Strategy,
  },
  {
    name: 'reanimator-v1',
    meta: defineMeta({ key: 'reanimator-v1', label: 'Reanimator', description: 'Fills the graveyard and cheats massive creatures into play via recursion.', strategyType: 'deck', createdAt: '2024-01-01' }),
    fn: reanimatorV1Strategy,
  },
  {
    name: 'aristocrats-v1',
    meta: defineMeta({ key: 'aristocrats-v1', label: 'Aristocrats', description: 'Sacrifices and recurs small creatures for incremental life drain.', strategyType: 'deck', createdAt: '2024-01-01' }),
    fn: aristocratsV1Strategy,
  },
  {
    name: 'stompy-v1',
    meta: defineMeta({ key: 'stompy-v1', label: 'Stompy', description: 'Outrageously cheap oversized creatures backed by pump spells — fewest lands possible.', strategyType: 'deck', createdAt: '2024-01-01' }),
    fn: stompyV1Strategy,
  },
  {
    name: 'voltron-v1',
    meta: defineMeta({ key: 'voltron-v1', label: 'Voltron', description: 'Powers up one creature with Auras, Equipment, and pump spells for a lethal swing.', strategyType: 'deck', createdAt: '2024-01-01' }),
    fn: voltronV1Strategy,
  },
  {
    name: 'tribal-v1',
    meta: defineMeta({ key: 'tribal-v1', label: 'Tribal', description: 'Finds the dominant creature type in the pool and maximises tribal synergies.', strategyType: 'deck', createdAt: '2024-01-01' }),
    fn: tribalV1Strategy,
  },
  {
    name: 'pillow-fort-v1',
    meta: defineMeta({ key: 'pillow-fort-v1', label: 'Pillow Fort', description: 'Builds a defensive shell with prison effects and deathtouch blockers, wins late.', strategyType: 'deck', createdAt: '2024-01-01' }),
    fn: pillowFortV1Strategy,
  },
  {
    name: 'superfriends-v1',
    meta: defineMeta({ key: 'superfriends-v1', label: 'Superfriends', description: 'Packs in every planeswalker available, protected by cheap removal and blockers.', strategyType: 'deck', createdAt: '2024-01-01' }),
    fn: superfiendsV1Strategy,
  },
];

// ---------------------------------------------------------------------------
// Lookup helpers
// ---------------------------------------------------------------------------

/** The name written to new AI participant rows unless overridden. */
export const DEFAULT_DECK_STRATEGY = 'goodstuff-v1';

/** Returns all registered strategies (for the UI dropdowns). */
export function listDeckStrategies(): DeckStrategyEntry[] {
  return DECK_REGISTRY;
}

/**
 * Resolve a strategy function by its versioned name.
 * Falls back to `goodstuff-v1` for unknown names so the deck is always built.
 */
export function resolveDeckStrategy(name: string): DeckStrategy {
  return DECK_REGISTRY.find(e => e.name === name)?.fn ?? goodstuffV1Strategy;
}
