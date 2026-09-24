/**
 * lib/games/who-wants-this-card.ts
 *
 * ─── Who Wants This Card? ─────────────────────────────────────────────────
 *
 * CONCEPT
 * -------
 * One card from the cube is displayed alongside four archetype names. Players
 * vote on which archetype values the card most highly in the context of this
 * cube's meta. The owner reveals their own verdict and explains the
 * reasoning — often sparking debate about how versatile or archetype-specific
 * a card really is.
 *
 * HOW TO SET IT UP
 * ----------------
 * 1. Pick one card from the cube that has genuine archetype tension (e.g.
 *    a card that could belong to aggro, tempo, midrange, or ramp).
 * 2. Enter four archetype names in the text fields — these are free-form
 *    strings, not card picks (e.g. "UW Tempo", "BG Midrange", "RW Aggro",
 *    "Mono-Green Ramp").
 * 3. Optionally add a prompt: "Which archetype is desperate for this?"
 * 4. Post the game. Players tap an archetype tile to cast their vote.
 *
 * VOTING
 * ------
 * Players select one of the four archetype tiles. Vote percentages are shown
 * live. One vote per user / session; may be changed before reveal.
 *
 * REVEAL
 * ------
 * The owner posts their verdict — which archetype they believe values the
 * card most — with a written explanation of their draft reasoning.
 *
 * DATA MODEL (stored in CubeGame.data)
 * ------------------------------------
 * {
 *   card:       CardSnapshot  // the featured card
 *   archetypes: string[]      // exactly 4 archetype name strings
 *   prompt?:    string        // optional framing question
 * }
 */

import { sampleCards, toSnapshot, SCAFFOLD_CONFIG, type CardSnapshot } from './index';

/** Selection config for the featured card slot — re-exported for convenience. */
export const selectionConfig = SCAFFOLD_CONFIG.WHO_WANTS_THIS_CARD;

export interface WhoWantsThisCardData {
  card: CardSnapshot;
  archetypes: string[];
  prompt?: string;
}

/**
 * Scaffold a Who Wants This Card game by randomly picking one card from the
 * given pool. The four archetype strings are initialised as empty and must be
 * filled in by the owner in the page UI before posting.
 *
 * @param pool  All CubeCard records eligible to appear.
 */
export function scaffold(pool: any[]): WhoWantsThisCardData {
  const [card] = sampleCards(pool, 1).map(toSnapshot);
  return {
    card: card!,
    archetypes: ['', '', '', ''],
  };
}

/**
 * Validate that a WhoWantsThisCardData object is complete enough to post.
 */
export function validate(data: Partial<WhoWantsThisCardData>): string | null {
  if (!data.card) return 'A featured card is required.';
  if (!data.archetypes || data.archetypes.length !== 4) {
    return 'Exactly 4 archetypes are required.';
  }
  if (data.archetypes.some((a) => !a.trim())) {
    return 'All 4 archetype names must be filled in.';
  }
  return null;
}
