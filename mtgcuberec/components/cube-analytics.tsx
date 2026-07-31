'use client';

/**
 * components/cube-analytics.tsx
 *
 * Inline analytics panel for the cube detail page analytics tab.
 * Shows Umami page-traffic data for owner only.
 */

import { useState } from 'react';
import { trpc } from '@/lib/trpc/client';
import { AnalyticsDashboard } from '@/components/analytics-dashboard';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';

export function CubeAnalytics({ cubeId }: { cubeId: string }) {
  const [days, setDays] = useState('30');
  const urlPath = `/cubes/${cubeId}`;

  const { data, isLoading } = trpc.analytics.getCubePageStats.useQuery(
    { cubeId, urlPath, days: Number(days) },
    { retry: false }
  );

  return (
    <AnalyticsDashboard
      data={data ?? null}
      isLoading={isLoading}
      days={days}
      onDaysChange={setDays}
      headerSlot={
        <Link
          href={`/cubes/${cubeId}/analytics`}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          Full analytics <ExternalLink className="h-3 w-3" />
        </Link>
      }
    />
  );
}
