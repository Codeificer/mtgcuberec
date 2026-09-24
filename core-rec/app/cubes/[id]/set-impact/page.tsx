'use client';

/**
 * app/cubes/[id]/set-impact/page.tsx
 *
 * Set-release impact report index for a cube.
 * Shows all reports grouped by set, newest first.
 * Accessible to the cube owner and collaborators only.
 *
 * Spec §7.2 / §7.3.
 */

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowLeft, Zap, AlertCircle, Clock, CheckCircle2, Ban, RefreshCw } from 'lucide-react';

// ---------------------------------------------------------------------------
// Status helpers
// ---------------------------------------------------------------------------

const STATUS_META: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  READY:             { label: 'Ready',            color: 'bg-green-100 text-green-800',  icon: <CheckCircle2 className="h-3 w-3" /> },
  NO_RELEVANT_CARDS: { label: 'No relevant cards', color: 'bg-slate-100 text-slate-600', icon: <Ban className="h-3 w-3" /> },
  QUEUED:            { label: 'Queued',            color: 'bg-blue-100 text-blue-700',   icon: <Clock className="h-3 w-3" /> },
  RUNNING:           { label: 'Processing',        color: 'bg-yellow-100 text-yellow-800', icon: <RefreshCw className="h-3 w-3 animate-spin" /> },
  FAILED:            { label: 'Failed',            color: 'bg-red-100 text-red-700',     icon: <AlertCircle className="h-3 w-3" /> },
  STALE:             { label: 'Stale',             color: 'bg-orange-100 text-orange-700', icon: <AlertCircle className="h-3 w-3" /> },
};

function StatusBadge({ status }: { status: string }) {
  const meta = STATUS_META[status] ?? { label: status, color: 'bg-slate-100 text-slate-600', icon: null };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${meta.color}`}>
      {meta.icon}
      {meta.label}
    </span>
  );
}

function formatDate(d: string | Date | null | undefined) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

// ---------------------------------------------------------------------------
// Page component
// ---------------------------------------------------------------------------

export default function SetImpactIndexPage() {
  const params = useParams();
  const router = useRouter();
  const { status: authStatus } = useSession();
  const cubeId = params.id as string;

  const { data: cube } = trpc.cubes.getById.useQuery({ id: cubeId });

  const {
    data,
    isLoading,
    error,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = trpc.setImpact.listForCube.useInfiniteQuery(
    { cubeId, limit: 20 },
    {
      getNextPageParam: (last: any) => last.nextCursor ?? undefined,
      enabled: authStatus === 'authenticated',
      retry: false,
    }
  );

  if (authStatus === 'unauthenticated') {
    router.push('/auth/signin');
    return null;
  }

  if (error?.data?.code === 'FORBIDDEN') {
    return (
      <div className="container max-w-3xl space-y-4 py-16 text-center">
        <p className="text-muted-foreground">You don&apos;t have access to this cube&apos;s impact reports.</p>
        <Button variant="outline" onClick={() => router.push(`/cubes/${cubeId}`)}>Back to cube</Button>
      </div>
    );
  }

  const reports = data?.pages.flatMap((p: any) => p.items) ?? [];

  return (
    <div className="container max-w-3xl space-y-6 py-8">
      {/* Back nav */}
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" asChild>
          <Link href={`/cubes/${cubeId}`}>
            <ArrowLeft className="mr-1 h-4 w-4" />
            Back to cube
          </Link>
        </Button>
      </div>

      {/* Page header */}
      <div className="flex items-start gap-3">
        <Zap className="mt-0.5 h-7 w-7 shrink-0 text-muted-foreground" />
        <div>
          {isLoading ? (
            <Skeleton className="mb-1 h-7 w-56" />
          ) : (
            <h1 className="text-2xl font-bold">{(cube as any)?.name ?? 'Cube'}</h1>
          )}
          <p className="text-sm text-muted-foreground">Set-release impact reports</p>
        </div>
      </div>

      {/* Report list */}
      {isLoading ? (
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 w-full rounded-lg" />)}
        </div>
      ) : reports.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <Zap className="mx-auto mb-3 h-8 w-8 opacity-30" />
            <p className="font-medium">No reports yet</p>
            <p className="text-sm mt-1">Reports are generated automatically when a new set is fully ingested.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {reports.map((report: any) => (
            <ReportRow key={report.id} report={report} cubeId={cubeId} />
          ))}

          {hasNextPage && (
            <Button
              variant="outline"
              className="w-full"
              onClick={() => fetchNextPage()}
              disabled={isFetchingNextPage}
            >
              {isFetchingNextPage ? 'Loading…' : 'Load more'}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Report row component
// ---------------------------------------------------------------------------

function ReportRow({ report, cubeId }: { report: any; cubeId: string }) {
  const isClickable = report.status === 'READY' || report.status === 'NO_RELEVANT_CARDS';

  const inner = (
    <Card className={`transition-colors ${isClickable ? 'cursor-pointer hover:bg-muted/40' : ''}`}>
      <CardHeader className="pb-2 pt-4">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-base font-semibold">
            {report.cardSet?.name ?? report.setCode}
            <span className="ml-2 text-xs font-normal text-muted-foreground uppercase tracking-wide">
              {report.setCode}
            </span>
          </CardTitle>
          <StatusBadge status={report.status} />
        </div>
      </CardHeader>
      <CardContent className="pb-4">
        <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted-foreground">
          <span>Release: {formatDate(report.cardSet?.releasedAt)}</span>
          {report.generatedAt && <span>Generated: {formatDate(report.generatedAt)}</span>}
          {report.status === 'READY' && (
            <span>
              {report._count?.recommendations ?? 0} recommendation{(report._count?.recommendations ?? 0) !== 1 ? 's' : ''}
            </span>
          )}
          <span>Rev. {report.revision}</span>
          {!report.openedAt && report.status === 'READY' && (
            <Badge variant="secondary" className="text-xs">Unread</Badge>
          )}
        </div>
      </CardContent>
    </Card>
  );

  if (isClickable) {
    return <Link href={`/cubes/${cubeId}/set-impact/${report.id}`}>{inner}</Link>;
  }
  return inner;
}
