/**
 * lib/games/name-that-archetype.ts
 *
 * ─── Name That Archetype ──────────────────────────────────────────────────
 *
 * CONCEPT
 * -------
 * Four cards that clearly belong together are shown without any label.
 * Players must name the archetype or deck identity they collectively
 * represent. The guesses are free-text — spell it however you like. After
 * voting closes the owner reveals the intended archetype name, and the
 * community can see how close (or far) everyone's guesses were.
 *
 * HOW TO SET IT UP
 * ----------------
 * 1. Pick exactly 4 cards that define or strongly signal a single archetype
 *    in your cube (e.g. the four best enablers for UB reanimator, or the
 *    four pillars of RW equipment aggro).
 * 2. Optionally write a vague prompt to tease the theme without giving it
 *    away: "These four cards want to do one very specific thing…"
 * 3. Post the game. Players type their best guess for the archetype name.
 *
 * VOTING
 * ------
 * Each voter submits a free-text string naming the archetype they believe
 * the four cards represent. Votes are hidden until reveal. After reveal,
 * all guesses are displayed alongside the owner's intended answer.
 *
 * REVEAL
 * ------
 * The owner posts the intended archetype name and explains why these four
 * cards were chosen as its defining representatives.
 *
 * DATA MODEL (stored in CubeGame.data)
 * ------------------------------------
 * {
 *   cards:   CardSnapshot[]  // exactly 4 cards
 *   prompt?: string          // optional teaser text
 * }
 */

import { sampleCards, toSnapshot, SCAFFOLD_CONFIG, type CardSnapshot } from './index';

/** Selection config for this game type — re-exported for convenience. */
export const selectionConfig = SCAFFOLD_CONFIG.NAME_THAT_ARCHETYPE;

export interface NameThatArchetypeData {
  cards: CardSnapshot[];
  prompt?: string;
}

/**
 * Scaffold a Name That Archetype game by randomly sampling cards from the pool.
 *
 * @param pool  All CubeCard records eligible to appear (e.g. mainboard cards).
 * @param count Number of cards to show. Defaults to 4.
 */
export function scaffold(pool: any[], count = 4): NameThatArchetypeData {
  return {
    cards: sampleCards(pool, count).map(toSnapshot),
  };
}

/**
 * Validate that a NameThatArchetypeData object is complete enough to post.
 */
export function validate(data: Partial<NameThatArchetypeData>): string | null {
  if (!data.cards || data.cards.length !== 4) {
    return 'Exactly 4 cards are required for Name That Archetype.';
  }
  return null;
}
