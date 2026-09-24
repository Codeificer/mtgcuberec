/**
 * lib/games/index.ts
 *
 * Shared types, constants, and helpers used across all cube community game
 * types. Import game-specific logic from each game's own module:
 *
 *   import { scaffold } from '@/lib/games/build-around-me'
 *   import { scaffold } from '@/lib/games/cut-one'
 *   import { scaffold } from '@/lib/games/cube-council'
 *   import { scaffold } from '@/lib/games/whats-the-deck'
 *   import { scaffold } from '@/lib/games/mystery-card'
 *   import { scaffold } from '@/lib/games/pick-pass-cut'
 *   import { scaffold } from '@/lib/games/name-that-archetype'
 *   import { scaffold } from '@/lib/games/the-wheel'
 *   import { scaffold } from '@/lib/games/one-has-to-go'
 *   import { scaffold } from '@/lib/games/whats-missing'
 *   import { scaffold } from '@/lib/games/finish-the-pack'
 *   import { scaffold } from '@/lib/games/who-wants-this-card'
 *   import { scaffold } from '@/lib/games/build-the-p1p1-pack'
 *   import { scaffold } from '@/lib/games/guess-the-pick-number'
 */

// ── Canonical game type enum ──────────────────────────────────────────────────

export type GameType =
  | 'BUILD_AROUND_ME'
  | 'CUT_ONE'
  | 'CUBE_COUNCIL'
  | 'WHATS_THE_DECK'
  | 'MYSTERY_CARD'
  | 'PICK_PASS_CUT'
  | 'NAME_THAT_ARCHETYPE'
  | 'THE_WHEEL'
  | 'ONE_HAS_TO_GO'
  | 'WHATS_MISSING'
  | 'FINISH_THE_PACK'
  | 'WHO_WANTS_THIS_CARD'
  | 'BUILD_THE_P1P1_PACK'
  | 'GUESS_THE_PICK_NUMBER';

// ── Card snapshot shared by all games ────────────────────────────────────────

/** Minimal card data stored inside game.data (a JSON blob). */
export interface CardSnapshot {
  scryfallId: string;
  name: string;
  imageUrl?: string | null;
  manaCost?: string | null;
  type?: string | null;
  rarity?: string | null;
}

/** Convert a raw CubeCard record (from Prisma / tRPC) to a CardSnapshot. */
export function toSnapshot(card: any): CardSnapshot {
  return {
    scryfallId: card.scryfallId,
    name: card.name,
    imageUrl: card.imageUrl ?? null,
    manaCost: card.manaCost ?? null,
    type: card.type ?? null,
    rarity: card.rarity ?? null,
  };
}

// ── Random sampling helper ────────────────────────────────────────────────────

/**
 * Shuffle `pool` and return up to `count` items.
 * Returns the full pool if it has fewer items than requested.
 */
export function sampleCards(pool: any[], count: number): any[] {
  return [...pool].sort(() => 0.5 - Math.random()).slice(0, count);
}

// ── Per-game scaffold configuration ──────────────────────────────────────────

/**
 * Describes the card-selection rules for a single "slot" within a game.
 *
 * Build Around Me has two slots: the featured card and the supporting pool.
 * All other games have a single flat slot.
 */
export interface SlotConfig {
  /** Unique key within this game (used as the data field name, e.g. "poolCards") */
  key: string;
  /** Human-readable label shown in the picker UI */
  label: string;
  /** Minimum cards that must be selected before the game can be posted */
  min: number;
  /** Maximum cards allowed in this slot */
  max: number;
  /** How many cards are auto-selected when "Pick Randomly" is pressed */
  defaultCount: number;
  /** If true, selecting replaces the single card rather than toggling a set */
  single?: boolean;
}

/**
 * Full scaffold configuration for a game type, used to drive the card-picker UI
 * and the auto-random sampling logic.
 */
export interface ScaffoldConfig {
  slots: SlotConfig[];
}

export const SCAFFOLD_CONFIG: Record<Exclude<GameType, 'MYSTERY_CARD'>, ScaffoldConfig> = {
  BUILD_THE_P1P1_PACK: {
    slots: [
      { key: 'packCards', label: 'Pack Cards (players vote on their P1P1)', min: 2, max: 15, defaultCount: 15 },
    ],
  },
  FINISH_THE_PACK: {
    slots: [
      { key: 'packCards', label: 'Pack Cards (all shown to players)', min: 6, max: 15, defaultCount: 15 },
    ],
  },
  GUESS_THE_PICK_NUMBER: {
    slots: [
      { key: 'card', label: 'Card', min: 1, max: 1, defaultCount: 1, single: true },
    ],
  },
  WHATS_MISSING: {
    slots: [
      { key: 'cards', label: 'Archetype Core Cards', min: 3, max: 6, defaultCount: 5 },
    ],
  },
  WHO_WANTS_THIS_CARD: {
    slots: [
      { key: 'card', label: 'Featured Card', min: 1, max: 1, defaultCount: 1, single: true },
    ],
  },
  PICK_PASS_CUT: {
    slots: [
      { key: 'cards', label: 'Cards', min: 3, max: 3, defaultCount: 3 },
    ],
  },
  NAME_THAT_ARCHETYPE: {
    slots: [
      { key: 'cards', label: 'Cards', min: 4, max: 4, defaultCount: 4 },
    ],
  },
  THE_WHEEL: {
    slots: [
      { key: 'p1p1Card', label: 'P1P1 Card', min: 1, max: 1, defaultCount: 1, single: true },
      { key: 'packCards', label: 'Pack Cards', min: 5, max: 14, defaultCount: 14 },
    ],
  },
  ONE_HAS_TO_GO: {
    slots: [
      { key: 'cards', label: 'Cards', min: 4, max: 4, defaultCount: 4 },
    ],
  },
  BUILD_AROUND_ME: {
    slots: [
      { key: 'featuredCard', label: 'Featured Card (First Pick)', min: 1, max: 1, defaultCount: 1, single: true },
      { key: 'supportingCards', label: 'Supporting Pool', min: 2, max: 12, defaultCount: 12 },
    ],
  },
  CUT_ONE: {
    slots: [
      { key: 'poolCards', label: 'Card Pool', min: 4, max: 30, defaultCount: 24 },
    ],
  },
  CUBE_COUNCIL: {
    slots: [
      { key: 'candidates', label: 'Candidates', min: 2, max: 6, defaultCount: 3 },
    ],
  },
  WHATS_THE_DECK: {
    slots: [
      { key: 'revealedCards', label: 'Revealed Cards', min: 2, max: 10, defaultCount: 6 },
    ],
  },
};

// ── Game metadata (labels, icons, descriptions) ───────────────────────────────

export interface GameMeta {
  label: string;
  color: string;
  description: string;
  /** Minimum total cube cards required to auto-pick for this game type. */
  minCards: number;
}

export const GAME_META: Record<GameType, GameMeta> = {
  BUILD_AROUND_ME: {
    label: 'Build Around Me',
    color: 'text-amber-600',
    description: 'First-pick a key card, then debate the best supporting package.',
    minCards: 13,
  },
  CUT_ONE: {
    label: 'Cut One',
    color: 'text-red-600',
    description: 'Whittle a 24-card pool down to 23. Argue the final slot.',
    minCards: 24,
  },
  CUBE_COUNCIL: {
    label: 'Cube Council',
    color: 'text-blue-600',
    description: 'Vote on which candidate earns the contested slot in the cube.',
    minCards: 2,
  },
  WHATS_THE_DECK: {
    label: "What's the Deck?",
    color: 'text-purple-600',
    description: "Guess the archetype from a partial draft pool — the answer may surprise you.",
    minCards: 6,
  },
  MYSTERY_CARD: {
    label: 'Mystery Card',
    color: 'text-green-600',
    description: 'Solve clues to identify the hidden card. No peeking!',
    minCards: 1,
  },
  PICK_PASS_CUT: {
    label: 'Pick, Pass, Cut',
    color: 'text-orange-600',
    description: 'Assign each card to pick, pass, or cut — then see how the community split.',
    minCards: 3,
  },
  NAME_THAT_ARCHETYPE: {
    label: 'Name That Archetype',
    color: 'text-teal-600',
    description: 'Four cards, one archetype. Can you name what they all want to do?',
    minCards: 4,
  },
  THE_WHEEL: {
    label: 'The Wheel',
    color: 'text-indigo-600',
    description: 'P1P1 is revealed — which card wheels back to the original drafter?',
    minCards: 15,
  },
  ONE_HAS_TO_GO: {
    label: 'One Has to Go',
    color: 'text-rose-600',
    description: 'Four cards, same role, one slot. Vote for the cut.',
    minCards: 4,
  },
  WHATS_MISSING: {
    label: "What's Missing?",
    color: 'text-orange-600',
    description: "Five core archetype cards are shown — what's the one missing piece?",
    minCards: 5,
  },
  FINISH_THE_PACK: {
    label: 'Finish the Pack',
    color: 'text-teal-600',
    description: 'All pack cards shown — can you spot the 3 first picks among the decoys?',
    minCards: 6,
  },
  WHO_WANTS_THIS_CARD: {
    label: 'Who Wants This Card?',
    color: 'text-pink-600',
    description: 'One card, four archetypes — vote on which strategy values it most.',
    minCards: 1,
  },
  BUILD_THE_P1P1_PACK: {
    label: 'Build the P1P1 Pack',
    color: 'text-yellow-600',
    description: 'The P1P1 is revealed — what card would make you pass on it?',
    minCards: 1,
  },
  GUESS_THE_PICK_NUMBER: {
    label: 'Guess the Pick Number',
    color: 'text-indigo-600',
    description: 'A card from a real draft is shown — guess when it was actually taken.',
    minCards: 1,
  },
};
