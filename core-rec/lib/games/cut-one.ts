/**
 * lib/games/cut-one.ts
 *
 * ─── Cut One ──────────────────────────────────────────────────────────────
 *
 * CONCEPT
 * -------
 * The owner presents a sealed-style pool of cards (typically 24) and asks
 * the community: "If you had to cut exactly one card, which goes?" The card
 * with the most votes at reveal time is the consensus cut — but the owner
 * makes the final call and explains their reasoning in the reveal post.
 *
 * HOW TO SET IT UP
 * ----------------
 * 1. Choose 16–30 cards from the cube that form a coherent draft pool or
 *    thematic group (e.g. all blue cards, all creatures under 3 CMC).
 *    The default scaffold picks 24 cards at random.
 * 2. Optionally add a prompt to give context: "We're cutting a card from
 *    the UB control package — what goes?"
 * 3. Post the game. Community members click the card they would remove.
 *
 * VOTING
 * ------
 * Each voter clicks a card thumbnail to nominate it for removal.
 * A cut-percentage overlay appears on each card once any votes exist.
 * Voters may change their selection; only one vote per user / session.
 *
 * REVEAL
 * ------
 * The owner identifies which card they actually cut (or decided to keep)
 * and writes a brief explanation of the reasoning.
 *
 * DATA MODEL (stored in CubeGame.data)
 * ------------------------------------
 * {
 *   poolCards: CardSnapshot[]  // 16–30 cards to vote on
 *   prompt?:   string          // optional context / framing
 * }
 */

import { sampleCards, toSnapshot, SCAFFOLD_CONFIG, type CardSnapshot } from './index';

/** Selection config for this game type — re-exported for convenience. */
export const selectionConfig = SCAFFOLD_CONFIG.CUT_ONE;

export interface CutOneData {
  poolCards: CardSnapshot[];
  prompt?: string;
}

/**
 * Scaffold a Cut One game by randomly sampling cards from the given pool.
 *
 * @param pool  All CubeCard records eligible to appear (e.g. mainboard cards
 *              filtered through the cube's existing card search).
 * @param count Number of cards in the pool. Defaults to 24.
 */
export function scaffold(pool: any[], count = 24): CutOneData {
  return {
    poolCards: sampleCards(pool, count).map(toSnapshot),
  };
}

/**
 * Validate that a CutOneData object is complete enough to post.
 */
export function validate(data: Partial<CutOneData>): string | null {
  if (!data.poolCards || data.poolCards.length < 4) {
    return 'At least 4 cards are required for a Cut One pool.';
  }
  return null;
}
