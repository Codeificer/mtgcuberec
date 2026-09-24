/**
 * lib/games/guess-the-pick-number.ts
 *
 * ─── Guess the Pick Number ────────────────────────────────────────────────
 *
 * CONCEPT
 * -------
 * One card from a real cube draft is shown. Players vote on when during the
 * draft it was actually taken — choosing from a set of pick-position labels
 * such as P1P1, P1P5, P1P9, and P1P13. After voting closes the owner
 * reveals the card's true pick position, sparking conversation about
 * perceived power level versus real draft behaviour.
 *
 * HOW TO SET IT UP
 * ----------------
 * 1. Pick one card whose actual pick position might surprise people —
 *    either a hidden gem taken earlier than expected or a hyped card
 *    that wheeled surprisingly late.
 * 2. The options default to ["P1P1", "P1P5", "P1P9", "P1P13"] and can be
 *    adjusted to match the structure of the draft in question.
 * 3. Optionally add a prompt: "When do you think this was taken in the
 *    most recent draft on the server?"
 * 4. Post the game. Players tap the pick-position tile they believe is
 *    correct.
 *
 * VOTING
 * ------
 * Players select one pick-position option. Vote percentages are shown live
 * once any votes exist. One vote per user / session; may be changed before
 * the reveal is posted.
 *
 * REVEAL
 * ------
 * The owner posts the actual pick number and explains the context — which
 * pack, which seat, and what else was in the pack at the time.
 *
 * DATA MODEL (stored in CubeGame.data)
 * ------------------------------------
 * {
 *   card:     CardSnapshot  // the card whose pick number is being guessed
 *   options:  string[]      // pick-position labels (default 4 entries)
 *   prompt?:  string        // optional framing question
 * }
 *
 * ANSWER (stored in CubeGame.revealData — never sent while ACTIVE)
 * ----------------------------------------------------------------
 * {
 *   pickNumber: string  // the actual pick label from the options array
 *   context?:   string  // optional owner notes (pack contents, seat, etc.)
 * }
 */

import { sampleCards, toSnapshot, SCAFFOLD_CONFIG, type CardSnapshot } from './index';

/** Selection config for this game type — re-exported for convenience. */
export const selectionConfig = SCAFFOLD_CONFIG.GUESS_THE_PICK_NUMBER;

export interface GuessThePickNumberData {
  card: CardSnapshot;
  options: string[];
  prompt?: string;
}

/** Default pick-position options used when scaffolding. */
const DEFAULT_OPTIONS = ['P1P1', 'P1P5', 'P1P9', 'P1P13'] as const;

/**
 * Scaffold a Guess the Pick Number game by randomly picking one card from the
 * given pool. The options array defaults to four standard pick positions and
 * can be overridden by the owner in the page UI before posting.
 *
 * @param pool  All CubeCard records eligible to appear.
 */
export function scaffold(pool: any[]): GuessThePickNumberData {
  const [card] = sampleCards(pool, 1).map(toSnapshot);
  return {
    card: card!,
    options: [...DEFAULT_OPTIONS],
  };
}

/**
 * Validate that a GuessThePickNumberData object is complete enough to post.
 */
export function validate(data: Partial<GuessThePickNumberData>): string | null {
  if (!data.card) return 'A card is required.';
  if (!data.options || data.options.length < 2) {
    return 'At least 2 pick-position options are required.';
  }
  if (data.options.some((o) => !o.trim())) {
    return 'All pick-position options must be non-empty.';
  }
  return null;
}
