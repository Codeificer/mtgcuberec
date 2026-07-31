'use client';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Layers, Trophy, Calendar, Heart, Pencil } from 'lucide-react';
import { CubeGrid } from '@/components/cube-grid';

export default function UserProfilePage() {
  const params = useParams();
  // The route param accepts either a slug or a cuid — getById resolves both
  const slugOrId = params.slug as string;
  const { data: session } = useSession();

  const { data: user, isLoading } = trpc.users.getById.useQuery({ id: slugOrId });
  // isOwn: compare resolved user.id against session (param may be a slug, not an id)
  const isOwn = !!session?.user?.id && !!user && session.user.id === user.id;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: stats } = trpc.users.getStats.useQuery(
    { userId: user?.id },
    { enabled: !!session && !!user } // stats query is protected, wait for user.id
  ) as { data: any };

  if (isLoading) {
    return (
      <div className="container max-w-5xl space-y-6 py-8">
        <Skeleton className="h-40 w-full rounded-xl" />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-52 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container max-w-5xl py-8">
        <Card>
          <CardContent className="py-16 text-center">
            <p className="text-muted-foreground">User not found.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const initials = (user.name ?? 'U')
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="container max-w-5xl space-y-8 py-8">
      {/* ── Profile header ── */}
      <Card>
        <CardContent className="pb-6 pt-6">
          <div className="flex flex-col items-start gap-6 sm:flex-row">
            <Avatar className="h-24 w-24 shrink-0 ring-2 ring-border">
              <AvatarImage src={user.image ?? ''} alt={user.name ?? 'User'} />
              <AvatarFallback className="text-2xl font-semibold">{initials}</AvatarFallback>
            </Avatar>

            <div className="min-w-0 flex-1">
              <div className="mb-1 flex flex-wrap items-center gap-3">
                <h1 className="text-2xl font-bold">{user.name ?? 'Anonymous'}</h1>
                {isOwn && (
                  <Button asChild variant="outline" size="sm">
                    <Link href="/profile">
                      <Pencil className="mr-1 h-3 w-3" />
                      Edit Profile
                    </Link>
                  </Button>
                )}
              </div>

              {user.bio && (
                <p className="mb-3 max-w-prose text-sm leading-relaxed text-muted-foreground">
                  {user.bio}
                </p>
              )}

              <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Calendar className="h-4 w-4" />
                  Joined{' '}
                  {new Date(user.createdAt).toLocaleDateString('en-US', {
                    month: 'long',
                    year: 'numeric',
                  })}
                </span>
                <span className="flex items-center gap-1">
                  <Layers className="h-4 w-4" />
                  {user._count.cubes} {user._count.cubes === 1 ? 'cube' : 'cubes'}
                </span>
                <span className="flex items-center gap-1">
                  <Heart className="h-4 w-4" />
                  {user._count.favorites} favorites
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── Stat pills ── */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {(
          [
            { label: 'Cubes', value: user._count.cubes, icon: Layers },
            { label: 'Drafts Played', value: stats?.draftsPlayed ?? '—', icon: Trophy },
            {
              label: 'Win Rate',
              value: stats?.winRate != null ? `${(stats.winRate * 100).toFixed(0)}%` : '—',
              icon: Trophy,
            },
            { label: 'Favorites', value: user._count.favorites, icon: Heart },
          ] as const
        ).map(({ label, value, icon: Icon }) => (
          <Card key={label}>
            <CardContent className="pb-4 pt-4">
              <div className="mb-1 flex items-center gap-2 text-xs text-muted-foreground">
                <Icon className="h-3.5 w-3.5" />
                {label}
              </div>
              <div className="text-2xl font-bold">{value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* ── Tabs ── */}
      <Tabs defaultValue="cubes">
        <TabsList>
          <TabsTrigger value="cubes">Cubes ({user.cubes.length})</TabsTrigger>
          <TabsTrigger value="stats">Statistics</TabsTrigger>
        </TabsList>

        {/* Cubes tab */}
        <TabsContent value="cubes" className="mt-6">
          <CubeGrid
            cubes={user.cubes.map((cube) => ({
              ...cube,
              owner: { id: user.id, name: user.name, slug: user.slug ?? null },
            }))}
            emptyMessage="No public cubes yet."
            showViewToggle
            emptyAction={
              isOwn ? (
                <Button asChild size="sm">
                  <Link href="/cubes/create">Create your first cube</Link>
                </Button>
              ) : undefined
            }
          />
        </TabsContent>

        {/* Stats tab */}
        <TabsContent value="stats" className="mt-6">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Trophy className="h-4 w-4" />
                  Draft Performance
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  ['Drafts Played', stats?.draftsPlayed ?? 0],
                  ['Wins', stats?.wins ?? 0],
                  ['Losses', stats?.losses ?? 0],
                  [
                    'Win Rate',
                    stats?.winRate != null ? `${(stats.winRate * 100).toFixed(1)}%` : 'N/A',
                  ],
                  ['Favorite Archetype', stats?.favoriteArchetype ?? 'N/A'],
                ].map(([label, val]) => (
                  <div key={label as string} className="flex justify-between text-sm">
                    <span className="text-muted-foreground">{label}</span>
                    <span className="font-medium">{val}</span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Favorite Colors</CardTitle>
              </CardHeader>
              <CardContent>
                {stats?.favoriteColors && stats.favoriteColors.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {stats.favoriteColors.map((c: string) => (
                      <Badge key={c} variant="outline">
                        {c}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No draft data yet.</p>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
