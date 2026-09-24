'use client';

import Image from 'next/image';
import { ExternalLink, Link2 } from 'lucide-react';
import { trpc } from '@/lib/trpc/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';

interface Props {
  cubeId: string;
}

/** Format a date as a relative "time ago" string. */
function timeAgo(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const secs = Math.floor((Date.now() - d.getTime()) / 1000);
  if (secs < 60) return 'just now';
  if (secs < 3600) return `${Math.floor(secs / 60)}m ago`;
  if (secs < 86400) return `${Math.floor(secs / 3600)}h ago`;
  if (secs < 604800) return `${Math.floor(secs / 86400)}d ago`;
  return d.toLocaleDateString();
}

/** Strip scheme and trailing slash for display. */
function displayUrl(url: string): string {
  return url.replace(/^https?:\/\//, '').replace(/\/$/, '');
}

export function CubeReferralsPanel({ cubeId }: Props) {
  const { data: referrals, isLoading } = trpc.referrals.getForCube.useQuery(
    { cubeId, limit: 8 },
    {
      // Refresh every 5 minutes so newly-approved links appear without hard reload
      refetchInterval: 5 * 60 * 1000,
      staleTime: 2 * 60 * 1000,
    }
  );

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold">
            <Link2 className="h-4 w-4" />
            Mentioned In
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="flex gap-3">
              <Skeleton className="h-8 w-8 shrink-0 rounded" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3.5 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  if (!referrals || referrals.length === 0) {
    return null; // Hide entirely when there are no mentions
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-semibold">
          <Link2 className="h-4 w-4 text-primary" />
          Mentioned In
          <Badge variant="secondary" className="ml-auto text-xs">
            {referrals.length}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 px-3 pb-3">
        {referrals.map((ref) => (
          <a
            key={ref.id}
            href={ref.referrerUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex gap-3 rounded-md p-1.5 transition-colors hover:bg-muted/60"
          >
            {/* Favicon */}
            <div className="relative mt-0.5 h-7 w-7 shrink-0 overflow-hidden rounded border bg-muted">
              {ref.faviconUrl ? (
                <Image
                  src={ref.faviconUrl}
                  alt=""
                  fill
                  className="object-contain p-0.5"
                  unoptimized
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                  }}
                />
              ) : (
                <ExternalLink className="m-auto h-4 w-4 text-muted-foreground" />
              )}
            </div>

            {/* Text */}
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium leading-tight transition-colors group-hover:text-primary">
                {ref.pageTitle ?? displayUrl(ref.referrerUrl)}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                {displayUrl(ref.referrerOrigin)}
              </p>
              <div className="mt-0.5 flex items-center gap-2">
                {ref.hitCount > 1 && (
                  <span className="text-[10px] text-muted-foreground">
                    {ref.hitCount} visits
                  </span>
                )}
                <span className="text-[10px] text-muted-foreground">
                  {timeAgo(ref.lastSeenAt)}
                </span>
              </div>
            </div>

            <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
          </a>
        ))}
      </CardContent>
    </Card>
  );
}
