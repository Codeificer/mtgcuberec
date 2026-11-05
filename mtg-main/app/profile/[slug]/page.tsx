import { db } from '@/lib/db';
import { UserAvatar } from '@/components/user-avatar';
import { CubeCard } from '@/components/cube-card';
import { Card, CardContent } from '@/components/ui/card';
import { Calendar, Layers, Heart, Zap } from 'lucide-react';

interface Props {
  params: { slug: string };
}

export default async function PublicProfilePage({ params }: Props) {
  const { slug } = params;

  // 1. Resolve user
  const user = await db.user.findFirst({
    where: { OR: [{ slug }, { id: slug }] },
    select: {
      id: true,
      name: true,
      slug: true,
      image: true,
      bio: true,
      createdAt: true,
    },
  });

  if (!user) {
    return (
      <div className="container max-w-4xl py-8">
        <Card>
          <CardContent className="py-16 text-center">
            <p className="text-muted-foreground">Profile not found.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // 2. Parallel data fetch
  const [privacySetting, cubes, draftCount] = await Promise.all([
    db.appSetting.findUnique({ where: { key: `profilePublic:${user.id}` } }),
    db.cube.findMany({
      where: { ownerId: user.id, visibility: 'PUBLIC' },
      orderBy: { updatedAt: 'desc' },
      take: 12,
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        coverImage: true,
        format: true,
        powerLevel: true,
        size: true,
        visibility: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { cards: true, favorites: true } },
      },
    }),
    db.draftSession.count({ where: { creatorId: user.id } }),
  ]);

  // 3. Check privacy — if AppSetting value is explicitly `false` the profile is private
  const isPrivate = privacySetting !== null && privacySetting.value === false;

  if (isPrivate) {
    return (
      <div className="container max-w-4xl py-8">
        <Card>
          <CardContent className="py-16 text-center">
            <p className="text-muted-foreground">This profile is private.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const totalFavorites = cubes.reduce((sum, c) => sum + (c._count.favorites ?? 0), 0);

  return (
    <div className="container max-w-4xl py-8">
      {/* ── Profile header ─────────────────────────────────────────────── */}
      <div className="mb-8 flex flex-col items-start gap-6 sm:flex-row sm:items-center">
        <UserAvatar user={user} size="xl" linkToProfile={false} />

        <div className="min-w-0 flex-1">
          <h1 className="mb-1 text-2xl font-bold">{user.name ?? 'Anonymous'}</h1>

          {user.bio && (
            <p className="mb-3 max-w-prose text-sm leading-relaxed text-muted-foreground">
              {user.bio}
            </p>
          )}

          {/* Stats row */}
          <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Calendar className="h-4 w-4" />
              Joined{' '}
              {new Date(user.createdAt).toLocaleDateString('en-US', {
                month: 'long',
                year: 'numeric',
              })}
            </span>
            <span className="flex items-center gap-1.5">
              <Layers className="h-4 w-4" />
              {cubes.length} {cubes.length === 1 ? 'cube' : 'cubes'}
            </span>
            <span className="flex items-center gap-1.5">
              <Heart className="h-4 w-4" />
              {totalFavorites} {totalFavorites === 1 ? 'favorite' : 'favorites'}
            </span>
            <span className="flex items-center gap-1.5">
              <Zap className="h-4 w-4" />
              {draftCount} {draftCount === 1 ? 'draft' : 'drafts'}
            </span>
          </div>
        </div>
      </div>

      {/* ── Cubes section ──────────────────────────────────────────────── */}
      <section>
        <h2 className="mb-4 text-lg font-semibold">Cubes</h2>

        {cubes.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-muted-foreground">No public cubes yet.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {cubes.map((cube) => (
              <CubeCard
                key={cube.id}
                cube={{
                  ...cube,
                  owner: { id: user.id, name: user.name, slug: user.slug ?? null },
                }}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
