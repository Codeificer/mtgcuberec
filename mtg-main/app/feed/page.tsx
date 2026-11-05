'use client';

import { useState } from 'react';
import Link from 'next/link';
import { trpc } from '@/lib/trpc/client';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { UserAvatar } from '@/components/user-avatar';
import { CubeGrid } from '@/components/cube-grid';
import { Trophy, Users, Clock, Play } from 'lucide-react';

function timeAgo(date: string | Date | null | undefined): string {
  if (!date) return '';
  const diff = Date.now() - new Date(date).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(date).toLocaleDateString();
}

function RecentDraftsTab() {
  const { data: drafts, isLoading } = trpc.drafts.getRecentPublic.useQuery({ limit: 20 });

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[...Array(6)].map((_, i) => (
          <Skeleton key={i} className="h-32 w-full rounded-lg" />
        ))}
      </div>
    );
  }

  if (!drafts?.length) {
    return (
      <Card className="w-full">
        <CardContent className="py-12 text-center">
          <Trophy className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
          <p className="mb-2 text-muted-foreground">No public drafts yet</p>
          <p className="text-sm text-muted-foreground">
            When community members complete public draft sessions, they&apos;ll appear here.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {drafts.map((session: any) => {
        const humanParticipants = session.participants.filter((p: any) => !p.isAI);
        const aiCount = session.participants.filter((p: any) => p.isAI).length;
        const cubeHref = `/cubes/${session.cube.slug ?? session.cube.id}`;

        return (
          <Card key={session.id} className="transition-shadow hover:shadow-md">
            <CardContent className="py-4">
              <div className="flex items-start gap-4">
                {/* Left: cube cover or icon */}
                <Link href={cubeHref} className="shrink-0">
                  {session.cube.coverImage ? (
                    <img
                      src={session.cube.coverImage}
                      alt={session.cube.name}
                      className="h-16 w-16 rounded-md object-cover"
                    />
                  ) : (
                    <div className="flex h-16 w-16 items-center justify-center rounded-md bg-muted">
                      <Play className="h-7 w-7 text-muted-foreground" />
                    </div>
                  )}
                </Link>

                {/* Center: info */}
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <Link
                      href={cubeHref}
                      className="truncate font-semibold leading-tight hover:underline"
                    >
                      {session.cube.name}
                    </Link>
                    <Badge variant="outline" className="text-[10px]">
                      {session.cube.format}
                    </Badge>
                  </div>

                  {/* Participants */}
                  <div className="mb-2 flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Users className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {humanParticipants.length > 0 ? (
                        <span className="flex flex-wrap items-center gap-1">
                          {humanParticipants.slice(0, 3).map((p: any) => (
                            <span key={p.id} className="flex items-center gap-0.5">
                              {p.user?.name ?? 'Player'}
                            </span>
                          ))}
                          {humanParticipants.length > 3 && (
                            <span>+{humanParticipants.length - 3} more</span>
                          )}
                          {aiCount > 0 && (
                            <span className="text-muted-foreground">
                              + {aiCount} AI
                            </span>
                          )}
                        </span>
                      ) : (
                        <span>{session.participants.length} players</span>
                      )}
                    </span>
                  </div>

                  {/* Cube owner */}
                  {session.cube.owner && (
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <UserAvatar user={session.cube.owner} size="sm" linkToProfile />
                      <Link
                        href={`/profile/${session.cube.owner.slug ?? session.cube.owner.id}`}
                        className="hover:underline"
                      >
                        {session.cube.owner.name}
                      </Link>
                    </div>
                  )}
                </div>

                {/* Right: time + link */}
                <div className="flex shrink-0 flex-col items-end gap-2 text-right">
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    {timeAgo(session.completedAt)}
                  </span>
                  <Link
                    href={`/drafts/${session.id}`}
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    View results →
                  </Link>
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

export default function CommunityFeedPage() {
  const [activeTab, setActiveTab] = useState<'recent' | 'popular' | 'drafts'>('recent');

  return (
    <div className="container py-8">
      <div className="mb-8">
        <h1 className="mb-2 text-3xl font-bold">Community Feed</h1>
        <p className="text-muted-foreground">Discover what&apos;s happening in the cube community</p>
      </div>

      {/* Tab bar */}
      <div className="mb-6 flex gap-px overflow-hidden rounded-lg border bg-muted/40 p-1">
        {([
          { id: 'recent', label: 'Recent' },
          { id: 'popular', label: 'Popular' },
          { id: 'drafts', label: 'Recent Drafts' },
        ] as const).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex-1 rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? 'bg-background shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {activeTab === 'recent' && (
        <CubeGrid
          showSearch
          showFilters
          showViewToggle
          tabs={[{ id: 'recent', label: 'Recent', source: 'recent' }]}
          emptyMessage="No cubes yet."
        />
      )}
      {activeTab === 'popular' && (
        <CubeGrid
          showSearch
          showFilters
          showViewToggle
          tabs={[{ id: 'trending', label: 'Popular', source: 'trending' }]}
          emptyMessage="No cubes yet."
        />
      )}
      {activeTab === 'drafts' && <RecentDraftsTab />}
    </div>
  );
}
