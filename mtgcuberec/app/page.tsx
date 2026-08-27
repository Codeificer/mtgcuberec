import Link from 'next/link';
import Image from 'next/image';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/server/auth';
import { db } from '@/lib/db';
import { getPublishedArticles } from '@/lib/strapi';
import { CubeCard } from '@/components/cube-card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Heart, Users, BookOpen, Star, PlusCircle, TrendingUp } from 'lucide-react';

// ─── Data helpers ────────────────────────────────────────────────────────────

async function getHomepageData(userId: string | null) {
  const [showcaseCube, trendingCubes, featuredArticles, myCubes] = await Promise.all([
    // Most recently featured public cube — used as the hero showcase
    db.cube.findFirst({
      where: { featured: true, visibility: 'PUBLIC' },
      orderBy: { featuredAt: 'desc' },
      select: {
        id: true,
        name: true,
        slug: true,
        coverImage: true,
        description: true,
        format: true,
        powerLevel: true,
        size: true,
        owner: { select: { id: true, name: true, slug: true } },
        _count: { select: { cards: true, favorites: true } },
        cards: {
          where: { imageUrl: { not: null } },
          select: { imageUrl: true, isKeyCard: true, name: true },
          orderBy: [{ isKeyCard: 'desc' }, { position: 'asc' }],
          take: 8,
        },
      },
    }),
    // Recently updated cubes with many favorites
    db.cube.findMany({
      where: { visibility: 'PUBLIC' },
      orderBy: [{ favorites: { _count: 'desc' } }, { updatedAt: 'desc' }],
      take: 6,
      select: {
        id: true,
        name: true,
        slug: true,
        coverImage: true,
        description: true,
        format: true,
        powerLevel: true,
        size: true,
        updatedAt: true,
        owner: { select: { id: true, name: true, slug: true } },
        _count: { select: { cards: true, favorites: true } },
        cards: {
          where: { imageUrl: { not: null } },
          select: { imageUrl: true, isKeyCard: true, name: true },
          orderBy: [{ isKeyCard: 'desc' }, { position: 'asc' }],
          take: 8,
        },
      },
    }),
    // Admin-pinned featured articles from DB (fallback)
    db.featuredArticle.findMany({ orderBy: { pinnedAt: 'desc' }, take: 4 }),
    // Logged-in user's own cubes (null → skip for anonymous)
    userId
      ? db.cube.findMany({
          where: { ownerId: userId },
          orderBy: { updatedAt: 'desc' },
          take: 6,
          select: {
            id: true,
            name: true,
            slug: true,
            coverImage: true,
            description: true,
            format: true,
            powerLevel: true,
            size: true,
            updatedAt: true,
            owner: { select: { id: true, name: true, slug: true } },
            _count: { select: { cards: true, favorites: true } },
            cards: {
              where: { imageUrl: { not: null } },
              select: { imageUrl: true, isKeyCard: true, name: true },
              orderBy: [{ isKeyCard: 'desc' }, { position: 'asc' }],
              take: 8,
            },
          },
        })
      : Promise.resolve(null),
  ]);

  // Attempt to pull live articles from Strapi; fall back to DB-pinned on failure.
  let strapiArticles: Awaited<ReturnType<typeof getPublishedArticles>>['articles'] = [];
  try {
    const result = await getPublishedArticles({ page: 1, pageSize: 4 });
    strapiArticles = result.articles;
  } catch {
    // Strapi unavailable — fall back to featuredArticles from DB
  }

  return { showcaseCube, trendingCubes, featuredArticles, strapiArticles, myCubes };
}


function cubeHref(cube: { slug?: string | null; id: string }) {
  return `/cubes/${cube.slug ?? cube.id}`;
}

// ─── Page ────────────────────────────────────────────────────────────────────

export default async function HomePage() {
  const session = await getServerSession(authOptions);
  const isLoggedIn = !!session?.user;
  const userId = session?.user?.id ?? null;

  const { showcaseCube, trendingCubes, featuredArticles, strapiArticles, myCubes } =
    await getHomepageData(userId);

  // Prefer Strapi articles; fall back to DB-pinned if Strapi is unreachable
  const articlesToShow =
    strapiArticles.length > 0
      ? strapiArticles
      : featuredArticles.map((a) => ({
          id: String(a.id),
          documentId: '',
          title: a.title,
          slug: a.slug,
          summary: a.summary ?? null,
          coverImage: a.coverImage
            ? {
                url: a.coverImage,
                alternativeText: null as string | null,
                width: null as number | null,
                height: null as number | null,
                formats: null as null,
              }
            : null,
          author: '',
          authorId: '',
          category: 'other' as const,
          reviewStatus: 'approved' as const,
          reviewNote: null as string | null,
          publishedAt: null as string | null,
          createdAt: '',
          updatedAt: '',
        }));

  return (
    <div className="container mx-auto px-4 py-8">
      {/* ── Hero — logged-out visitors only ─────────────────────────────── */}
      {!isLoggedIn && (
        <section className="py-12 text-center md:py-20">
          <h1 className="mb-6 text-4xl font-bold md:text-6xl">MTG Cube Recommendation Platform</h1>
          <p className="mx-auto mb-8 max-w-3xl text-xl text-muted-foreground md:text-2xl">
            Design, draft, and discover Magic: The Gathering cubes with AI-powered recommendations
            and a vibrant community.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <Button asChild size="lg">
              <Link href="/auth/signin">Get Started</Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/cubes">Explore Cubes</Link>
            </Button>
          </div>
        </section>
      )}

      {/* ── Logged-in welcome ────────────────────────────────────────────── */}
      {isLoggedIn && (
        <section className="pb-2 pt-8">
          <h1 className="text-3xl font-bold">
            Welcome back{session.user.name ? `, ${session.user.name}` : ''}
          </h1>
          <p className="mt-1 text-muted-foreground">
            Here&apos;s what&apos;s happening in the cube world.
          </p>
        </section>
      )}

      {/* ── My Cubes — logged-in only, only when they have cubes ────────── */}
      {isLoggedIn && myCubes !== null && myCubes.length > 0 && (
        <section className="py-8">
          <div className="mb-5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Star className="h-5 w-5 fill-primary text-primary" />
              <h2 className="text-xl font-bold">My Cubes</h2>
            </div>
            <div className="flex items-center gap-2">
              <Button asChild variant="ghost" size="sm">
                <Link href="/my-cubes">View all →</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/cubes/create">
                  <PlusCircle className="mr-1.5 h-4 w-4" />
                  New Cube
                </Link>
              </Button>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {myCubes.map((cube) => (
              <CubeCard key={cube.id} cube={cube as any} />
            ))}
          </div>
        </section>
      )}

      {/* ── Showcase cube ────────────────────────────────────────────────── */}
      {showcaseCube && (
        <section className="py-8">
          <div className="mb-5 flex items-center gap-2">
            <Star className="h-5 w-5 fill-yellow-400 text-yellow-400" />
            <h2 className="text-xl font-bold">Featured Cube</h2>
          </div>
          <Card className="overflow-hidden">
            <div className="grid md:grid-cols-[2fr_3fr]">
              {showcaseCube.coverImage ? (
                <div className="relative h-56 w-full bg-muted md:h-full">
                  <Image
                    src={showcaseCube.coverImage}
                    alt={`${showcaseCube.name} cover`}
                    fill
                    className="object-cover"
                    sizes="(max-width: 768px) 100vw, 40vw"
                    priority
                  />
                </div>
              ) : (
                <div className="hidden h-full w-full bg-muted md:block" />
              )}
              <div className="flex flex-col justify-between p-6">
                <div>
                  <div className="mb-2 flex flex-wrap gap-2">
                    <Badge>{showcaseCube.format}</Badge>
                    <Badge variant="outline">{showcaseCube.powerLevel}</Badge>
                    <Badge variant="outline">{showcaseCube.size} cards</Badge>
                  </div>
                  <h3 className="mb-2 text-2xl font-bold">{showcaseCube.name}</h3>
                  {showcaseCube.description && (
                    <p className="line-clamp-3 text-sm text-muted-foreground">
                      {showcaseCube.description}
                    </p>
                  )}
                </div>
                <div className="mt-6 flex items-center justify-between">
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    {showcaseCube.owner && (
                      <Link
                        href={`/profile/${showcaseCube.owner.slug ?? showcaseCube.owner.id}`}
                        className="transition-colors hover:text-foreground"
                      >
                        By {showcaseCube.owner.name ?? 'Unknown'}
                      </Link>
                    )}
                    <span className="flex items-center gap-1">
                      <Heart className="h-4 w-4" />
                      {showcaseCube._count.favorites}
                    </span>
                    <span className="flex items-center gap-1">
                      <Users className="h-4 w-4" />
                      {showcaseCube._count.cards} cards
                    </span>
                  </div>
                  <Button asChild>
                    <Link href={cubeHref(showcaseCube)}>View Cube</Link>
                  </Button>
                </div>
              </div>
            </div>
          </Card>
        </section>
      )}

      {/* ── Trending / highly favorited cubes ───────────────────────────── */}
      {trendingCubes.length > 0 && (
        <section className="py-8">
          <div className="mb-5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              <h2 className="text-xl font-bold">Trending Cubes</h2>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/cubes">Browse all →</Link>
            </Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {trendingCubes.map((cube) => (
              <CubeCard key={cube.id} cube={cube as any} />
            ))}
          </div>
        </section>
      )}

      {/* ── Recent articles ──────────────────────────────────────────────── */}
      {articlesToShow.length > 0 && (
        <section className="py-8">
          <div className="mb-5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-primary" />
              <h2 className="text-xl font-bold">Recent Articles</h2>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/learn">View all →</Link>
            </Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {articlesToShow.map((article) => (
              <Link key={article.id} href={`/learn/${article.slug}`} className="group">
                <Card className="flex h-full flex-col transition-shadow hover:shadow-md">
                  {article.coverImage && (
                    <div className="relative h-28 w-full overflow-hidden rounded-t-lg bg-muted">
                      <Image
                        src={article.coverImage.formats?.small?.url ?? article.coverImage.url}
                        alt={article.coverImage.alternativeText ?? article.title}
                        fill
                        className="object-cover"
                        sizes="(max-width: 768px) 100vw, 25vw"
                      />
                    </div>
                  )}
                  <CardHeader className="flex-1 pb-2 pt-3">
                    <CardTitle className="line-clamp-2 text-sm font-semibold leading-snug transition-colors group-hover:text-primary">
                      {article.title}
                    </CardTitle>
                    {article.summary && (
                      <CardDescription className="line-clamp-2 text-xs">
                        {article.summary}
                      </CardDescription>
                    )}
                  </CardHeader>
                  {article.author && (
                    <CardContent className="pb-3 pt-0">
                      <p className="text-xs text-muted-foreground">by {article.author}</p>
                    </CardContent>
                  )}
                </Card>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ── Features grid — logged-out visitors only ─────────────────────── */}
      {!isLoggedIn && (
        <section className="py-10">
          <h2 className="mb-10 text-center text-2xl font-bold">
            Everything You Need for Cube Magic
          </h2>
          <div className="grid gap-6 md:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle>🎨 Design Your Cube</CardTitle>
                <CardDescription>Build and manage your cube with powerful tools</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm">
                  <li>• AI-powered card recommendations</li>
                  <li>• Custom categories and archetypes</li>
                  <li>• Maybeboard management</li>
                  <li>• Quick categorization tools</li>
                  <li>• Import from popular formats</li>
                </ul>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>🎲 Draft &amp; Play</CardTitle>
                <CardDescription>Experience your cube with friends online</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm">
                  <li>• Online draft sessions</li>
                  <li>• Real-time multiplayer drafting</li>
                  <li>• Draft history and analytics</li>
                  <li>• Saved deck management</li>
                  <li>• Player statistics tracking</li>
                </ul>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>🌟 Community &amp; Discovery</CardTitle>
                <CardDescription>Connect with cube enthusiasts worldwide</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm">
                  <li>• Browse featured cubes</li>
                  <li>• Read cube primers and guides</li>
                  <li>• Share playtest reports</li>
                  <li>• Create inspiration boards</li>
                  <li>• Follow favorite designers</li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </section>
      )}

      {/* ── CTA — logged-out visitors only ───────────────────────────────── */}
      {!isLoggedIn && (
        <section className="py-12 text-center md:py-20">
          <Card className="mx-auto max-w-2xl">
            <CardHeader>
              <CardTitle className="text-3xl">Ready to Get Started?</CardTitle>
              <CardDescription className="text-lg">
                Join our community of cube enthusiasts today
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap justify-center gap-4">
                <Button asChild size="lg">
                  <Link href="/auth/signin">Create Account</Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <Link href="/cubes">Browse Cubes</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </section>
      )}
    </div>
  );
}

export const dynamic = 'force-dynamic';
