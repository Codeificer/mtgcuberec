'use client';

/**
 * app/profile/analytics/page.tsx
 *
 * Full-page traffic analytics for the current user's public profile.
 * Uses analytics.getUserPageStats (protectedProcedure — own data only).
 */

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { trpc } from '@/lib/trpc/client';
import { AnalyticsDashboard } from '@/components/analytics-dashboard';
import { Button } from '@/components/ui/button';
import { ArrowLeft, BarChart2 } from 'lucide-react';

export default function ProfileAnalyticsPage() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const [days, setDays] = useState('30');

  const { data: me } = trpc.users.me.useQuery(undefined, {
    enabled: status === 'authenticated',
  });

  const { data, isLoading } = trpc.analytics.getUserPageStats.useQuery(
    { days: Number(days) },
    { enabled: status === 'authenticated', retry: false }
  );

  if (status === 'unauthenticated') {
    router.push('/auth/signin');
    return null;
  }

  const profileHref = `/profile/${me?.slug ?? session?.user?.id ?? ''}`;

  return (
    <div className="container max-w-3xl space-y-6 py-8">
      {/* Back nav */}
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/profile">
            <ArrowLeft className="mr-1 h-4 w-4" />
            Back to profile
          </Link>
        </Button>
      </div>

      {/* Page header */}
      <div className="flex items-start gap-3">
        <BarChart2 className="mt-0.5 h-7 w-7 shrink-0 text-muted-foreground" />
        <div>
          <h1 className="text-2xl font-bold">Profile Analytics</h1>
          <p className="text-sm text-muted-foreground">
            Traffic to your public profile{' '}
            <Link href={profileHref} className="text-primary hover:underline">
              {profileHref}
            </Link>
          </p>
        </div>
      </div>

      <AnalyticsDashboard
        data={data ?? null}
        isLoading={isLoading}
        days={days}
        onDaysChange={setDays}
      />
    </div>
  );
}
