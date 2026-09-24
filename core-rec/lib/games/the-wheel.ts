/**
 * lib/games/the-wheel.ts
 *
 * ─── The Wheel ────────────────────────────────────────────────────────────
 *
 * CONCEPT
 * -------
 * After the P1P1 of a draft is revealed, the remaining 14 cards in that pack
 * will travel around the full table before cycling back to the original
 * drafter. One of those 14 cards will "wheel" — meaning everyone else
 * passed it and it returns to the first drafter. Players try to predict
 * which card that will be. The owner reveals the actual wheeler after the
 * draft or pack is complete.
 *
 * HOW TO SET IT UP
 * ----------------
 * 1. Set the p1p1Card to the card that was first-picked from this pack.
 *    This card is shown face-up to give context for what the drafter values.
 * 2. Set packCards to the remaining 14 cards that will travel the table.
 *    The default scaffold samples 14 cards for the pack.
 * 3. Optionally add a prompt, e.g. "8-player pod, mostly aggro drafters —
 *    what comes back?"
 * 4. Post the game. Players click the card they think will wheel.
 *
 * VOTING
 * ------
 * Each voter clicks one card from the packCards to nominate it as the
 * wheeler. A vote-percentage overlay appears on each pack card once any
 * votes exist. Voters may change their selection; only one vote per user.
 *
 * REVEAL
 * ------
 * The owner reveals which card actually wheeled — and whether it surprised
 * anyone — after the pack has completed its circuit.
 *
 * DATA MODEL (stored in CubeGame.data)
 * ------------------------------------
 * {
 *   p1p1Card:  CardSnapshot    // the card that was first-picked (shown face-up)
 *   packCards: CardSnapshot[]  // remaining 5–14 cards travelling the table
 *   prompt?:   string          // optional context / framing
 * }
 */

import { sampleCards, toSnapshot, SCAFFOLD_CONFIG, type CardSnapshot } from './index';

/** Selection config for this game type — re-exported for convenience. */
export const selectionConfig = SCAFFOLD_CONFIG.THE_WHEEL;

export interface TheWheelData {
  p1p1Card: CardSnapshot;
  packCards: CardSnapshot[];
  prompt?: string;
}

/**
 * Scaffold a The Wheel game by randomly sampling cards from the pool.
 *
 * @param pool         All CubeCard records eligible to appear.
 * @param packCount    Number of cards in the travelling pack. Defaults to 14.
 */
export function scaffold(pool: any[], packCount = 14): TheWheelData {
  const sampled = sampleCards(pool, packCount + 1);
  const [first, ...rest] = sampled;
  return {
    p1p1Card: toSnapshot(first),
    packCards: rest.slice(0, packCount).map(toSnapshot),
  };
}

/**
 * Validate that a TheWheelData object is complete enough to post.
 */
export function validate(data: Partial<TheWheelData>): string | null {
  if (!data.p1p1Card) {
    return 'A P1P1 card is required for The Wheel.';
  }
  if (!data.packCards || data.packCards.length < 5) {
    return 'At least 5 pack cards are required for The Wheel.';
  }
  return null;
}
