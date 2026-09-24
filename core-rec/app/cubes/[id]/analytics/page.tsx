'use client';

/**
 * app/cubes/[id]/analytics/page.tsx
 *
 * Full-page traffic analytics for a single cube — visible to the owner only.
 * Uses analytics.getCubePageStats (protectedProcedure that verifies ownership).
 */

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { trpc } from '@/lib/trpc/client';
import { AnalyticsDashboard } from '@/components/analytics-dashboard';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowLeft, BarChart2 } from 'lucide-react';

export default function CubeAnalyticsPage() {
  const params = useParams();
  const router = useRouter();
  const { status } = useSession();
  const cubeId = params.id as string;
  const [days, setDays] = useState('30');
  const urlPath = `/cubes/${cubeId}`;

  const { data: cube, isLoading: cubeLoading } = trpc.cubes.getById.useQuery({ id: cubeId });

  const {
    data,
    isLoading: statsLoading,
    error,
  } = trpc.analytics.getCubePageStats.useQuery(
    { cubeId, urlPath, days: Number(days) },
    { enabled: status === 'authenticated', retry: false }
  );

  // Redirect unauthenticated users
  if (status === 'unauthenticated') {
    router.push('/auth/signin');
    return null;
  }

  // Ownership check: error code FORBIDDEN means the session user isn't the owner
  if (error?.data?.code === 'FORBIDDEN') {
    return (
      <div className="container max-w-3xl space-y-4 py-16 text-center">
        <p className="text-muted-foreground">
          You don&apos;t have permission to view analytics for this cube.
        </p>
        <Button variant="outline" onClick={() => router.push(`/cubes/${cubeId}`)}>
          Back to cube
        </Button>
      </div>
    );
  }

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
        <BarChart2 className="mt-0.5 h-7 w-7 shrink-0 text-muted-foreground" />
        <div>
          {cubeLoading ? (
            <Skeleton className="mb-1 h-7 w-56" />
          ) : (
            <h1 className="text-2xl font-bold">{(cube as any)?.name ?? 'Cube'}</h1>
          )}
          <p className="text-sm text-muted-foreground">Page traffic analytics</p>
        </div>
      </div>

      <AnalyticsDashboard
        data={data ?? null}
        isLoading={statsLoading}
        days={days}
        onDaysChange={setDays}
      />
    </div>
  );
}
