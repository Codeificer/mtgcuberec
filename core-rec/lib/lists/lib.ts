/**
 * Shared types for card list generators.
 */

export type ListCard = {
  scryfallId: string;
  name: string;
  meta?: Record<string, unknown>;
};

export type GeneratedList = {
  cards: ListCard[];
};

/**
 * A list generator function.
 * Receives the Prisma db client and returns a generated list.
 */
export type ListGenerator = (db: any) => Promise<GeneratedList>;

export type ListGeneratorEntry = {
  /** Stable key stored in CardList.generatorKey */
  key: string;
  /**
   * Version string for this strategy (e.g. 'v1', 'v2').
   * When multiple versions of the same strategy exist, register them with
   * different keys (e.g. 'top-cube-cards@v1', 'top-cube-cards@v2') and the
   * same `version` field so the AB test UI can group them.
   */
  version: string;
  /** Short human-readable label */
  label: string;
  /** Description shown in the UI */
  description: string;
  /** Folder the list will be filed under */
  folder: string;
  fn: ListGenerator;
};

// ---------------------------------------------------------------------------
// AB-test result types
// ---------------------------------------------------------------------------

/** A card that moved position between two generator runs. */
export type ABRankedCard = {
  scryfallId: string;
  name: string;
  rankA: number;
  rankB: number;
  /** Positive = moved up, negative = moved down. */
  delta: number;
};

/** Per-generator summary returned from an AB comparison. */
export type ABSide = {
  generatorKey: string;
  version: string;
  label: string;
  description: string;
  cardCount: number;
  /** Top-N cards from this generator (position 0-based). */
  topCards: ListCard[];
  /** Wall-clock time in milliseconds the generator took to run. */
  durationMs: number;
};

export type ABTestResult = {
  /** Cards present in B but not A. */
  added: ListCard[];
  /** Cards present in A but not B. */
  removed: ListCard[];
  /**
   * Cards that appear in both but changed rank.
   * Sorted by absolute delta descending (biggest movers first).
   */
  reranked: ABRankedCard[];
  /** Cards that appear in both at the same rank. */
  unchanged: number;
  a: ABSide;
  b: ABSide;
};
