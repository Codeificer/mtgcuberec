/**
 * lib/games/finish-the-pack.ts
 *
 * ─── Finish the Pack ──────────────────────────────────────────────────────
 *
 * CONCEPT
 * -------
 * The cube owner assembles a draft pack and secretly marks three cards as the
 * "first picks" — the most powerful cards a skilled drafter would snap up.
 * They also choose three "decoy" cards that look tempting but are clearly
 * weaker than the actual first picks.
 *
 * All pack cards are shown face-up to the community. Players must identify
 * exactly the three first-pick cards from the full pack to win.
 *
 * HOW TO SET IT UP
 * ----------------
 * 1. Pick 6–15 cards that form a realistic draft pack.
 * 2. Mark exactly 3 as your first picks — the most powerful/desirable cards.
 * 3. Mark exactly 3 as decoys — cards that look tempting but are clearly
 *    weaker than your top 3. Players will be warned about decoys so they know
 *    to look for ones that are obviously outclassed.
 * 4. Optionally add a prompt or context.
 *
 * HINT TO CREATORS
 * ----------------
 * Decoys should be recognisably weaker than your first picks. Choosing
 * cards that are only marginally worse creates an unfair puzzle; pick
 * cards that most skilled drafters would clearly pass over compared with
 * your top three.
 *
 * PLAYER RULES
 * ------------
 * - All pack cards are shown.
 * - The player clicks exactly 3 cards they think are the first picks.
 * - Win by selecting all 3 first-pick cards without choosing any decoys.
 * - Reveal shows the correct first picks and which decoys were traps.
 *
 * DATA MODEL (stored in CubeGame.data — safe to send to clients)
 * --------------------------------------------------------------
 * {
 *   packCards:  CardSnapshot[]  // ALL cards in the pack (shown to players)
 *   prompt?:    string
 * }
 *
 * ANSWER (stored in CubeGame.revealData — never sent while ACTIVE)
 * ----------------------------------------------------------------
 * {
 *   firstPicks: CardSnapshot[]  // the 3 cards players must identify
 *   decoys:     CardSnapshot[]  // the 3 trap cards
 * }
 *
 * SCAFFOLD NOTE
 * -------------
 * scaffold() returns { allCards: CardSnapshot[] } (all pack cards). The page's
 * buildGameData stores them in data.packCards; the creator then separately
 * marks firstPicks and decoys via dedicated picker state.
 */

import { sampleCards, toSnapshot, SCAFFOLD_CONFIG, type CardSnapshot } from './index';

/** Selection config for this game type — re-exported for convenience. */
export const selectionConfig = SCAFFOLD_CONFIG.FINISH_THE_PACK;

export interface FinishThePackData {
  packCards: CardSnapshot[];
  prompt?: string;
}

export interface FinishThePackReveal {
  firstPicks: CardSnapshot[];
  decoys: CardSnapshot[];
}

/** Intermediate scaffold shape (allCards = the full pack). */
export interface FinishThePackScaffold {
  allCards: CardSnapshot[];
}

/**
 * Scaffold a Finish the Pack game by randomly sampling cards from the pool.
 *
 * @param pool  All CubeCard records eligible to appear.
 * @param count Total pack size (6–15). Defaults to 15.
 */
export function scaffold(pool: any[], count = 15): FinishThePackScaffold {
  return {
    allCards: sampleCards(pool, count).map(toSnapshot),
  };
}

/**
 * Validate that the setup is complete enough to post.
 * Requires at least 6 pack cards, exactly 3 first-pick IDs, and exactly 3 decoy IDs.
 */
export function validate(
  data: Partial<FinishThePackScaffold & { firstPickIds: Set<string>; decoyIds: Set<string> }>,
): string | null {
  if (!data.allCards || data.allCards.length < 6) {
    return 'At least 6 pack cards are required.';
  }
  if (!data.firstPickIds || data.firstPickIds.size !== 3) {
    return 'Exactly 3 first-pick cards must be marked.';
  }
  if (!data.decoyIds || data.decoyIds.size !== 3) {
    return 'Exactly 3 decoy cards must be marked.';
  }
  for (const id of data.decoyIds) {
    if (data.firstPickIds.has(id)) {
      return 'A card cannot be both a first pick and a decoy.';
    }
  }
  return null;
}
