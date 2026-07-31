/**
 * Shared types and helpers for cube-analysis strategies.
 *
 * A cube-analysis strategy receives the full card pool of an existing cube
 * and returns a structured report describing its balance, composition, and
 * potential issues.
 */

// ---------------------------------------------------------------------------
// Card shape
// ---------------------------------------------------------------------------

export type AnalysisCard = {
  scryfallId: string;
  name: string;
  manaCost: string | null;
  cmc: number;
  colors: string[];
  colorIdentity: string[];
  type: string;
  oracleText: string | null;
  rarity: string;
  set: string;
  prices: { usd?: string | null } | null;
};

// ---------------------------------------------------------------------------
// Report shape
// ---------------------------------------------------------------------------

export type ColorDistribution = Record<string, number>;

export type ManaCurve = {
  /** cmc → card count */
  buckets: Record<number, number>;
  averageCmc: number;
};

export type ArchetypeSupport = {
  archetype: string;
  cardCount: number;
  coverage: number; // 0–1 fraction of archetype keyword hits
};

export type AnalysisReport = {
  /** Total cards in the cube. */
  totalCards: number;
  /** Count by card type category. */
  typeBreakdown: {
    creatures: number;
    instants: number;
    sorceries: number;
    enchantments: number;
    artifacts: number;
    planeswalkers: number;
    lands: number;
    other: number;
  };
  /** Non-land cards per colour (W/U/B/R/G/C). */
  colorDistribution: ColorDistribution;
  /** Mana curve for non-land cards. */
  manaCurve: ManaCurve;
  /** Rarity distribution. */
  rarityDistribution: Record<string, number>;
  /** Detected archetype support signals. */
  archetypeSupport: ArchetypeSupport[];
  /** Human-readable findings and recommendations. */
  findings: string[];
};

// ---------------------------------------------------------------------------
// Strategy type
// ---------------------------------------------------------------------------

/**
 * A cube-analysis strategy function.
 * Receives the cube's card pool and returns a structured analysis report.
 */
export type CubeAnalysisStrategy = (cards: AnalysisCard[]) => AnalysisReport;

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

export function isLand(c: AnalysisCard): boolean {
  return c.type.toLowerCase().includes('land');
}

export function isCreature(c: AnalysisCard): boolean {
  return c.type.toLowerCase().includes('creature');
}

export function usdPrice(c: AnalysisCard): number {
  const v = c.prices?.usd;
  if (!v) return 0;
  const n = parseFloat(v);
  return isNaN(n) ? 0 : n;
}

export function rarityRank(rarity: string): number {
  switch (rarity.toLowerCase()) {
    case 'mythic':   return 4;
    case 'rare':     return 3;
    case 'uncommon': return 2;
    default:         return 1;
  }
}
