/**
 * lib/games/whats-the-deck.ts
 *
 * ─── What's the Deck? ─────────────────────────────────────────────────────
 *
 * CONCEPT
 * -------
 * A partial draft pool is revealed — cards that might plausibly have been
 * picked by the same drafter. The community guesses the archetype or strategy
 * the drafter is building. After sufficient guesses, the owner reveals the
 * "correct" answer (the archetype they intended, or the one that actually won
 * a league).
 *
 * HOW TO SET IT UP
 * ----------------
 * 1. Pick 4–10 cards from the cube that hint at a coherent strategy without
 *    giving it away completely. Mix bread-and-butter role-players with one or
 *    two subtle signals. The default scaffold picks 6 random cards.
 * 2. Optionally add a prompt: "Pick 4 — which deck are we building?" or
 *    "These are picks 3–9 of a draft. What's the plan?"
 * 3. Post the game. Community members type a free-text archetype guess.
 *
 * VOTING
 * ------
 * Players type a free-text archetype name (e.g. "Reanimator", "RB Sacrifice",
 * "Bant Tempo") and submit. All guesses are tallied and shown as a ranked list
 * of the most common responses with vote bars.
 *
 * REVEAL
 * ------
 * The owner reveals the intended archetype and explains which cards were the
 * key signals, or which the community correctly identified / missed.
 *
 * DATA MODEL (stored in CubeGame.data)
 * ------------------------------------
 * {
 *   revealedCards: CardSnapshot[]  // 4–10 cards shown to voters
 *   prompt?:       string          // optional framing sentence
 * }
 */

import { sampleCards, toSnapshot, SCAFFOLD_CONFIG, type CardSnapshot } from './index';

/** Selection config for this game type — re-exported for convenience. */
export const selectionConfig = SCAFFOLD_CONFIG.WHATS_THE_DECK;

export interface WhatsTheDeckData {
  revealedCards: CardSnapshot[];
  prompt?: string;
}

/**
 * Scaffold a What's the Deck game by randomly sampling cards from the pool.
 *
 * @param pool  CubeCard records eligible to appear. Filter with the cube's
 *              existing card search before passing here for best results
 *              (e.g. filter to one colour pair to hint at a specific guild).
 * @param count Number of revealed cards. Defaults to 6.
 */
export function scaffold(pool: any[], count = 6): WhatsTheDeckData {
  return {
    revealedCards: sampleCards(pool, count).map(toSnapshot),
  };
}

/**
 * Validate that a WhatsTheDeckData object is complete enough to post.
 */
export function validate(data: Partial<WhatsTheDeckData>): string | null {
  if (!data.revealedCards || data.revealedCards.length < 2) {
    return 'At least 2 revealed cards are required.';
  }
  return null;
}
