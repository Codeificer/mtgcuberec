/**
 * Shared types and helpers for draft-analytics strategies.
 *
 * Draft-analytics strategies receive historical draft pick data and return
 * structured reports about archetype win-rates, draft diversity, card pick
 * frequencies, and wheel (table-lap) rates.
 */

// ---------------------------------------------------------------------------
// Input data shapes
// ---------------------------------------------------------------------------

/** One card pick recorded during a draft. */
export type PickRecord = {
  /** Scryfall ID of the card picked. */
  scryfallId: string;
  cardName: string;
  /** 0-based pick number within the pack (0 = first pick). */
  pickNumber: number;
  /** 0-based pack number within the draft (0 = first pack). */
  packNumber: number;
  /** Seat index of the drafter who made this pick. */
  seatIndex: number;
  /** Draft session ID — groups picks into the same draft. */
  draftId: string;
};

/** One card that wheeled (passed back to the opener). */
export type WheelRecord = {
  scryfallId: string;
  cardName: string;
  draftId: string;
  packNumber: number;
};

/** Final record for a single deck built in a draft. */
export type DraftDeckRecord = {
  draftId: string;
  seatIndex: number;
  /** Best-known archetype label for this deck. */
  archetype: string;
  /** Win fraction 0–1 for this deck in the post-draft games. */
  winRate: number;
};

// ---------------------------------------------------------------------------
// Report shapes
// ---------------------------------------------------------------------------

export type AnalyticsReport = {
  title: string;
  summary: string;
  /** Data table rows — each row is a labelled set of metrics. */
  rows: Array<Record<string, string | number>>;
  findings: string[];
};

// ---------------------------------------------------------------------------
// Strategy type
// ---------------------------------------------------------------------------

export type DraftAnalyticsStrategy = (
  picks: PickRecord[],
  wheels: WheelRecord[],
  decks: DraftDeckRecord[],
  limit: number,
) => AnalyticsReport;

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

/**
 * Group an array of items by a key-selector function.
 */
export function groupBy<T>(items: T[], keyFn: (item: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const key = keyFn(item);
    const existing = map.get(key);
    if (existing) existing.push(item);
    else map.set(key, [item]);
  }
  return map;
}

/** Mean of an array of numbers. Returns 0 for empty array. */
export function mean(values: number[]): number {
  if (!values.length) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

/** Count occurrences of each value, returned as a Map<value, count>. */
export function countBy<T>(items: T[], keyFn: (item: T) => string): Map<string, number> {
  const map = new Map<string, number>();
  for (const item of items) {
    const k = keyFn(item);
    map.set(k, (map.get(k) ?? 0) + 1);
  }
  return map;
}

/**
 * Calculate the Shannon entropy of a frequency distribution.
 * Higher entropy = more diversity.
 */
export function shannonEntropy(freqs: number[]): number {
  const total = freqs.reduce((a, b) => a + b, 0);
  if (!total) return 0;
  return freqs
    .filter(f => f > 0)
    .reduce((entropy, f) => {
      const p = f / total;
      return entropy - p * Math.log2(p);
    }, 0);
}
