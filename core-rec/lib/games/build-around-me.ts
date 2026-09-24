/**
 * lib/games/build-around-me.ts
 *
 * ─── Build Around Me ───────────────────────────────────────────────────────
 *
 * CONCEPT
 * -------
 * The cube owner features one "first pick" card and a pool of supporting
 * cards. Community members vote on which supporting card they would grab
 * next, sparking debate about synergies, archetypes, and draft strategy.
 *
 * HOW TO SET IT UP
 * ----------------
 * 1. Pick one featured card that defines the build-around (e.g. a powerful
 *    engine, combo piece, or underrated all-star).
 * 2. Choose 3–12 supporting cards from the cube that could plausibly pair
 *    with the featured card. A wider pool (8–12) generates more debate.
 * 3. Add an optional prompt to seed the discussion (e.g. "Which card seals
 *    the Reanimator shell?").
 *
 * VOTING
 * ------
 * Voters click a supporting card thumbnail to cast their ballot.
 * Each user / session may change their vote once; vote tallies are shown
 * live as percentages.
 *
 * REVEAL
 * ------
 * The owner posts a written "Recommended Package" after voting matures —
 * typically explaining the synergy and their draft reasoning.
 *
 * DATA MODEL (stored in CubeGame.data)
 * ------------------------------------
 * {
 *   featuredCard:    CardSnapshot   // the first-pick anchor
 *   supportingCards: CardSnapshot[] // 3–12 cards to vote between
 *   prompt?:         string         // optional flavour text
 * }
 */

import { sampleCards, toSnapshot, SCAFFOLD_CONFIG, type CardSnapshot } from './index';

/** Selection config for this game type — re-exported for convenience. */
export const selectionConfig = SCAFFOLD_CONFIG.BUILD_AROUND_ME;

export interface BuildAroundMeData {
  featuredCard: CardSnapshot;
  supportingCards: CardSnapshot[];
  prompt?: string;
}

/**
 * Scaffold a Build Around Me game by randomly picking cards from the given
 * pool. The first card becomes the featured card; the rest are the supporting
 * pool.
 *
 * @param pool  All CubeCard records eligible to appear (e.g. mainboard cards
 *              filtered by the owner through the cube's existing card search).
 * @param count Total cards to sample (1 featured + count-1 supporting).
 *              Defaults to 13 (1 featured + 12 supporting).
 */
export function scaffold(pool: any[], count = 13): BuildAroundMeData {
  const sampled = sampleCards(pool, count).map(toSnapshot);
  return {
    featuredCard: sampled[0]!,
    supportingCards: sampled.slice(1),
  };
}

/**
 * Validate that a BuildAroundMeData object is complete enough to post.
 */
export function validate(data: Partial<BuildAroundMeData>): string | null {
  if (!data.featuredCard) return 'A featured card is required.';
  if (!data.supportingCards || data.supportingCards.length < 2) {
    return 'At least 2 supporting cards are required.';
  }
  return null;
}
