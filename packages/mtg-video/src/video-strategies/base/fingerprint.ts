/**
 * Candidate Fingerprint Utilities
 *
 * A candidate fingerprint is a stable string derived from:
 *   strategy id + sorted card IDs + relevant configuration key
 *
 * Properties:
 *   - Same input always → same fingerprint (deterministic)
 *   - Order-independent for card sets (sorted)
 *   - Near-duplicate detection: Card A vs Card B ≈ Card B vs Card A
 *
 * The fingerprint is stored alongside generated video metadata so the
 * system can prevent regenerating the same content within a cooldown window.
 */

/**
 * Build a stable fingerprint for a candidate.
 *
 * @param strategyId  - The strategy's kebab-case id
 * @param cardIds     - All card scryfallIds referenced (primary + secondary)
 * @param configKey   - Optional short key representing relevant config (e.g. "budget-1-5-20")
 */
export function buildCandidateFingerprint(
  strategyId: string,
  cardIds: string[],
  configKey?: string
): string {
  const sortedIds = [...cardIds].sort().join("|");
  const parts = [strategyId, sortedIds];
  if (configKey) parts.push(configKey);
  return parts.join("::");
}

/**
 * Check whether two fingerprints represent the same or equivalent content.
 *
 * For two-card comparison strategies (upgrade, overplayed/underplayed, etc.)
 * Card A vs Card B should be treated as equivalent to Card B vs Card A
 * unless the strategy explicitly uses directionality.
 *
 * Since buildCandidateFingerprint sorts card IDs, this is already
 * handled automatically. This function exists for explicit documentation.
 */
export function fingerprintsAreEquivalent(fp1: string, fp2: string): boolean {
  return fp1 === fp2;
}

/**
 * Given a set of recently-generated fingerprints, determine whether
 * a candidate fingerprint is considered a duplicate.
 */
export function isDuplicateCandidate(
  fingerprint: string,
  recentFingerprints: Set<string>
): boolean {
  return recentFingerprints.has(fingerprint);
}
