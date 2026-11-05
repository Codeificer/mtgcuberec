/**
 * lib/games/one-has-to-go.ts
 *
 * ─── One Has to Go ────────────────────────────────────────────────────────
 *
 * CONCEPT
 * -------
 * Four cards that fill the same role in the cube are shown side by side.
 * The cube only has room for three of them — one must be cut. Players vote
 * for which card they believe should be removed. The owner reveals the
 * actual cut (and which three survived) along with a verdict explaining
 * the reasoning.
 *
 * HOW TO SET IT UP
 * ----------------
 * 1. Identify four cards in your cube that compete for the same slot or
 *    serve the same function (e.g. four white two-drops, four rituals,
 *    four black two-for-ones).
 * 2. Write a short roleDescription naming that function: "White two-drops",
 *    "Red rituals", "UB card draw spells at 3 CMC".
 * 3. Optionally add a prompt to add flavour or highlight the tension:
 *    "We only want three aggressive white two-drops — one has to go."
 * 4. Post the game. Players click the card they would cut.
 *
 * VOTING
 * ------
 * Each voter clicks a card thumbnail to nominate it for removal.
 * A cut-percentage overlay appears on each card once any votes exist.
 * Voters may change their selection; only one vote per user / session.
 *
 * REVEAL
 * ------
 * The owner announces which card they actually cut, which three remain,
 * and writes a verdict explaining the decision.
 *
 * DATA MODEL (stored in CubeGame.data)
 * ------------------------------------
 * {
 *   cards:           CardSnapshot[]  // exactly 4 cards
 *   roleDescription: string          // e.g. "White two-drops"
 *   prompt?:         string          // optional extra context
 * }
 */

import { sampleCards, toSnapshot, SCAFFOLD_CONFIG, type CardSnapshot } from './index';

/** Selection config for this game type — re-exported for convenience. */
export const selectionConfig = SCAFFOLD_CONFIG.ONE_HAS_TO_GO;

export interface OneHasToGoData {
  cards: CardSnapshot[];
  roleDescription: string;
  prompt?: string;
}

/**
 * Scaffold a One Has to Go game by randomly sampling cards from the pool.
 *
 * @param pool             All CubeCard records eligible to appear.
 * @param count            Number of cards to pit against each other. Defaults to 4.
 * @param roleDescription  Human-readable label for the shared role.
 */
export function scaffold(
  pool: any[],
  count = 4,
  roleDescription = 'Which card should go?'
): OneHasToGoData {
  return {
    cards: sampleCards(pool, count).map(toSnapshot),
    roleDescription,
  };
}

/**
 * Validate that a OneHasToGoData object is complete enough to post.
 */
export function validate(data: Partial<OneHasToGoData>): string | null {
  if (!data.roleDescription?.trim()) {
    return 'A role description is required for One Has to Go.';
  }
  if (!data.cards || data.cards.length !== 4) {
    return 'Exactly 4 cards are required for One Has to Go.';
  }
  return null;
}
