/**
 * lib/audit/recommendations.ts
 *
 * Produce up to 5 actionable recommendations for the MVP report (section 7.5).
 * Recommendations are derived from findings and composition, not from an LLM.
 */

import type { AuditFinding, AuditRecommendation, AuditCompositionMetric, AuditOptions } from './contracts';

export function buildRecommendations(params: {
  findings: AuditFinding[];
  composition: AuditCompositionMetric[];
  options: AuditOptions;
}): AuditRecommendation[] {
  const { findings, composition } = params;
  const recs: AuditRecommendation[] = [];

  // Surface investigation prompts for CRITICAL findings first
  for (const finding of findings) {
    if (recs.length >= 5) break;
    if (finding.severity === 'CRITICAL') {
      recs.push({
        type: 'INVESTIGATE',
        reason: `[${finding.code}] ${finding.recommendedAction ?? finding.explanation}`,
      });
    }
  }

  // Then WARNING findings
  for (const finding of findings) {
    if (recs.length >= 5) break;
    if (finding.severity === 'WARNING') {
      recs.push({
        type: 'INVESTIGATE',
        reason: `[${finding.code}] ${finding.recommendedAction ?? finding.explanation}`,
      });
    }
  }

  // Composition-specific suggestions
  for (const metric of composition) {
    if (recs.length >= 5) break;
    if (metric.healthScore < 40 && metric.findings.length > 0) {
      recs.push({
        type: 'INVESTIGATE',
        reason: metric.findings[0]!,
      });
    }
  }

  return recs.slice(0, 5);
}
