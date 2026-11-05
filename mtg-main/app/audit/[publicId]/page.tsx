'use client';

/**
 * app/audit/[publicId]/page.tsx
 *
 * Instant Cube Audit — Processing + Report screen (sections 7.4 and 7.5).
 * Polls status until COMPLETED or FAILED, then renders the full report.
 */

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import type { AuditReport, AuditFinding, AuditCompositionMetric } from '@/lib/audit/contracts';

// ---------------------------------------------------------------------------
// Processing stage display
// ---------------------------------------------------------------------------

const STAGES: Array<{ status: string; label: string; step: number }> = [
  { status: 'PENDING',    label: 'Reading list',                    step: 1 },
  { status: 'RESOLVING',  label: 'Matching cards',                  step: 2 },
  { status: 'ANALYZING',  label: 'Measuring composition',           step: 3 },
  { status: 'ANALYZING',  label: 'Finding archetypes and risks',    step: 4 },
  { status: 'COMPLETED',  label: 'Preparing recommendations',       step: 5 },
];

function ProcessingScreen({ status }: { status: string }) {
  const currentStep = STAGES.findIndex(s => s.status === status);
  const active = Math.max(0, currentStep);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Analyzing your cube…</h1>
        <p className="mt-1 text-muted-foreground">This usually takes less than 5 seconds.</p>
      </div>

      {/* Progress stages — aria-live for screen readers (section 16) */}
      <div
        aria-live="polite"
        aria-label="Audit progress"
        className="space-y-3"
      >
        {STAGES.map((stage, i) => {
          const isDone = i < active;
          const isActive = i === active;
          return (
            <div
              key={i}
              className={`flex items-center gap-3 text-sm ${isDone ? 'text-muted-foreground' : isActive ? 'text-foreground font-medium' : 'text-muted-foreground/50'}`}
              aria-current={isActive ? 'step' : undefined}
            >
              <span className={`size-5 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${isDone ? 'bg-green-500 text-white' : isActive ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
                {isDone ? '✓' : stage.step}
              </span>
              <span>{stage.label}</span>
            </div>
          );
        })}
      </div>

      <Progress value={(active / (STAGES.length - 1)) * 100} aria-label="Audit progress percentage" />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Report sections
// ---------------------------------------------------------------------------

function ScoreCircle({ score, label, provisional }: { score: number | null; label: string; provisional?: boolean }) {
  if (score === null) return (
    <div className="flex flex-col items-center gap-1">
      <div className="size-16 rounded-full border-4 border-muted flex items-center justify-center text-xs text-muted-foreground font-medium">N/A</div>
      <p className="text-xs text-muted-foreground text-center">{label}</p>
    </div>
  );

  const color = score >= 75 ? 'border-green-500 text-green-700' : score >= 50 ? 'border-amber-400 text-amber-700' : 'border-red-500 text-red-700';

  return (
    <div className="flex flex-col items-center gap-1">
      <div className={`size-16 rounded-full border-4 ${color} flex items-center justify-center text-lg font-bold dark:text-inherit`}>
        {score}
      </div>
      <p className="text-xs text-muted-foreground text-center">{label}</p>
      {provisional && <Badge variant="secondary" className="text-xs">Provisional</Badge>}
    </div>
  );
}

const SEVERITY_COLOR: Record<string, string> = {
  CRITICAL: 'border-l-red-500 bg-red-50 dark:bg-red-950/20',
  WARNING:  'border-l-amber-400 bg-amber-50 dark:bg-amber-950/20',
  INFO:     'border-l-blue-400 bg-blue-50 dark:bg-blue-950/20',
};

function FindingCard({ finding }: { finding: AuditFinding }) {
  return (
    <div className={`rounded border-l-4 p-4 space-y-2 ${SEVERITY_COLOR[finding.severity] ?? ''}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="font-medium text-sm">{finding.title}</p>
        <Badge variant={finding.severity === 'CRITICAL' ? 'destructive' : 'secondary'} className="text-xs shrink-0">
          {finding.severity}
        </Badge>
      </div>
      <p className="text-sm text-muted-foreground">{finding.explanation}</p>
      {finding.evidence.length > 0 && (
        <ul className="text-xs text-muted-foreground list-disc list-inside space-y-0.5">
          {finding.evidence.map((e, i) => (
            <li key={i}>{e.label}: <strong>{e.value}</strong></li>
          ))}
        </ul>
      )}
      {finding.recommendedAction && (
        <p className="text-sm italic">{finding.recommendedAction}</p>
      )}
    </div>
  );
}

function MetricRow({ metric }: { metric: AuditCompositionMetric }) {
  const color = metric.healthScore >= 75 ? 'bg-green-500' : metric.healthScore >= 50 ? 'bg-amber-400' : 'bg-red-500';
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium">{metric.label}</span>
        <span className="text-muted-foreground tabular-nums">{metric.healthScore}/100</span>
      </div>
      <div className="h-2 w-full rounded-full bg-muted overflow-hidden" role="progressbar" aria-valuenow={metric.healthScore} aria-valuemin={0} aria-valuemax={100} aria-label={`${metric.label} score`}>
        <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${metric.healthScore}%` }} />
      </div>
      {metric.findings.length > 0 && (
        <p className="text-xs text-muted-foreground">{metric.findings[0]}</p>
      )}
    </div>
  );
}

function ReportScreen({
  report,
  publicId,
  canSave,
}: {
  report: AuditReport;
  publicId: string;
  isOwner: boolean;
  canSave: boolean;
}) {
  const topFindings = report.findings.slice(0, 3);

  return (
    <div className="space-y-8">
      {/* Above the fold: scores + top findings */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Cube Audit Report</h1>
            {report.isProvisional && (
              <Badge variant="secondary" className="mt-1">Provisional — limited data</Badge>
            )}
          </div>
          {canSave ? (
            <Button asChild>
              <Link href={`/audit/${publicId}/save`}>Save as cube →</Link>
            </Button>
          ) : (
            <Button asChild variant="outline">
              <Link href="/auth/signin">Sign in to save</Link>
            </Button>
          )}
        </div>

        {/* Score cards */}
        <div className="flex flex-wrap gap-6 items-start">
          <ScoreCircle
            score={report.scores.healthScore}
            label="Health score"
            provisional={report.scores.healthScoreLabel !== 'STANDARD'}
          />
          <ScoreCircle
            score={report.scores.importConfidence}
            label="Import confidence"
            provisional={report.scores.importConfidenceLabel !== 'STANDARD'}
          />
          <div className="text-sm space-y-1 self-center">
            <p><span className="text-muted-foreground">Resolved: </span><strong>{report.resolvedCount} cards</strong></p>
            <p><span className="text-muted-foreground">Unresolved: </span><strong>{report.unresolvedCount}</strong></p>
            {report.targetSize && (
              <p><span className="text-muted-foreground">Target size: </span><strong>{report.targetSize}</strong></p>
            )}
          </div>
        </div>

        {/* Top 3 findings */}
        {topFindings.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Top findings</p>
            {topFindings.map((f, i) => <FindingCard key={i} finding={f} />)}
          </div>
        )}
      </div>

      <Separator />

      {/* Section 1: Import quality */}
      <section aria-labelledby="section-import">
        <h2 id="section-import" className="text-lg font-semibold mb-3">Import quality</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
          {[
            { label: 'Resolved',    value: report.resolvedCount },
            { label: 'Unresolved',  value: report.unresolvedCount },
            { label: 'Ambiguous',   value: report.ambiguousCount },
            { label: 'Total qty',   value: report.totalQuantity },
          ].map(item => (
            <div key={item.label} className="rounded-lg border p-3 text-center">
              <p className="text-2xl font-bold tabular-nums">{item.value}</p>
              <p className="text-xs text-muted-foreground mt-1">{item.label}</p>
            </div>
          ))}
        </div>
        {report.unresolvedCount > 0 && (
          <div className="mt-3">
            <Button asChild variant="outline" size="sm">
              <Link href={`/audit/${publicId}/resolve`}>Review unresolved cards</Link>
            </Button>
          </div>
        )}
      </section>

      <Separator />

      {/* Section 2: Composition */}
      <section aria-labelledby="section-composition">
        <h2 id="section-composition" className="text-lg font-semibold mb-4">Composition</h2>
        <div className="space-y-4">
          {report.composition.map(metric => (
            <MetricRow key={metric.metricKey} metric={metric} />
          ))}
        </div>
      </section>

      <Separator />

      {/* Section 3: All findings */}
      {report.findings.length > 0 && (
        <section aria-labelledby="section-findings">
          <h2 id="section-findings" className="text-lg font-semibold mb-3">Priority findings</h2>
          <div className="space-y-3">
            {report.findings.map((f, i) => <FindingCard key={i} finding={f} />)}
          </div>
        </section>
      )}

      {/* Section 4: Recommendations */}
      {report.recommendations.length > 0 && (
        <>
          <Separator />
          <section aria-labelledby="section-recs">
            <h2 id="section-recs" className="text-lg font-semibold mb-3">Recommended next steps</h2>
            <ol className="space-y-2 list-decimal list-inside text-sm">
              {report.recommendations.map((r, i) => (
                <li key={i} className="text-muted-foreground">{r.reason}</li>
              ))}
            </ol>
          </section>
        </>
      )}

      <Separator />

      {/* Section 5: Methodology */}
      <section aria-labelledby="section-methodology">
        <h2 id="section-methodology" className="text-lg font-semibold mb-3">Methodology</h2>
        <p className="text-sm text-muted-foreground mb-2">
          Health score is calculated relative to the selected benchmark profile and power intent. It is guidance, not an objective measure of fun or quality.
        </p>
        <div className="rounded-lg border bg-muted/20 p-3 text-xs text-muted-foreground space-y-1">
          <p><strong>Scoring profile:</strong> {report.scoringProfileKey}</p>
          {Object.entries(report.strategyVersions).map(([k, v]) => (
            <p key={k}><strong>{k}:</strong> v{v}</p>
          ))}
        </div>
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function AuditStatusPage() {
  const params = useParams<{ publicId: string }>();
  const publicId = params.publicId;
  const [possessionToken, setPossessionToken] = useState<string | null>(null);

  // Load possession token from sessionStorage on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      setPossessionToken(sessionStorage.getItem(`audit_tok_${publicId}`));
    }
  }, [publicId]);

  const { data, error, isLoading } = trpc.audits.getStatus.useQuery(
    { publicId, possessionToken: possessionToken ?? undefined },
    {
      refetchInterval: data =>
        data?.status === 'COMPLETED' || data?.status === 'FAILED' || data?.status === 'NEEDS_INPUT'
          ? false
          : 2000,
      staleTime: 0,
    },
  );

  if (isLoading) {
    return (
      <div className="container max-w-2xl py-10">
        <div className="h-8 w-48 bg-muted animate-pulse rounded mb-4" />
        <div className="h-4 w-full bg-muted animate-pulse rounded" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="container max-w-2xl py-10">
        <Alert variant="destructive">
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
        <div className="mt-4">
          <Button asChild variant="outline">
            <Link href="/audit">← Start a new audit</Link>
          </Button>
        </div>
      </div>
    );
  }

  const status = data?.status ?? 'PENDING';

  if (status === 'FAILED') {
    return (
      <div className="container max-w-2xl py-10 space-y-4">
        <Alert variant="destructive">
          <AlertTitle>Audit failed</AlertTitle>
          <AlertDescription>
            {data?.failureCode === 'EMPTY_LIST'
              ? 'No card lines were found in the input. Please check your list and try again.'
              : 'An error occurred while analysing your cube. Please try again.'}
          </AlertDescription>
        </Alert>
        <Button asChild variant="outline">
          <Link href="/audit">← Start a new audit</Link>
        </Button>
      </div>
    );
  }

  if (status === 'NEEDS_INPUT') {
    return (
      <div className="container max-w-2xl py-10 space-y-4">
        <Alert>
          <AlertTitle>Review needed</AlertTitle>
          <AlertDescription>
            Some cards could not be automatically resolved. Please confirm the intended cards before the report continues.
          </AlertDescription>
        </Alert>
        <Button asChild>
          <Link href={`/audit/${publicId}/resolve`}>Review ambiguous cards →</Link>
        </Button>
      </div>
    );
  }

  if (status === 'COMPLETED' && data?.report) {
    return (
      <div className="container max-w-2xl py-10">
        <ReportScreen
          report={data.report as unknown as AuditReport}
          publicId={publicId}
          isOwner={data.isOwner ?? false}
          canSave={data.canSave ?? false}
        />
      </div>
    );
  }

  // PENDING / RESOLVING / ANALYZING
  return (
    <div className="container max-w-2xl py-10">
      <ProcessingScreen status={status} />
    </div>
  );
}
