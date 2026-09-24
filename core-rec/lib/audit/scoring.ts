/**
 * lib/audit/scoring.ts
 *
 * Compute Import Confidence and Health Score from resolved audit data.
 * All logic is deterministic and versioned (AUD-FR-024, AUD-FR-025).
 */

import { db } from '@/lib/db';
import { listCubeMetricStrategies } from '@/lib/strategies/cube-metrics';
import type { MetricCard } from '@/lib/strategies/cube-metrics';
import type {
  ResolvedAuditCard,
  ResolutionIssue,
  AuditCompositionMetric,
  AuditFinding,
} from './contracts';
import {
  HEALTH_WEIGHTS,
  CONFIDENCE_THRESHOLDS,
} from './scoring-profiles/audit-v1';

// ---------------------------------------------------------------------------
// Import confidence
// ---------------------------------------------------------------------------

/**
 * Compute Import Confidence (0–100).
 *
 * Factors:
 *  - Resolved-quantity ratio (50 pts max)
 *  - Exact-match ratio among resolved (20 pts max)
 *  - Ambiguity penalty (−5 pts per ambiguous card, min 0)
 *  - Duplicate/oracle-conflict penalty (−5 pts per duplicate, min 0)
 */
export function computeImportConfidence(params: {
  parsedTotalQuantity: number;
  resolvedQuantity: number;
  resolvedCount: number;
  ambiguousCount: number;
  duplicateOracleCount: number;
  unresolvedCount: number;
}): { score: number; label: 'NONE' | 'PROVISIONAL' | 'STANDARD' } {
  const {
    parsedTotalQuantity,
    resolvedQuantity,
    resolvedCount,
    ambiguousCount,
    duplicateOracleCount,
    unresolvedCount,
  } = params;

  if (parsedTotalQuantity === 0) return { score: 0, label: 'NONE' };

  const resolvedRatio = resolvedQuantity / parsedTotalQuantity;

  // Base: up to 80 pts for quantity resolution
  let score = Math.round(resolvedRatio * 80);

  // Up to 20 pts for having set/collector metadata on resolved cards
  // Approximated: if we have few issues, award full 20; scale down by issues
  const totalLines = resolvedCount + ambiguousCount + unresolvedCount;
  const issueRatio = totalLines > 0 ? (ambiguousCount + unresolvedCount) / totalLines : 0;
  score += Math.round((1 - issueRatio) * 20);

  // Penalties
  score -= Math.min(15, ambiguousCount * 2);
  score -= Math.min(5, duplicateOracleCount);

  score = Math.max(0, Math.min(100, score));

  const label =
    resolvedRatio < CONFIDENCE_THRESHOLDS.MIN_RATIO_FOR_SCORE
      ? 'NONE'
      : resolvedRatio < CONFIDENCE_THRESHOLDS.MIN_RATIO_FOR_STANDARD
      ? 'PROVISIONAL'
      : 'STANDARD';

  return { score, label };
}

// ---------------------------------------------------------------------------
// Card enrichment — load MetricCard records for resolved audit cards
// ---------------------------------------------------------------------------

export async function loadMetricCards(
  resolved: ResolvedAuditCard[],
): Promise<MetricCard[]> {
  const ids = resolved.map(r => r.scryfallId);
  if (!ids.length) return [];

  const rows = await db.cardCache.findMany({
    where: { scryfallId: { in: ids } },
    select: {
      scryfallId: true,
      name: true,
      manaCost: true,
      cmc: true,
      colors: true,
      colorIdentity: true,
      type: true,
      oracleText: true,
      rarity: true,
      set: true,
    },
  });

  // Expand by quantity (each strategy receives the full card pool including multiples)
  const cardMap = new Map(rows.map(r => [r.scryfallId, r]));
  const metricCards: MetricCard[] = [];

  for (const auditCard of resolved) {
    const row = cardMap.get(auditCard.scryfallId);
    if (!row) continue;
    for (let i = 0; i < auditCard.quantity; i++) {
      metricCards.push({
        scryfallId: row.scryfallId,
        name: row.name,
        manaCost: row.manaCost,
        cmc: row.cmc,
        colors: row.colors as string[],
        colorIdentity: row.colorIdentity as string[],
        type: row.type,
        oracleText: row.oracleText,
        rarity: row.rarity,
        set: row.set,
      });
    }
  }

  return metricCards;
}

// ---------------------------------------------------------------------------
// Fixing density metric (AUD-FR-022)
// ---------------------------------------------------------------------------

function computeFixingDensity(cards: MetricCard[]): AuditCompositionMetric {
  // Fixing: lands + mana rocks/dorks/fetch effects
  const lands = cards.filter(c => c.type.toLowerCase().includes('land'));
  const landCount = lands.length;
  const totalCards = cards.length || 1;
  const landRatio = landCount / totalCards;

  // Multicolor-enabling lands (basic approximation)
  const fixingLands = lands.filter(l =>
    (l.colorIdentity?.length ?? 0) > 1 ||
    (l.oracleText?.toLowerCase().includes('add') &&
      l.oracleText.toLowerCase().includes('any')) ||
    (l.oracleText?.toLowerCase().includes('fetch')),
  );

  const healthScore = Math.min(100, Math.round((fixingLands.length / Math.max(landCount, 1)) * 100 * 1.5));

  const findings: string[] = [];
  if (fixingLands.length < 8) findings.push('Fixing land count is low; consider adding dual lands or fetch lands.');
  if (landRatio < 0.1) findings.push('Total land count is very low; drafters may struggle with mana.');
  if (landRatio > 0.2) findings.push('High land density may reduce action density.');

  return {
    metricKey: 'fixing-density-v1',
    label: 'Fixing and Land Support',
    healthScore,
    dataPoints: [
      { label: 'Total lands', value: landCount, benchmark: Math.round(totalCards * 0.14) },
      { label: 'Fixing lands', value: fixingLands.length },
      { label: 'Land ratio', value: parseFloat((landRatio * 100).toFixed(1)), benchmark: 14 },
    ],
    findings,
  };
}

// ---------------------------------------------------------------------------
// Archetype viability metric (AUD-FR-022)
// ---------------------------------------------------------------------------

function computeArchetypeViability(cards: MetricCard[]): AuditCompositionMetric {
  // Simple heuristic: count cards per color pair, detect if any pair has
  // enough support (>= 8 non-land cards with both colors in identity)
  const pairs = ['WU', 'WB', 'WR', 'WG', 'UB', 'UR', 'UG', 'BR', 'BG', 'RG'];
  const pairCounts: Record<string, number> = {};

  for (const pair of pairs) {
    const c1 = pair[0]!;
    const c2 = pair[1]!;
    pairCounts[pair] = cards.filter(
      c =>
        !c.type.toLowerCase().includes('land') &&
        c.colorIdentity.includes(c1) &&
        c.colorIdentity.includes(c2),
    ).length;
  }

  const viablePairs = Object.entries(pairCounts).filter(([, n]) => n >= 8);
  const allPairs = Object.entries(pairCounts);
  const viabilityRatio = viablePairs.length / Math.max(allPairs.length, 1);
  const healthScore = Math.round(viabilityRatio * 100);

  const findings: string[] = [];
  if (viablePairs.length < 5) findings.push('Fewer than 5 two-color archetypes have 8+ supporting cards.');
  if (viablePairs.length >= 9) findings.push('Strong two-color archetype coverage across most pairs.');

  return {
    metricKey: 'archetype-viability-v1',
    label: 'Archetype Viability',
    healthScore,
    dataPoints: allPairs.map(([pair, count]) => ({
      label: pair,
      value: count,
      benchmark: 8,
      flagged: count < 8,
    })),
    findings,
  };
}

// ---------------------------------------------------------------------------
// Health score
// ---------------------------------------------------------------------------

export type ComputeHealthResult = {
  healthScore: number | null;
  healthScoreLabel: 'NONE' | 'PROVISIONAL' | 'STANDARD';
  composition: AuditCompositionMetric[];
  strategyVersions: Record<string, string>;
};

export async function computeHealthScore(
  resolved: ResolvedAuditCard[],
  totalQuantity: number,
): Promise<ComputeHealthResult> {
  const resolvedNonBasic = resolved.filter(
    r => r.section !== 'BASICS',
  );
  const resolvedQty = resolvedNonBasic.reduce((s, r) => s + r.quantity, 0);
  const resolvedRatio = totalQuantity > 0 ? resolvedQty / totalQuantity : 0;

  if (resolvedRatio < CONFIDENCE_THRESHOLDS.MIN_RATIO_FOR_SCORE) {
    return {
      healthScore: null,
      healthScoreLabel: 'NONE',
      composition: [],
      strategyVersions: {},
    };
  }

  const metricCards = await loadMetricCards(resolvedNonBasic);
  const strategyVersions: Record<string, string> = {};
  const composition: AuditCompositionMetric[] = [];

  // Run existing six cube-metric strategies
  for (const entry of listCubeMetricStrategies()) {
    const report = entry.fn(metricCards);
    strategyVersions[entry.name] = entry.meta.version ?? '1';
    composition.push({
      metricKey: entry.name,
      label: report.metric,
      healthScore: report.healthScore,
      dataPoints: report.dataPoints,
      findings: report.findings,
    });
  }

  // Run new audit-specific metrics
  const fixing = computeFixingDensity(metricCards);
  const archetypes = computeArchetypeViability(metricCards);
  strategyVersions['fixing-density-v1'] = '1';
  strategyVersions['archetype-viability-v1'] = '1';
  composition.push(fixing, archetypes);

  // Weighted average
  let weightedSum = 0;
  let totalAppliedWeight = 0;
  for (const metric of composition) {
    const weight = HEALTH_WEIGHTS[metric.metricKey] ?? 0;
    weightedSum += metric.healthScore * weight;
    totalAppliedWeight += weight;
  }
  const healthScore =
    totalAppliedWeight > 0 ? Math.round(weightedSum / totalAppliedWeight) : 0;

  const isProvisional =
    resolvedRatio < CONFIDENCE_THRESHOLDS.MIN_RATIO_FOR_STANDARD ||
    resolvedNonBasic.length < CONFIDENCE_THRESHOLDS.MIN_NON_BASICS_FOR_STANDARD;

  return {
    healthScore,
    healthScoreLabel: isProvisional ? 'PROVISIONAL' : 'STANDARD',
    composition,
    strategyVersions,
  };
}

// ---------------------------------------------------------------------------
// Findings from composition
// ---------------------------------------------------------------------------

export function buildFindings(
  composition: AuditCompositionMetric[],
  issues: ResolutionIssue[],
): AuditFinding[] {
  const findings: AuditFinding[] = [];

  // Data quality findings
  if (issues.length > 0) {
    const unresolved = issues.filter(i => i.status === 'UNRESOLVED').length;
    const ambiguous = issues.filter(i => i.status === 'AMBIGUOUS').length;
    if (unresolved > 0) {
      findings.push({
        code: 'DQ_UNRESOLVED',
        category: 'DATA_QUALITY',
        severity: unresolved > 10 ? 'CRITICAL' : 'WARNING',
        confidence: 1.0,
        title: `${unresolved} card${unresolved > 1 ? 's' : ''} could not be resolved`,
        explanation: `${unresolved} lines from the import did not match any card in the database. These are excluded from analysis.`,
        evidence: [{ label: 'Unresolved lines', value: unresolved }],
        recommendedAction: 'Review unresolved lines on the resolution screen and confirm or correct them.',
      });
    }
    if (ambiguous > 0) {
      findings.push({
        code: 'DQ_AMBIGUOUS',
        category: 'DATA_QUALITY',
        severity: 'WARNING',
        confidence: 1.0,
        title: `${ambiguous} card${ambiguous > 1 ? 's' : ''} have ambiguous matches`,
        explanation: 'Multiple printings were found. The first printing was used; confirm to lock in the intended version.',
        evidence: [{ label: 'Ambiguous lines', value: ambiguous }],
        recommendedAction: 'Visit the resolution screen to confirm the intended printing for each ambiguous card.',
      });
    }
  }

  // Composition findings
  for (const metric of composition) {
    if (metric.healthScore < 40) {
      findings.push({
        code: `COMP_LOW_${metric.metricKey.toUpperCase().replace(/-/g, '_')}`,
        category: metricKeyToCategory(metric.metricKey),
        severity: 'CRITICAL',
        confidence: composition.length >= 4 ? 0.85 : 0.6,
        title: `${metric.label} score is very low (${metric.healthScore}/100)`,
        explanation: metric.findings[0] ?? `The ${metric.label} metric is significantly below healthy benchmarks.`,
        evidence: metric.dataPoints.filter(d => d.flagged).map(d => ({ label: d.label, value: d.value })),
        recommendedAction: metric.findings[1] ?? `Review the ${metric.label} section for specific suggestions.`,
      });
    } else if (metric.healthScore < 60) {
      findings.push({
        code: `COMP_WARN_${metric.metricKey.toUpperCase().replace(/-/g, '_')}`,
        category: metricKeyToCategory(metric.metricKey),
        severity: 'WARNING',
        confidence: 0.7,
        title: `${metric.label} is below the healthy range (${metric.healthScore}/100)`,
        explanation: metric.findings[0] ?? `The ${metric.label} metric could be improved.`,
        evidence: metric.dataPoints.filter(d => d.flagged).map(d => ({ label: d.label, value: d.value })),
      });
    }
  }

  // Sort: CRITICAL first, then WARNING, then INFO
  return findings.sort((a, b) => {
    const order = { CRITICAL: 0, WARNING: 1, INFO: 2 };
    return (order[a.severity] ?? 2) - (order[b.severity] ?? 2);
  });
}

function metricKeyToCategory(key: string): AuditFinding['category'] {
  if (key.includes('color')) return 'COLOR';
  if (key.includes('curve')) return 'CURVE';
  if (key.includes('fixing')) return 'FIXING';
  if (key.includes('interaction') || key.includes('removal')) return 'INTERACTION';
  if (key.includes('archetype')) return 'ARCHETYPE';
  return 'COMPOSITION';
}
