/**
 * Seeded Pseudo-Random Number Generator (PRNG)
 *
 * Provides deterministic randomness for strategy candidate selection.
 * Using Mulberry32 — same algorithm as core-rec/lib/strategies/engine.ts
 * to keep the codebase consistent.
 *
 * Given the same seed, the same sequence is always produced.
 */

/**
 * Create a deterministic PRNG from a string seed.
 * Returns a function that produces a number in [0, 1) on each call.
 */
export function makeSeededRng(seed: string): () => number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  let s = h || 1;
  return function next(): number {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 0x100000000;
  };
}

/**
 * Deterministic Fisher-Yates shuffle.
 * Returns a new array (does not mutate the input).
 */
export function seededShuffle<T>(arr: T[], seed: string): T[] {
  const result = [...arr];
  const rng = makeSeededRng(seed);
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = result[i]!;
    result[i] = result[j]!;
    result[j] = tmp;
  }
  return result;
}

/**
 * Pick N random items from arr using a seeded RNG.
 * Returns a new array without mutating the input.
 */
export function seededSample<T>(arr: T[], n: number, seed: string): T[] {
  const shuffled = seededShuffle(arr, seed);
  return shuffled.slice(0, Math.min(n, shuffled.length));
}

/**
 * Build a namespaced seed from a base seed and a context suffix.
 * Ensures different contexts produce independent RNG streams.
 *
 * Example:
 *   namespacedSeed("user-seed-42", "upgrade-this-card") → "user-seed-42:upgrade-this-card"
 */
export function namespacedSeed(baseSeed: string, ...parts: string[]): string {
  return [baseSeed, ...parts].join(":");
}
