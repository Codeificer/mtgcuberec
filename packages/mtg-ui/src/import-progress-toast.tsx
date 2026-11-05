'use client';

/**
 * ImportProgressToast
 *
 * Floating panel (bottom-right) that renders one card per active/completed
 * import job. Survives route changes because it lives in the root layout.
 *
 * This component is data-agnostic: it accepts `jobs` and `dismissJob` as props
 * so the caller decides how to source the job list (context, state, etc.).
 */

import { Progress } from './ui/progress';
import { CheckCircle2, XCircle, Loader2, X, AlertTriangle } from 'lucide-react';
import Link from 'next/link';

// ── Types ─────────────────────────────────────────────────────────────────────

export type ImportJobPhase = 'fetching' | 'adding' | 'done' | 'error';

export interface ImportJob {
  id: string;
  /** Slug used to build the "View cube" link */
  cubeSlug: string;
  cubeName: string;
  total: number;
  fetched: number;
  notFound: string[];
  phase: ImportJobPhase;
  addedCount?: number;
  warning?: string;
  error?: string;
}

// ── Sub-component ─────────────────────────────────────────────────────────────

function JobCard({ job, onDismiss }: { job: ImportJob; onDismiss: () => void }) {
  const progressPct =
    job.phase === 'adding' || job.phase === 'done' || job.phase === 'error'
      ? 100
      : job.total > 0
        ? Math.round(((job.fetched + job.notFound.length) / job.total) * 100)
        : 0;

  const label =
    job.phase === 'fetching'
      ? `Looking up cards… ${job.fetched + job.notFound.length} / ${job.total}`
      : job.phase === 'adding'
        ? 'Adding cards to cube…'
        : job.phase === 'done'
          ? `Done — ${job.addedCount ?? 0} card${(job.addedCount ?? 0) !== 1 ? 's' : ''} added`
          : `Error: ${job.error}`;

  const isDone = job.phase === 'done' || job.phase === 'error';
  const isError = job.phase === 'error';

  return (
    <div className="w-72 rounded-lg border bg-background shadow-lg">
      <div className="flex items-start justify-between gap-2 px-3 pt-3 pb-1">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          {isError ? (
            <XCircle className="h-4 w-4 shrink-0 text-destructive" />
          ) : isDone ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" />
          ) : (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />
          )}
          <span className="truncate text-xs font-medium">{job.cubeName}</span>
        </div>
        {isDone && (
          <button onClick={onDismiss} className="rounded p-0.5 text-muted-foreground hover:text-foreground" aria-label="Dismiss">
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      <div className="px-3 pb-1">
        <p className="mb-1.5 text-xs text-muted-foreground">{label}</p>
        {!isDone && <Progress value={progressPct} className="h-1.5" />}
      </div>
      {job.phase === 'done' && (
        <div className="border-t px-3 py-2 space-y-1">
          {job.warning && (
            <p className="flex items-start gap-1 text-[11px] text-amber-700">
              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />{job.warning}
            </p>
          )}
          {job.notFound.length > 0 && (
            <p className="text-[11px] text-muted-foreground">
              {job.notFound.length} card{job.notFound.length !== 1 ? 's' : ''} not found:{' '}
              {job.notFound.slice(0, 3).join(', ')}
              {job.notFound.length > 3 ? ` +${job.notFound.length - 3} more` : ''}
            </p>
          )}
          <Link
            href={`/cubes/${job.cubeSlug}`}
            className="text-[11px] font-medium text-primary underline-offset-2 hover:underline"
            onClick={onDismiss}
          >
            View cube →
          </Link>
        </div>
      )}
    </div>
  );
}

// ── Main export ───────────────────────────────────────────────────────────────

export interface ImportProgressToastProps {
  jobs: ImportJob[];
  dismissJob: (id: string) => void;
}

export function ImportProgressToast({ jobs, dismissJob }: ImportProgressToastProps) {
  if (jobs.length === 0) return null;
  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2">
      {jobs.map((job) => (
        <JobCard key={job.id} job={job} onDismiss={() => dismissJob(job.id)} />
      ))}
    </div>
  );
}
