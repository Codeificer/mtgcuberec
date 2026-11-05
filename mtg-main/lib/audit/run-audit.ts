/**
 * lib/audit/run-audit.ts
 *
 * Orchestrator: runs parse → resolve → score → recommend → persist.
 * Called by the background job (or inline in the tRPC mutation for MVP slice 1).
 *
 * React components and route handlers must not implement scoring logic (section 12.2).
 */

import { db } from '@/lib/db';
import { parseList } from './parse-list';
import { resolveCards } from './resolve-cards';
import { computeImportConfidence, computeHealthScore, buildFindings } from './scoring';
import { buildRecommendations } from './recommendations';
import { AUDIT_V1_PROFILE_KEY } from './scoring-profiles/audit-v1';
import type { AuditOptions, AuditReport, ResolvedAuditCard, ResolutionIssue } from './contracts';

// ---------------------------------------------------------------------------
// Pipeline stages
// ---------------------------------------------------------------------------

export type AuditStage =
  | 'READING_LIST'
  | 'MATCHING_CARDS'
  | 'MEASURING_COMPOSITION'
  | 'FINDING_ARCHETYPES'
  | 'PREPARING_RECOMMENDATIONS'
  | 'COMPLETE'
  | 'FAILED';

// ---------------------------------------------------------------------------
// Main orchestrator
// ---------------------------------------------------------------------------

export async function runAudit(params: {
  auditId: string;
  text: string;
  options: AuditOptions;
}): Promise<void> {
  const { auditId, text, options } = params;

  const updateStatus = async (status: string, extra?: object) => {
    await db.cubeAudit.update({
      where: { id: auditId },
      data: { status, ...extra, updatedAt: new Date() },
    });
  };

  try {
    // Stage 1: Reading list
    await updateStatus('RESOLVING');

    const parsed = parseList(text);

    if (!parsed.lines.length) {
      await updateStatus('FAILED', { failureCode: 'EMPTY_LIST' });
      return;
    }

    // Stage 2: Matching cards
    const { resolved, issues } = await resolveCards(parsed.lines);

    const isProvisionalResult =
      issues.filter(i => i.status === 'AMBIGUOUS').length > 0;

    if (isProvisionalResult) {
      await updateStatus('NEEDS_INPUT', {
        normalizedCards: resolved,
        resolutionIssues: issues,
      });
      return;
    }

    // Stage 3: Measuring composition
    await updateStatus('ANALYZING', {
      normalizedCards: resolved,
      resolutionIssues: issues,
    });

    const resolvedNonBasic = resolved.filter(r => r.section !== 'BASICS');
    const resolvedQuantity = resolved.reduce((s, r) => s + r.quantity, 0);
    const unresolvedCount = issues.filter(i => i.status === 'UNRESOLVED').length;
    const ambiguousCount = issues.filter(i => i.status === 'AMBIGUOUS').length;

    const { score: importConfidence, label: importConfidenceLabel } = computeImportConfidence({
      parsedTotalQuantity: parsed.totalQuantity,
      resolvedQuantity,
      resolvedCount: resolved.length,
      ambiguousCount,
      duplicateOracleCount: 0, // tracked via oracle deduplication in resolve step
      unresolvedCount,
    });

    // Stage 4: Archetypes and composition
    const { healthScore, healthScoreLabel, composition, strategyVersions } =
      await computeHealthScore(resolved, parsed.totalQuantity);

    // Stage 5: Recommendations
    const findings = buildFindings(composition, issues);
    const recommendations = buildRecommendations({ findings, composition, options });

    const isProvisional =
      healthScoreLabel === 'PROVISIONAL' ||
      importConfidenceLabel === 'PROVISIONAL' ||
      resolved.length < 180;

    const report: AuditReport = {
      resolvedCount: resolved.length,
      resolvedNonBasicCount: resolvedNonBasic.length,
      totalQuantity: parsed.totalQuantity,
      unresolvedCount,
      ambiguousCount,
      duplicateOracleCount: 0,
      targetSize: options.targetSize ?? parsed.totalQuantity,
      isProvisional,
      scores: {
        importConfidence,
        importConfidenceLabel,
        healthScore,
        healthScoreLabel,
      },
      composition,
      findings,
      recommendations,
      strategyVersions: {
        ...strategyVersions,
        scoringProfile: AUDIT_V1_PROFILE_KEY,
      },
      scoringProfileKey: AUDIT_V1_PROFILE_KEY,
      createdAt: new Date().toISOString(),
    };

    await updateStatus('COMPLETED', {
      report,
      strategyVersions: report.strategyVersions,
    });
  } catch (err) {
    console.error(`[run-audit] Audit ${auditId} failed:`, err);
    await updateStatus('FAILED', { failureCode: 'INTERNAL_ERROR' }).catch(() => {});
  }
}

/**
 * Resume an audit after the user resolves ambiguous/unmatched cards.
 * Merges user-supplied resolutions into the existing normalizedCards.
 */
export async function resumeAudit(params: {
  auditId: string;
  resolvedCards: ResolvedAuditCard[];
  remainingIssues: ResolutionIssue[];
  options: AuditOptions;
  rawText?: string;
}): Promise<void> {
  const { auditId, resolvedCards, remainingIssues, options } = params;

  // Persist merged resolution state and re-run analysis
  await db.cubeAudit.update({
    where: { id: auditId },
    data: {
      status: 'ANALYZING',
      normalizedCards: resolvedCards,
      resolutionIssues: remainingIssues,
      updatedAt: new Date(),
    },
  });

  const unresolvedCount = remainingIssues.filter(i => i.status === 'UNRESOLVED').length;
  const ambiguousCount = remainingIssues.filter(i => i.status === 'AMBIGUOUS').length;
  const resolvedQuantity = resolvedCards.reduce((s, r) => s + r.quantity, 0);
  const resolvedNonBasic = resolvedCards.filter(r => r.section !== 'BASICS');

  const { score: importConfidence, label: importConfidenceLabel } = computeImportConfidence({
    parsedTotalQuantity: resolvedQuantity + unresolvedCount,
    resolvedQuantity,
    resolvedCount: resolvedCards.length,
    ambiguousCount,
    duplicateOracleCount: 0,
    unresolvedCount,
  });

  const { healthScore, healthScoreLabel, composition, strategyVersions } =
    await computeHealthScore(resolvedCards, resolvedQuantity + unresolvedCount);

  const findings = buildFindings(composition, remainingIssues);
  const recommendations = buildRecommendations({ findings, composition, options });

  const isProvisional =
    healthScoreLabel === 'PROVISIONAL' ||
    importConfidenceLabel === 'PROVISIONAL' ||
    resolvedCards.length < 180;

  const report: AuditReport = {
    resolvedCount: resolvedCards.length,
    resolvedNonBasicCount: resolvedNonBasic.length,
    totalQuantity: resolvedQuantity + unresolvedCount,
    unresolvedCount,
    ambiguousCount,
    duplicateOracleCount: 0,
    targetSize: options.targetSize ?? resolvedQuantity,
    isProvisional,
    scores: {
      importConfidence,
      importConfidenceLabel,
      healthScore,
      healthScoreLabel,
    },
    composition,
    findings,
    recommendations,
    strategyVersions: {
      ...strategyVersions,
      scoringProfile: AUDIT_V1_PROFILE_KEY,
    },
    scoringProfileKey: AUDIT_V1_PROFILE_KEY,
    createdAt: new Date().toISOString(),
  };

  await db.cubeAudit.update({
    where: { id: auditId },
    data: {
      status: 'COMPLETED',
      report,
      strategyVersions: report.strategyVersions,
      updatedAt: new Date(),
    },
  });
}
