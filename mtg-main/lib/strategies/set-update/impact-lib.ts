/**
 * lib/strategies/set-update/impact-lib.ts
 *
 * Types and helpers specific to the Set-Release Impact Report feature.
 * These extend (but do not replace) the base SetUpdateCard / SetUpdateStrategy shapes.
 */

import type { SetUpdateCard } from './lib';

// ---------------------------------------------------------------------------
// Reason codes (spec §9)
// ---------------------------------------------------------------------------

export type SetImpactReasonCode =
  | 'ARCHETYPE_MATCH'
  | 'ROLE_MATCH'
  | 'CURVE_FIT'
  | 'COLOR_FIT'
  | 'INTERACTION_UPGRADE'
  | 'REMOVAL_UPGRADE'
  | 'FIXING_UPGRADE'
  | 'BUDGET_FIT'
  | 'DRAFT_DATA_SUPPORT'
  | 'LOW_EVIDENCE';

// ---------------------------------------------------------------------------
// Evidence item
// ---------------------------------------------------------------------------

export type SetImpactEvidenceItem = {
  code: string;
  label: string;
  value: string | number;
  contribution?: number;
};

// ---------------------------------------------------------------------------
// Recommendation (spec §9)
// ---------------------------------------------------------------------------

export type SetImpactRecommendation = {
  addScryfallId: string;
  addOracleId: string;
  suggestedCutScryfallId?: string;
  suggestedCutOracleId?: string;
  /** 0–100 ranking value */
  fitScore: number;
  /** 0–1 evidence confidence */
  confidence: number;
  reasonCodes: SetImpactReasonCode[];
  evidence: SetImpactEvidenceItem[];
  caveats: string[];
  explanation: string;
};

// ---------------------------------------------------------------------------
// Card shape extended with oracleId (required for v2)
// ---------------------------------------------------------------------------

export type SetImpactCard = SetUpdateCard & {
  oracleId: string | null;
  /** Whether the cube owner has flagged this as a key card. */
  isKeyCard?: boolean;
};

// ---------------------------------------------------------------------------
// Cube constraints snapshot
// ---------------------------------------------------------------------------

export type CubeConstraintsSnapshot = {
  format: string;
  powerLevel: string;
  singleton: boolean;
  budgetLimit?: number | null;
};

// ---------------------------------------------------------------------------
// Strategy context
// ---------------------------------------------------------------------------

export type SetImpactContext = {
  /** Current cube cards with oracle IDs. */
  cubeCards: SetImpactCard[];
  /** Cards from the new set to evaluate. */
  newSetCards: SetImpactCard[];
  /** Set of oracle IDs already present in the cube (for fast lookup). */
  existingOracleIds: Set<string>;
  /** Cube constraint snapshot for filter/scoring. */
  cubeConstraints: CubeConstraintsSnapshot | null;
  /** Maximum number of recommendations to return (default 10). */
  maxResults?: number;
};

// ---------------------------------------------------------------------------
// Strategy report
// ---------------------------------------------------------------------------

export type SetImpactReport = {
  evaluatedCount: number;
  eligibleCount: number;
  qualifyingCount: number;
  exclusionCounts: Record<string, number>;
  recommendations: SetImpactRecommendation[];
  detectedArchetypes: string[];
  summary: string;
};

// ---------------------------------------------------------------------------
// Strategy function type
// ---------------------------------------------------------------------------

export type SetImpactStrategy = (ctx: SetImpactContext) => SetImpactReport;

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

/** Validates strategy output strictly per spec §9 requirements. */
export function validateSetImpactReport(report: unknown): report is SetImpactReport {
  if (!report || typeof report !== 'object') return false;
  const r = report as Record<string, unknown>;
  if (typeof r.evaluatedCount !== 'number') return false;
  if (typeof r.qualifyingCount !== 'number') return false;
  if (!Array.isArray(r.recommendations)) return false;
  for (const rec of r.recommendations as unknown[]) {
    if (!isValidRecommendation(rec)) return false;
  }
  return true;
}

function isValidRecommendation(rec: unknown): rec is SetImpactRecommendation {
  if (!rec || typeof rec !== 'object') return false;
  const r = rec as Record<string, unknown>;
  return (
    typeof r.addScryfallId === 'string' &&
    typeof r.addOracleId === 'string' &&
    typeof r.fitScore === 'number' &&
    r.fitScore >= 0 && r.fitScore <= 100 &&
    typeof r.confidence === 'number' &&
    r.confidence >= 0 && r.confidence <= 1 &&
    Array.isArray(r.reasonCodes) &&
    Array.isArray(r.evidence) &&
    Array.isArray(r.caveats) &&
    typeof r.explanation === 'string'
  );
}
