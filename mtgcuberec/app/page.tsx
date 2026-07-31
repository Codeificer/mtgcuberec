import Link from 'next/link';
import Image from 'next/image';
import { db } from '@/lib/db';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Heart, Users, BookOpen, Star } from 'lucide-react';

// Fetch featured content at request time (Server Component — no client bundle cost)
async function getHomepageFeatures() {
  const [cubes, articles] = await Promise.all([
    db.cube.findMany({
      where: { featured: true, visibility: 'PUBLIC' },
      orderBy: { featuredAt: 'desc' },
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
        owner: { select: { id: true, name: true, slug: true } },
        _count: { select: { cards: true, favorites: true } },
      },
    }),
    db.featuredArticle.findMany({ orderBy: { pinnedAt: 'desc' }, take: 4 }),
  ]);
  return { cubes, articles };
}

function cubeHref(cube: { slug?: string | null; id: string }) {
  return `/cubes/${cube.slug ?? cube.id}`;
}

export default async function HomePage() {
  const { cubes: featuredCubes, articles: featuredArticles } = await getHomepageFeatures();

  return (
    <div className="container mx-auto px-4 py-8">
      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section className="py-12 text-center md:py-20">
        <h1 className="mb-6 text-4xl font-bold md:text-6xl">MTG Cube Recommendation Platform</h1>
        <p className="mx-auto mb-8 max-w-3xl text-xl text-muted-foreground md:text-2xl">
          Design, draft, and discover Magic: The Gathering cubes with AI-powered recommendations and
          a vibrant community.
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

      {/* ── Featured cubes ───────────────────────────────────────────────── */}
      {featuredCubes.length > 0 && (
        <section className="py-10">
          <div className="mb-6 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Star className="h-5 w-5 fill-primary text-primary" />
              <h2 className="text-2xl font-bold">Featured Cubes</h2>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/cubes">View all →</Link>
            </Button>
          </div>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {featuredCubes.map((cube) => (
              <Card
                key={cube.id}
                className="flex flex-col overflow-hidden transition-shadow hover:shadow-lg"
              >
                {cube.coverImage && (
                  <div className="relative h-44 w-full bg-muted">
                    <Image
                      src={cube.coverImage}
                      alt={`${cube.name} cover`}
                      fill
                      className="object-cover"
                      sizes="(max-width: 768px) 100vw, 33vw"
                    />
                  </div>
                )}
                <div className="flex items-start justify-between gap-2 p-6 pb-3">
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-1 text-lg font-semibold leading-tight">{cube.name}</p>
                    <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                      {cube.description ?? 'No description'}
                    </p>
                  </div>
                  <span className="flex shrink-0 items-center gap-1 text-sm text-muted-foreground">
                    <Heart className="h-4 w-4" />
                    <span className="tabular-nums">{cube._count.favorites}</span>
                  </span>
                </div>
                <CardContent className="flex flex-1 flex-col gap-3 pt-0">
                  <div className="flex flex-wrap gap-2">
                    <Badge>{cube.format}</Badge>
                    <Badge variant="outline">{cube.powerLevel}</Badge>
                    <Badge variant="outline">{cube.size} cards</Badge>
                  </div>
                  <div className="mt-auto flex items-center justify-between text-sm text-muted-foreground">
                    {cube.owner ? (
                      <Link
                        href={`/profile/${cube.owner.slug ?? cube.owner.id}`}
                        className="transition-colors hover:text-foreground"
                      >
                        By {cube.owner.name ?? 'Unknown'}
                      </Link>
                    ) : (
                      <span>Unknown</span>
                    )}
                    <span className="flex items-center gap-1">
                      <Users className="h-3 w-3" />
                      {cube._count.cards}
                    </span>
                  </div>
                  <Button asChild variant="outline" size="sm" className="w-full">
                    <Link href={cubeHref(cube)}>View Cube</Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* ── Featured articles ─────────────────────────────────────────────── */}
      {featuredArticles.length > 0 && (
        <section className="py-10">
          <div className="mb-6 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-primary" />
              <h2 className="text-2xl font-bold">Featured Articles</h2>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/learn">View all →</Link>
            </Button>
          </div>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {featuredArticles.map((article) => (
              <Card
                key={article.id}
                className="flex flex-col overflow-hidden transition-shadow hover:shadow-md"
              >
                {article.coverImage && (
                  <div className="relative h-32 w-full bg-muted">
                    <Image
                      src={article.coverImage}
                      alt={article.title}
                      fill
                      className="object-cover"
                      sizes="(max-width: 768px) 100vw, 25vw"
                    />
                  </div>
                )}
                <CardHeader className="flex-1 pb-2">
                  <CardTitle className="line-clamp-2 text-sm font-semibold leading-snug">
                    {article.title}
                  </CardTitle>
                  {article.summary && (
                    <CardDescription className="mt-1 line-clamp-3 text-xs">
                      {article.summary}
                    </CardDescription>
                  )}
                </CardHeader>
                <CardContent className="pt-0">
                  <Button asChild variant="ghost" size="sm" className="w-full">
                    <Link href={`/learn/${article.slug}`}>Read →</Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* ── Features grid ─────────────────────────────────────────────────── */}
      <section className="py-12">
        <h2 className="mb-12 text-center text-3xl font-bold">Everything You Need for Cube Magic</h2>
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
              <CardTitle>🎲 Draft & Play</CardTitle>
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
              <CardTitle>🌟 Community & Discovery</CardTitle>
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

      {/* ── CTA ───────────────────────────────────────────────────────────── */}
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
    </div>
  );
}
