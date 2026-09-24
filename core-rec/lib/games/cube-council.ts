/**
 * lib/games/cube-council.ts
 *
 * ─── Cube Council ─────────────────────────────────────────────────────────
 *
 * CONCEPT
 * -------
 * The owner puts a contested cube slot up for a democratic vote. Two or more
 * candidate cards compete for the same slot. The community acts as the
 * "cube council" — casting ballots for whichever card they believe earns
 * a place in the list. The owner makes the final decision and posts the
 * outcome as the reveal.
 *
 * HOW TO SET IT UP
 * ----------------
 * 1. Describe the contested slot in a short phrase (e.g. "Top-end Blue
 *    finisher", "GW value creature at 3 CMC", "Reanimation target").
 * 2. Select 2–6 candidate cards from the cube (or from outside it — you can
 *    manually enter names/images). The default scaffold picks 3 at random.
 * 3. Post the game. Each community member votes for exactly one candidate.
 *
 * VOTING
 * ------
 * Voters click a candidate card to vote. Each card shows a live vote bar
 * with count and percentage. Voters may change their selection once.
 *
 * REVEAL
 * ------
 * The owner announces which card won the council vote (or which they actually
 * added) and writes a verdict explaining the decision.
 *
 * DATA MODEL (stored in CubeGame.data)
 * ------------------------------------
 * {
 *   slotDescription: string                          // e.g. "UB finisher slot"
 *   candidates:      (CardSnapshot & { id: string })[] // 2–6 candidates with stable vote key
 *   prompt?:         string                          // optional extra context
 * }
 *
 * NOTE: each candidate carries an `id` field (set to its scryfallId) which
 * is the key used in CubeGameVote.value so that votes survive card renames.
 */

import { sampleCards, toSnapshot, SCAFFOLD_CONFIG, type CardSnapshot } from './index';

/** Selection config for this game type — re-exported for convenience. */
export const selectionConfig = SCAFFOLD_CONFIG.CUBE_COUNCIL;

export interface CubeCouncilCandidate extends CardSnapshot {
  id: string;
}

export interface CubeCouncilData {
  slotDescription: string;
  candidates: CubeCouncilCandidate[];
  prompt?: string;
}

/**
 * Scaffold a Cube Council game by randomly sampling candidate cards.
 *
 * @param pool             CubeCard records eligible to be candidates (use the
 *                         cube's existing card search to pre-filter the pool).
 * @param count            Number of candidates. Defaults to 3.
 * @param slotDescription  Human-readable label for the contested slot.
 */
export function scaffold(
  pool: any[],
  count = 3,
  slotDescription = 'Which card stays in the cube?'
): CubeCouncilData {
  const sampled = sampleCards(pool, count).map((c) => ({
    ...toSnapshot(c),
    id: c.scryfallId as string,
  }));
  return { slotDescription, candidates: sampled };
}

/**
 * Validate that a CubeCouncilData object is complete enough to post.
 */
export function validate(data: Partial<CubeCouncilData>): string | null {
  if (!data.slotDescription?.trim()) return 'A slot description is required.';
  if (!data.candidates || data.candidates.length < 2) {
    return 'At least 2 candidate cards are required.';
  }
  return null;
}
