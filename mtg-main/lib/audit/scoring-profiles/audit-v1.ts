/**
 * lib/audit/scoring-profiles/audit-v1.ts
 *
 * Health-score weights and thresholds for the initial audit scoring profile.
 * Weights and thresholds belong here, not in a component (section 10.2).
 *
 * All weights must sum to 100.
 */

export const AUDIT_V1_PROFILE_KEY = 'audit-v1';

/**
 * Per-metric weights.
 * Keys are the metric strategy keys from cube-metrics registry (AUD-FR-021).
 * The 'fixing-density-v1' and 'archetype-viability-v1' keys are new metrics
 * added for the audit pipeline (AUD-FR-022).
 */
export const HEALTH_WEIGHTS: Record<string, number> = {
  'color-balance-v1':         15,
  'mana-curve-analysis-v1':   15,
  'card-type-distribution-v1': 10,
  'creature-density-v1':       10,
  'interaction-density-v1':    15,
  'removal-density-v1':        10,
  'fixing-density-v1':         10,
  'archetype-viability-v1':    15,
};

/** Total must equal 100. Validated at startup. */
export const TOTAL_WEIGHT = Object.values(HEALTH_WEIGHTS).reduce((a, b) => a + b, 0);

if (TOTAL_WEIGHT !== 100) {
  throw new Error(`[audit-v1] Health weights must sum to 100; got ${TOTAL_WEIGHT}`);
}

/**
 * Import-confidence thresholds.
 * (Section 10.3)
 */
export const CONFIDENCE_THRESHOLDS = {
  /** Below this resolved-ratio → do not display health score at all. */
  MIN_RATIO_FOR_SCORE: 0.6,
  /** Below this resolved-ratio → score is PROVISIONAL. */
  MIN_RATIO_FOR_STANDARD: 0.95,
  /** Below this resolved non-basic count → score is PROVISIONAL. */
  MIN_NON_BASICS_FOR_STANDARD: 180,
  /** Minimum evidence cards for confidence >= 0.7 (AUD-FR-026/10.3). */
  MIN_EVIDENCE_CARDS: 8,
} as const;

/**
 * Provisional threshold for reports (AUD-FR-026):
 * fewer than 180 resolved non-basic cards OR < 95% resolution.
 */
export const PROVISIONAL_NON_BASIC_MIN = 180;
export const PROVISIONAL_RESOLUTION_MIN = 0.95;

/**
 * Guest-report TTL in hours.
 */
export const GUEST_TTL_HOURS = 24;

/**
 * Authenticated-report TTL in days.
 */
export const AUTH_TTL_DAYS = 90;
