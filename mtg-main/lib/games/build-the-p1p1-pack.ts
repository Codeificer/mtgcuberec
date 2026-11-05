/**
 * lib/games/build-the-p1p1-pack.ts
 *
 * ─── Build the P1P1 Pack ──────────────────────────────────────────────────
 *
 * CONCEPT
 * -------
 * The creator assembles a realistic 15-card draft pack from the cube. The
 * community sees the full pack and votes on which card they would take
 * Pack 1, Pick 1. Vote counts are hidden until the player has voted,
 * keeping each pick honest. After discussion, the owner can post a reveal
 * with their own reasoning and preferred pick.
 *
 * HOW TO SET IT UP
 * ----------------
 * 1. Pick exactly 15 cards that form a realistic draft pack.
 * 2. Add an optional prompt: "Tough spot — what do you take first?"
 * 3. Post the game. Players see the full pack and click their P1P1.
 * 4. After votes come in, post a reveal explaining the "right" pick.
 *
 * VOTING
 * ------
 * Players click a card image to cast their vote (its scryfallId is stored).
 * Vote percentages are hidden until the viewer has voted, matching the
 * hidden-ballot convention used across all pick-style games.
 *
 * DATA MODEL (stored in CubeGame.data)
 * ------------------------------------
 * {
 *   packCards: CardSnapshot[]  // the full 15-card pack
 *   prompt?:   string          // optional framing question
 * }
 */

import { sampleCards, toSnapshot, SCAFFOLD_CONFIG, type CardSnapshot } from './index';

/** Selection config for this game type — re-exported for convenience. */
export const selectionConfig = SCAFFOLD_CONFIG.BUILD_THE_P1P1_PACK;

export interface BuildTheP1p1PackData {
  packCards: CardSnapshot[];
  prompt?: string;
}

/**
 * Scaffold a Build the P1P1 Pack game by randomly sampling 15 cards.
 */
export function scaffold(pool: any[]): BuildTheP1p1PackData {
  return {
    packCards: sampleCards(pool, 15).map(toSnapshot),
  };
}

/**
 * Validate that the data is complete enough to post.
 */
export function validate(data: Partial<BuildTheP1p1PackData>): string | null {
  if (!data.packCards || data.packCards.length < 2) {
    return 'At least 2 pack cards are required.';
  }
  return null;
}
