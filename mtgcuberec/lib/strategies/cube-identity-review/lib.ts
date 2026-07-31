/**
 * Shared types and helpers for cube-identity-review strategies.
 *
 * A cube-identity-review strategy receives the full card pool and returns a
 * structured report describing the cube's unique character — its dominant
 * themes, archetypes, and colour identity — along with recommendations for
 * reinforcing or refining that identity.
 */

// ---------------------------------------------------------------------------
// Card shape
// ---------------------------------------------------------------------------

export type IdentityCard = {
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

export type IdentityTrait = {
  /** Descriptive name of the trait, e.g. "Graveyard-focused". */
  name: string;
  /** Fraction of cube cards that support this trait (0–1). */
  coverage: number;
  /** Short note on how this trait manifests. */
  notes: string;
};

export type IdentityRecommendation = {
  /** The dimension being addressed, e.g. "Colour balance", "Archetype depth". */
  dimension: string;
  /** A concrete action the cube owner can take. */
  action: string;
  /** Urgency: 'low' | 'medium' | 'high'. */
  priority: 'low' | 'medium' | 'high';
};

export type CubeIdentityReport = {
  /** One-sentence summary of the cube's identity. */
  identitySummary: string;
  /** Top traits that define the cube. */
  dominantTraits: IdentityTrait[];
  /** Traits that exist but are thin and could be cut or deepened. */
  fragmentedTraits: IdentityTrait[];
  /** Actionable recommendations to reinforce or focus the identity. */
  recommendations: IdentityRecommendation[];
};

// ---------------------------------------------------------------------------
// Strategy type
// ---------------------------------------------------------------------------

/**
 * A cube-identity-review strategy function.
 * Receives the full card pool and returns a structured identity report.
 */
export type CubeIdentityReviewStrategy = (cards: IdentityCard[]) => CubeIdentityReport;

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

export function isLand(c: IdentityCard): boolean {
  return c.type.toLowerCase().includes('land');
}

export function isCreature(c: IdentityCard): boolean {
  return c.type.toLowerCase().includes('creature');
}

/**
 * Returns the fraction of non-land cards that mention a given keyword
 * (case-insensitive oracle text + type line search).
 */
export function keywordDensity(cards: IdentityCard[], keyword: string): number {
  const nonLands = cards.filter(c => !isLand(c));
  if (!nonLands.length) return 0;
  const kw = keyword.toLowerCase();
  const hits = nonLands.filter(c =>
    ((c.oracleText ?? '') + ' ' + c.type).toLowerCase().includes(kw)
  ).length;
  return hits / nonLands.length;
}
