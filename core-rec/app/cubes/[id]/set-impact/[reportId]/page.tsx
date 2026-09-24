'use client';

/**
 * app/cubes/[id]/set-impact/[reportId]/page.tsx
 *
 * Full report detail view: header summary, per-recommendation cards,
 * decision controls (Shortlist / Dismiss / Not Relevant),
 * bulk selection, and draft-update handoff.
 *
 * Spec §7.4 / §7.5.
 */

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import {
  ArrowLeft, Star, XCircle, Flag, GitCompare, AlertTriangle, RefreshCw,
  CheckCircle2,
} from 'lucide-react';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatDate(d: string | Date | null | undefined) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

const DECISION_LABELS: Record<string, { label: string; color: string }> = {
  NEW:          { label: 'Pending',      color: 'bg-slate-100 text-slate-600' },
  SHORTLISTED:  { label: 'Shortlisted',  color: 'bg-green-100 text-green-800' },
  DISMISSED:    { label: 'Dismissed',    color: 'bg-red-100 text-red-700' },
  NOT_RELEVANT: { label: 'Not relevant', color: 'bg-slate-100 text-slate-500' },
};

const REASON_LABELS: Record<string, string> = {
  ARCHETYPE_MATCH:    'Archetype match',
  ROLE_MATCH:         'Role match',
  CURVE_FIT:          'Curve fit',
  COLOR_FIT:          'Color fit',
  INTERACTION_UPGRADE:'Interaction upgrade',
  REMOVAL_UPGRADE:    'Removal upgrade',
  FIXING_UPGRADE:     'Fixing upgrade',
  BUDGET_FIT:         'Budget fit',
  DRAFT_DATA_SUPPORT: 'Draft data',
  LOW_EVIDENCE:       'Low evidence',
};

// ---------------------------------------------------------------------------
// Decision controls component
// ---------------------------------------------------------------------------

function DecisionControls({
  recId, cubeId, reportId, current,
  onChanged,
}: {
  recId: string; cubeId: string; reportId: string; current: string;
  onChanged: (decision: string) => void;
}) {
  const utils = trpc.useUtils();
  const { mutate, isPending } = trpc.setImpact.updateDecision.useMutation({
    onSuccess: () => {
      utils.setImpact.getReport.invalidate({ cubeId, reportId });
    },
  });

  const decide = (decision: string) => {
    mutate({ cubeId, reportId, recommendationId: recId, decision: decision as any });
    onChanged(decision);
  };

  return (
    <div className="flex flex-wrap gap-2 mt-3" role="group" aria-label="Recommendation decision">
      <Button
        variant={current === 'SHORTLISTED' ? 'default' : 'outline'}
        size="sm"
        disabled={isPending}
        onClick={() => decide(current === 'SHORTLISTED' ? 'NEW' : 'SHORTLISTED')}
        aria-pressed={current === 'SHORTLISTED'}
      >
        <Star className="mr-1 h-3 w-3" />
        Shortlist
      </Button>
      <Button
        variant={current === 'DISMISSED' ? 'destructive' : 'outline'}
        size="sm"
        disabled={isPending}
        onClick={() => decide(current === 'DISMISSED' ? 'NEW' : 'DISMISSED')}
        aria-pressed={current === 'DISMISSED'}
      >
        <XCircle className="mr-1 h-3 w-3" />
        Dismiss
      </Button>
      <Button
        variant={current === 'NOT_RELEVANT' ? 'secondary' : 'outline'}
        size="sm"
        disabled={isPending}
        onClick={() => decide(current === 'NOT_RELEVANT' ? 'NEW' : 'NOT_RELEVANT')}
        aria-pressed={current === 'NOT_RELEVANT'}
      >
        <Flag className="mr-1 h-3 w-3" />
        Not relevant
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Single recommendation card
// ---------------------------------------------------------------------------

function RecommendationCard({
  rec, cubeId, reportId, selected, onToggleSelect,
}: {
  rec: any; cubeId: string; reportId: string; selected: boolean;
  onToggleSelect: (id: string) => void;
}) {
  const [localDecision, setLocalDecision] = useState<string>(rec.decision);

  useEffect(() => setLocalDecision(rec.decision), [rec.decision]);

  const decisionMeta = DECISION_LABELS[localDecision] ?? { label: 'Pending', color: 'bg-slate-100 text-slate-600' };
  const reasonCodes: string[] = Array.isArray(rec.reasonCodes) ? rec.reasonCodes : [];
  const caveats: string[] = Array.isArray(rec.caveats) ? rec.caveats : [];

  return (
    <Card
      className={`transition-colors ${selected ? 'ring-2 ring-primary' : ''}`}
      aria-label={`Recommendation ${rec.rank}: ${rec.addScryfallId}`}
    >
      <CardHeader className="pb-2 pt-4">
        <div className="flex items-start gap-3">
          {/* Checkbox for bulk selection (shortlisted only) */}
          {localDecision === 'SHORTLISTED' && (
            <Checkbox
              id={`sel-${rec.id}`}
              checked={selected}
              onCheckedChange={() => onToggleSelect(rec.id)}
              aria-label={`Select recommendation ${rec.rank} for draft update`}
            />
          )}
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground font-medium">#{rec.rank}</span>
                <span
                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${decisionMeta.color}`}
                >
                  {decisionMeta.label}
                </span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <span>
                  <span className="text-muted-foreground text-xs">Fit</span>{' '}
                  <strong>{rec.fitScore}</strong>
                  <span className="text-muted-foreground">/100</span>
                </span>
                <span>
                  <span className="text-muted-foreground text-xs">Confidence</span>{' '}
                  <strong>{Math.round(rec.confidence * 100)}%</strong>
                </span>
              </div>
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-3 pb-4">
        {/* Add / cut pair */}
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-medium">Add:</span>
          <code className="rounded bg-muted px-1 py-0.5 text-xs">{rec.addScryfallId}</code>
          {rec.suggestedCutScryfallId ? (
            <>
              <GitCompare className="h-3 w-3 text-muted-foreground" aria-hidden />
              <span className="text-muted-foreground">Cut:</span>
              <code className="rounded bg-muted px-1 py-0.5 text-xs">{rec.suggestedCutScryfallId}</code>
              <span
                className="sr-only"
              >
                {`Compare ${rec.addScryfallId} with suggested cut ${rec.suggestedCutScryfallId}`}
              </span>
            </>
          ) : (
            <span className="text-muted-foreground text-xs">No responsible cut identified.</span>
          )}
        </div>

        {/* Evidence chips */}
        <div className="flex flex-wrap gap-1" aria-label="Evidence">
          {reasonCodes.map((code: string) => (
            <span
              key={code}
              className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground"
            >
              {REASON_LABELS[code] ?? code}
            </span>
          ))}
        </div>

        {/* Explanation */}
        {rec.explanation && (
          <p className="text-sm text-muted-foreground leading-relaxed">{rec.explanation}</p>
        )}

        {/* Caveats */}
        {caveats.length > 0 && (
          <div className="rounded-md bg-yellow-50 border border-yellow-100 px-3 py-2 space-y-1">
            {caveats.map((c: string, i: number) => (
              <p key={i} className="text-xs text-yellow-800 flex items-start gap-1">
                <AlertTriangle className="h-3 w-3 mt-0.5 shrink-0" aria-hidden />
                {c}
              </p>
            ))}
          </div>
        )}

        {/* Decision controls */}
        <DecisionControls
          recId={rec.id}
          cubeId={cubeId}
          reportId={reportId}
          current={localDecision}
          onChanged={setLocalDecision}
        />
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Draft update dialog
// ---------------------------------------------------------------------------

function CreateDraftDialog({
  open, onClose, cubeId, reportId, selectedIds,
}: {
  open: boolean; onClose: () => void;
  cubeId: string; reportId: string; selectedIds: string[];
}) {
  const utils = trpc.useUtils();
  const { mutate, isPending, error } = trpc.setImpact.createDraftUpdate.useMutation({
    onSuccess: () => {
      utils.setImpact.getReport.invalidate({ cubeId, reportId });
      onClose();
    },
  });

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent aria-describedby="draft-dialog-desc">
        <DialogHeader>
          <DialogTitle>Create draft update</DialogTitle>
        </DialogHeader>
        <p id="draft-dialog-desc" className="text-sm text-muted-foreground">
          This will create a draft <code>CubeUpdate</code> with {selectedIds.length} add{selectedIds.length !== 1 ? 's' : ''} and their suggested cuts.
          Cube cards are not changed until you publish the update.
        </p>
        {error && (
          <p className="text-sm text-destructive">{error.message}</p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isPending}>Cancel</Button>
          <Button
            disabled={isPending || selectedIds.length === 0}
            onClick={() => mutate({ cubeId, reportId, recommendationIds: selectedIds })}
          >
            {isPending ? 'Creating…' : 'Create draft'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function SetImpactReportPage() {
  const params = useParams();
  const router = useRouter();
  const { status: authStatus } = useSession();
  const cubeId = params.id as string;
  const reportId = params.reportId as string;

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [draftDialogOpen, setDraftDialogOpen] = useState(false);

  const utils = trpc.useUtils();
  const { mutate: markOpened } = trpc.setImpact.markOpened.useMutation();
  const { mutate: regenerate, isPending: isRegenerating } = trpc.setImpact.regenerate.useMutation({
    onSuccess: () => utils.setImpact.getReport.invalidate({ cubeId, reportId }),
  });

  const {
    data: report,
    isLoading,
    error,
  } = trpc.setImpact.getReport.useQuery(
    { cubeId, reportId },
    {
      enabled: authStatus === 'authenticated',
      retry: false,
    }
  );

  // Mark as opened on first load
  useEffect(() => {
    if (report && !report.openedAt) {
      markOpened({ cubeId, reportId });
    }
  }, [report?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleSelect = (id: string) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  if (authStatus === 'unauthenticated') {
    router.push('/auth/signin');
    return null;
  }

  if (error?.data?.code === 'FORBIDDEN') {
    return (
      <div className="container max-w-3xl space-y-4 py-16 text-center">
        <p className="text-muted-foreground">You don&apos;t have access to this report.</p>
        <Button variant="outline" onClick={() => router.push(`/cubes/${cubeId}/set-impact`)}>Back to reports</Button>
      </div>
    );
  }

  const recommendations: any[] = report?.recommendations ?? [];
  const shortlistedCount = recommendations.filter((r: any) => r.decision === 'SHORTLISTED').length;
  const isStale = (report as any)?.isStale;

  return (
    <div className="container max-w-3xl space-y-6 py-8">
      {/* Back nav */}
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" asChild>
          <Link href={`/cubes/${cubeId}/set-impact`}>
            <ArrowLeft className="mr-1 h-4 w-4" />
            All reports
          </Link>
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-24 w-full rounded-lg" />
          <Skeleton className="h-48 w-full rounded-lg" />
          <Skeleton className="h-48 w-full rounded-lg" />
        </div>
      ) : report ? (
        <>
          {/* Stale warning */}
          {isStale && (
            <div className="flex items-start gap-2 rounded-md border border-orange-200 bg-orange-50 px-3 py-2 text-sm text-orange-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Your cube has changed since this report was generated. The recommendations may not reflect your current cube.
                {' '}
                <button
                  className="underline font-medium"
                  onClick={() => regenerate({ cubeId, setCode: report.setCode })}
                  disabled={isRegenerating}
                >
                  {isRegenerating ? 'Queuing…' : 'Regenerate'}
                </button>
              </span>
            </div>
          )}

          {/* Report header */}
          <div className="space-y-1">
            <h1 className="text-2xl font-bold">
              {(report as any).cardSet?.name ?? report.setCode}
              <span className="ml-2 text-sm font-normal text-muted-foreground uppercase">{report.setCode}</span>
            </h1>
            <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted-foreground">
              <span>Release: {formatDate((report as any).cardSet?.releasedAt)}</span>
              <span>Generated: {formatDate(report.generatedAt)}</span>
              <span>Strategy: {report.strategyKey} rev. {report.revision}</span>
              <span>Evaluated: {report.evaluatedCount} cards</span>
              <span>Recommendations: {report.qualifyingCount}</span>
            </div>
          </div>

          {/* Summary stats */}
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: 'Evaluated', value: report.evaluatedCount },
              { label: 'Eligible', value: report.eligibleCount },
              { label: 'Recommended', value: report.qualifyingCount },
            ].map(({ label, value }) => (
              <Card key={label}>
                <CardContent className="py-3 text-center">
                  <p className="text-2xl font-bold">{value}</p>
                  <p className="text-xs text-muted-foreground">{label}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Bulk action bar */}
          {shortlistedCount > 0 && (
            <div className="flex items-center justify-between rounded-lg border bg-muted/40 px-4 py-3">
              <span className="text-sm">
                {shortlistedCount} shortlisted · {selectedIds.length} selected for draft
              </span>
              <Button
                size="sm"
                disabled={selectedIds.length === 0}
                onClick={() => setDraftDialogOpen(true)}
              >
                Create draft update
              </Button>
            </div>
          )}

          {/* No relevant cards */}
          {report.status === 'NO_RELEVANT_CARDS' && (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                <CheckCircle2 className="mx-auto mb-3 h-8 w-8 opacity-40" />
                <p className="font-medium">No relevant cards found</p>
                <p className="text-sm mt-1">
                  No cards from this set passed the eligibility filters and scoring threshold for your cube.
                  This is a successful result — not a failure.
                </p>
              </CardContent>
            </Card>
          )}

          {/* Recommendations */}
          {recommendations.length > 0 && (
            <div className="space-y-4">
              {recommendations.map((rec: any) => (
                <RecommendationCard
                  key={rec.id}
                  rec={rec}
                  cubeId={cubeId}
                  reportId={reportId}
                  selected={selectedIds.includes(rec.id)}
                  onToggleSelect={toggleSelect}
                />
              ))}
            </div>
          )}

          {/* Regenerate (non-stale) */}
          {!isStale && report.status === 'READY' && (
            <div className="pt-2 text-center">
              <Button
                variant="outline"
                size="sm"
                onClick={() => regenerate({ cubeId, setCode: report.setCode })}
                disabled={isRegenerating}
              >
                <RefreshCw className={`mr-1 h-3 w-3 ${isRegenerating ? 'animate-spin' : ''}`} />
                Regenerate report
              </Button>
              <p className="mt-1 text-xs text-muted-foreground">Rate limited to once per 15 minutes.</p>
            </div>
          )}
        </>
      ) : (
        <p className="text-muted-foreground">Report not found.</p>
      )}

      {/* Draft update dialog */}
      <CreateDraftDialog
        open={draftDialogOpen}
        onClose={() => setDraftDialogOpen(false)}
        cubeId={cubeId}
        reportId={reportId}
        selectedIds={selectedIds}
      />
    </div>
  );
}
