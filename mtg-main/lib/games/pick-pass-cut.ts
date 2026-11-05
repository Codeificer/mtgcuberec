/**
 * lib/games/pick-pass-cut.ts
 *
 * ─── Pick, Pass, Cut ──────────────────────────────────────────────────────
 *
 * CONCEPT
 * -------
 * Three cards are shown simultaneously. Each player must assign every card
 * to exactly one of three actions: Pick (keep it in their deck), Pass (send
 * it to the next drafter), or Cut (remove it from the cube entirely). The
 * result is a single three-way split decision per voter. After reveal, the
 * owner shares what they actually did with each card — whether they took the
 * community's advice or defied it.
 *
 * HOW TO SET IT UP
 * ----------------
 * 1. Choose exactly 3 cards from the cube — ideally cards that are plausibly
 *    contestable in the same pack or colour slot.
 * 2. Optionally add a prompt to set the scene, e.g. "P1P4 in a UW skies
 *    draft — what do you do?"
 * 3. Post the game. Players assign each card to Pick, Pass, or Cut.
 *
 * VOTING
 * ------
 * Each voter submits a single compound vote encoding all three assignments.
 * The vote value is a pipe-separated string of the form:
 *   "pick:<scryfallId>|pass:<scryfallId>|cut:<scryfallId>"
 * After votes are cast, an overlay shows the most popular action for each
 * card along with the percentage of voters who chose it.
 *
 * REVEAL
 * ------
 * The owner discloses what they actually picked, passed, and cut — and
 * explains the reasoning, especially if it diverges from the community.
 *
 * DATA MODEL (stored in CubeGame.data)
 * ------------------------------------
 * {
 *   cards:   CardSnapshot[]  // exactly 3 cards
 *   prompt?: string          // optional framing context
 * }
 */

import { sampleCards, toSnapshot, SCAFFOLD_CONFIG, type CardSnapshot } from './index';

/** Selection config for this game type — re-exported for convenience. */
export const selectionConfig = SCAFFOLD_CONFIG.PICK_PASS_CUT;

export interface PickPassCutData {
  cards: CardSnapshot[];
  prompt?: string;
}

/**
 * Scaffold a Pick Pass Cut game by randomly sampling cards from the pool.
 *
 * @param pool  All CubeCard records eligible to appear (e.g. mainboard cards).
 * @param count Number of cards to show. Must be exactly 3.
 */
export function scaffold(pool: any[], count = 3): PickPassCutData {
  return {
    cards: sampleCards(pool, count).map(toSnapshot),
  };
}

/**
 * Validate that a PickPassCutData object is complete enough to post.
 */
export function validate(data: Partial<PickPassCutData>): string | null {
  if (!data.cards || data.cards.length !== 3) {
    return 'Exactly 3 cards are required for Pick, Pass, Cut.';
  }
  return null;
}
