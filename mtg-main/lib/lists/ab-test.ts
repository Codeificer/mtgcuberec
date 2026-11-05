/**
 * AB-test engine for list generator strategies.
 *
 * Runs two generators against the same db client, diffs the results, and
 * returns a structured `ABTestResult` that the caller can persist or return
 * directly via tRPC.
 *
 * Usage:
 *   const result = await runABTest(db, generatorA, generatorB, { topN: 20 });
 */

import type { ListGeneratorEntry, ABTestResult, ABSide, ListCard } from './lib';

export interface ABTestOptions {
  /**
   * How many cards to include in the `topCards` preview on each side.
   * Defaults to 20.
   */
  topN?: number;
}

export async function runABTest(
  db: any,
  a: ListGeneratorEntry,
  b: ListGeneratorEntry,
  options: ABTestOptions = {},
): Promise<ABTestResult> {
  const topN = options.topN ?? 20;

  // Run both generators, timing each independently.
  const startA = Date.now();
  const resultA = await a.fn(db);
  const durationA = Date.now() - startA;

  const startB = Date.now();
  const resultB = await b.fn(db);
  const durationB = Date.now() - startB;

  // Build rank maps: scryfallId → 0-based rank
  const rankMapA = new Map<string, number>(resultA.cards.map((c, i) => [c.scryfallId, i]));
  const rankMapB = new Map<string, number>(resultB.cards.map((c, i) => [c.scryfallId, i]));
  const cardMapA = new Map<string, ListCard>(resultA.cards.map(c => [c.scryfallId, c]));
  const cardMapB = new Map<string, ListCard>(resultB.cards.map(c => [c.scryfallId, c]));

  const added: ListCard[]   = [];
  const removed: ListCard[] = [];

  // Cards only in B → added; cards only in A → removed
  for (const [id, card] of cardMapB) {
    if (!rankMapA.has(id)) added.push(card);
  }
  for (const [id, card] of cardMapA) {
    if (!rankMapB.has(id)) removed.push(card);
  }

  // Cards in both — split into reranked vs unchanged
  const reranked = [];
  let unchanged = 0;
  for (const [id, rankA] of rankMapA) {
    const rankB = rankMapB.get(id);
    if (rankB === undefined) continue; // removed — already handled
    const delta = rankA - rankB; // positive = moved up in B (lower rank number = better)
    if (delta === 0) {
      unchanged++;
    } else {
      reranked.push({ scryfallId: id, name: cardMapA.get(id)!.name, rankA, rankB, delta });
    }
  }
  reranked.sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta));

  const makeSide = (
    gen: ListGeneratorEntry,
    cards: ListCard[],
    durationMs: number,
  ): ABSide => ({
    generatorKey: gen.key,
    version:      gen.version,
    label:        gen.label,
    description:  gen.description,
    cardCount:    cards.length,
    topCards:     cards.slice(0, topN),
    durationMs,
  });

  return {
    added,
    removed,
    reranked,
    unchanged,
    a: makeSide(a, resultA.cards, durationA),
    b: makeSide(b, resultB.cards, durationB),
  };
}
