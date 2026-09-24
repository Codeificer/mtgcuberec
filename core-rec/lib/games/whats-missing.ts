/**
 * lib/games/whats-missing.ts
 *
 * ─── What's Missing? ──────────────────────────────────────────────────────
 *
 * CONCEPT
 * -------
 * Five or six cards forming the recognisable core of a draft archetype are
 * shown. Community members answer: "What ONE card from this cube would you
 * add to complete the package?" Answers are free-text card names. The owner
 * reveals the most popular answer or their own considered choice, explaining
 * why that card ties the archetype together.
 *
 * HOW TO SET IT UP
 * ----------------
 * 1. Pick 5–6 cards that represent the spine of an archetype (e.g. the key
 *    payoffs and enablers for a reanimator or tokens strategy).
 * 2. Optionally add a prompt to focus the question: "Which card is the glue
 *    that holds this UG ramp shell together?"
 * 3. Post the game. Players type a card name and submit their answer.
 *
 * VOTING
 * ------
 * Players submit a free-text card name. Answers are hidden until the reveal
 * and then ranked by frequency so the consensus card surfaces clearly.
 *
 * REVEAL
 * ------
 * The owner posts the reveal — either the most popular answer or their own
 * preferred addition — with a written explanation of the synergy.
 *
 * DATA MODEL (stored in CubeGame.data)
 * ------------------------------------
 * {
 *   cards:    CardSnapshot[]  // 5–6 archetype core cards
 *   prompt?:  string          // optional framing question
 * }
 */

import { sampleCards, toSnapshot, SCAFFOLD_CONFIG, type CardSnapshot } from './index';

/** Selection config for this game type — re-exported for convenience. */
export const selectionConfig = SCAFFOLD_CONFIG.WHATS_MISSING;

export interface WhatsMissingData {
  cards: CardSnapshot[];
  prompt?: string;
}

/**
 * Scaffold a What's Missing game by randomly sampling cards from the given
 * pool.
 *
 * @param pool  All CubeCard records eligible to appear.
 * @param count Number of archetype core cards to sample. Defaults to 5.
 */
export function scaffold(pool: any[], count = 5): WhatsMissingData {
  return {
    cards: sampleCards(pool, count).map(toSnapshot),
  };
}

/**
 * Validate that a WhatsMissingData object is complete enough to post.
 */
export function validate(data: Partial<WhatsMissingData>): string | null {
  if (!data.cards || data.cards.length < 5) {
    return 'At least 5 archetype cards are required.';
  }
  if (data.cards.length > 6) {
    return 'At most 6 archetype cards are allowed.';
  }
  return null;
}
