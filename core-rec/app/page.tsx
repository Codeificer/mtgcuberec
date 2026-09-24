import Link from 'next/link';
import Image from 'next/image';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/server/auth';
import { db } from '@/lib/db';
import { getPublishedArticles } from '@/lib/strapi';
import { getSlotAds } from '@/lib/get-slot-ads';
import { CubeCard } from '@/components/cube-card';
import { AdSlot } from '@/components/ad-slot';
import { Button } from '@/components/ui/button';
import { MyCubesSortGrid } from '@/components/my-cubes-sort-grid';
import { EmptyCubesCTA } from '@/components/empty-cubes-cta';
import { Heart, Users, BookOpen, Star, TrendingUp, Boxes, Clock, Swords } from 'lucide-react';
import { HomepageReferralsSection, getRecentReferrals } from '@/components/homepage-referrals-section';
import { DashboardHero } from '@/components/dashboard-hero';
import type { HeroStat } from '@/components/hero-stats';

// ─── Data helpers ────────────────────────────────────────────────────────────

async function getHomepageData(userId: string | null) {
  const [showcaseCube, recentlyUpdatedCubes, trendingCubes, featuredArticles, myCubes, userStats] = await Promise.all([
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
    // Recently updated public cubes
    db.cube.findMany({
      where: { visibility: 'PUBLIC' },
      orderBy: { updatedAt: 'desc' },
      take: 4,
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
    // Trending cubes (most favorited public cubes)
    db.cube.findMany({
      where: { visibility: 'PUBLIC' },
      orderBy: [{ favorites: { _count: 'desc' } }, { updatedAt: 'desc' }],
      take: 4,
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
    // User stats for hero
    userId
      ? Promise.all([
          db.cube.count({ where: { ownerId: userId } }),
          db.favoriteCube.count({ where: { userId } }),
          db.draftParticipant.count({ where: { userId, isAI: false } }),
        ])
      : Promise.resolve(null),
  ]);

  // Community member count
  const communityCount = await db.user.count().catch(() => 0);

  // Attempt to pull live articles from Strapi; fall back to DB-pinned on failure.
  let strapiArticles: Awaited<ReturnType<typeof getPublishedArticles>>['articles'] = [];
  try {
    const result = await getPublishedArticles({ page: 1, pageSize: 4 });
    strapiArticles = result.articles;
  } catch {
    // Strapi unavailable — fall back to featuredArticles from DB
  }

  return { showcaseCube, recentlyUpdatedCubes, trendingCubes, featuredArticles, strapiArticles, myCubes, userStats, communityCount };
}

function cubeHref(cube: { slug?: string | null; id: string }) {
  return `/cubes/${cube.slug ?? cube.id}`;
}

// ─── Section header component (shared DRY) ────────────────────────────────────

function SectionHeader({
  icon: Icon,
  iconColor,
  title,
  subtitle,
  href,
  hrefLabel = 'View all →',
  children,
}: {
  icon: React.ElementType;
  iconColor?: string;
  title: string;
  subtitle?: string;
  href?: string;
  hrefLabel?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        <div
          className="flex h-8 w-8 items-center justify-center rounded-cr-md"
          style={{
            backgroundColor: iconColor ? `${iconColor}1A` : 'var(--cr-primary-subtle)',
            color: iconColor ?? 'var(--cr-primary)',
          }}
        >
          <Icon className="h-4 w-4" />
        </div>
        <div>
          <h2 className="text-lg font-bold leading-tight" style={{ color: 'var(--cr-foreground)' }}>
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs" style={{ color: 'var(--cr-foreground-muted)' }}>
              {subtitle}
            </p>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2">
        {children}
        {href && (
          <Link
            href={href}
            className="flex items-center gap-1 text-sm font-medium transition-colors"
            style={{ color: 'var(--cr-primary)' }}
          >
            {hrefLabel}
          </Link>
        )}
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default async function HomePage() {
  const session = await getServerSession(authOptions);
  const isLoggedIn = !!session?.user;
  const userId = session?.user?.id ?? null;

  const [
    { showcaseCube, recentlyUpdatedCubes, trendingCubes, featuredArticles, strapiArticles, myCubes, userStats, communityCount },
    bannerAds,
    recentReferrals,
  ] = await Promise.all([
    getHomepageData(userId),
    getSlotAds('homepage_banner'),
    getRecentReferrals(8),
  ]);

  const [myCubeCount, myFavoriteCount, myDraftCount] = userStats ?? ([0, 0, 0] as [number, number, number]);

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
    <div style={{ backgroundColor: 'var(--cr-background)' }}>

      {/* ── HERO ─────────────────────────────────────────────────────────── */}
      {(() => {
        const heroStats: HeroStat[] = isLoggedIn
          ? [
              { label: 'Your Cubes',       value: myCubeCount,     icon: Boxes },
              { label: 'Total Drafts',      value: myDraftCount,    icon: Swords },
              { label: 'Favorites',         value: myFavoriteCount, icon: Heart },
              {
                label: 'Community Members',
                value: communityCount >= 1000
                  ? `${(communityCount / 1000).toFixed(1)}K`
                  : communityCount,
                icon: Users,
              },
            ].filter((s) => s.value !== null && s.value !== undefined) as HeroStat[]
          : [];

        return isLoggedIn ? (
          <DashboardHero
            isLoggedIn={true}
            stats={heroStats}
            createCubeHref="/cubes/create"
          />
        ) : (
          <DashboardHero isLoggedIn={false} />
        );
      })()}

      {/* ── MAIN CONTENT ──────────────────────────────────────────────────── */}
      <div className="container py-8 md:py-10">

        {/* Ad banner */}
        <AdSlot
          slotKey="homepage_banner"
          initialAds={bannerAds}
          className="pb-4"
          adClassName="overflow-hidden rounded-cr-lg"
        />

        {/* ── MY CUBES ───────────────────────────────────────────────────── */}
        {isLoggedIn && myCubes !== null && myCubes.length > 0 ? (
          <MyCubesSortGrid cubes={myCubes as any} />
        ) : (
          <EmptyCubesCTA isLoggedIn={isLoggedIn} />
        )}

        {/* ── FEATURED CUBE ──────────────────────────────────────────────── */}
        {showcaseCube && (
          <section className="py-6">
            <SectionHeader
              icon={Star}
              iconColor="#f59e0b"
              title="Featured Cube"
              subtitle="A cube worth checking out."
              href="/cubes?tab=featured"
              hrefLabel="View all →"
            />

            {/* Featured layout: artwork left, info right */}
            <div
              className="overflow-hidden rounded-cr-lg border"
              style={{
                borderColor: 'var(--cr-card-border)',
                backgroundColor: 'var(--cr-card-background)',
                boxShadow: 'var(--cr-card-shadow)',
              }}
            >
              <div className="grid md:grid-cols-[2fr_3fr]">
                {/* Artwork */}
                <div className="relative min-h-[200px] bg-cr-surface-hover md:min-h-[260px]">
                  {showcaseCube.coverImage ? (
                    <Image
                      src={showcaseCube.coverImage}
                      alt={`${showcaseCube.name} cover`}
                      fill
                      className="object-cover"
                      sizes="(max-width: 768px) 100vw, 40vw"
                      priority
                    />
                  ) : (
                    <div
                      className="absolute inset-0"
                      style={{ backgroundColor: 'var(--cr-surface-hover)' }}
                    />
                  )}
                </div>

                {/* Info */}
                <div className="flex flex-col justify-between p-6">
                  <div>
                    <div className="mb-3 flex flex-wrap gap-2">
                      <span
                        className="rounded-cr-sm px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide"
                        style={{
                          backgroundColor: 'var(--cr-badge-background)',
                          color: 'var(--cr-badge-foreground)',
                          border: '1px solid var(--cr-badge-border)',
                        }}
                      >
                        {showcaseCube.format}
                      </span>
                      <span
                        className="rounded-cr-sm border px-2 py-0.5 text-[11px] font-medium"
                        style={{ borderColor: 'var(--cr-border)', color: 'var(--cr-foreground-secondary)' }}
                      >
                        {showcaseCube.powerLevel}
                      </span>
                      <span
                        className="rounded-cr-sm border px-2 py-0.5 text-[11px] font-medium"
                        style={{ borderColor: 'var(--cr-border)', color: 'var(--cr-foreground-secondary)' }}
                      >
                        {showcaseCube.size} cards
                      </span>
                    </div>
                    <h3
                      className="mb-2 text-2xl font-bold"
                      style={{ color: 'var(--cr-foreground)' }}
                    >
                      {showcaseCube.name}
                    </h3>
                    {showcaseCube.description && (
                      <p
                        className="line-clamp-3 text-sm"
                        style={{ color: 'var(--cr-foreground-muted)' }}
                      >
                        {showcaseCube.description}
                      </p>
                    )}
                  </div>

                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                    <div
                      className="flex items-center gap-4 text-sm"
                      style={{ color: 'var(--cr-foreground-muted)' }}
                    >
                      {showcaseCube.owner && (
                        <Link
                          href={`/profile/${showcaseCube.owner.slug ?? showcaseCube.owner.id}`}
                          className="transition-colors hover:text-cr-foreground"
                        >
                          By {showcaseCube.owner.name ?? 'Unknown'}
                        </Link>
                      )}
                      <span className="flex items-center gap-1">
                        <Heart className="h-3.5 w-3.5" />
                        {showcaseCube._count.favorites}
                      </span>
                      <span className="flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        {showcaseCube._count.cards} cards
                      </span>
                    </div>
                    <Button
                      asChild
                      style={{
                        backgroundColor: 'var(--cr-primary)',
                        color: 'var(--cr-primary-foreground)',
                      }}
                    >
                      <Link href={cubeHref(showcaseCube)}>View Cube</Link>
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ── RECENTLY UPDATED ──────────────────────────────────────────── */}
        {recentlyUpdatedCubes.length > 0 && (
          <section className="py-6">
            <SectionHeader
              icon={Clock}
              title="Recently Updated"
              subtitle="Fresh changes and new cards added by the community."
              href="/cubes?tab=recent"
              hrefLabel="Browse all →"
            />
            <div
              className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4"
              style={{ gap: 'var(--cr-card-gap)' }}
            >
              {recentlyUpdatedCubes.map((cube) => (
                <CubeCard key={cube.id} cube={cube as any} />
              ))}
            </div>
          </section>
        )}

        {/* ── TRENDING CUBES ────────────────────────────────────────────── */}
        {trendingCubes.length > 0 && (
          <section className="py-6">
            <SectionHeader
              icon={TrendingUp}
              title="Trending Cubes"
              subtitle="Popular cubes in the community."
              href="/cubes?tab=trending"
              hrefLabel="Browse all →"
            />
            <div
              className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4"
              style={{ gap: 'var(--cr-card-gap)' }}
            >
              {trendingCubes.map((cube) => (
                <CubeCard key={cube.id} cube={cube as any} />
              ))}
            </div>
          </section>
        )}

        {/* ── AROUND THE WEB ────────────────────────────────────────────── */}
        <HomepageReferralsSection referrals={recentReferrals} />

        {/* ── RECENT ARTICLES ───────────────────────────────────────────── */}
        {articlesToShow.length > 0 && (
          <section className="py-6">
            <SectionHeader
              icon={BookOpen}
              title="Recent Articles"
              href="/learn"
            />
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4" style={{ gap: 'var(--cr-card-gap)' }}>
              {articlesToShow.map((article) => (
                <Link key={article.id} href={`/learn/${article.slug}`} className="group">
                  <div
                    className="flex h-full flex-col overflow-hidden rounded-cr-lg border transition-[border-color,box-shadow] duration-200"
                    style={{
                      backgroundColor: 'var(--cr-card-background)',
                      borderColor: 'var(--cr-card-border)',
                      boxShadow: 'var(--cr-card-shadow)',
                    }}
                  >
                    {article.coverImage && (
                      <div className="relative h-28 w-full overflow-hidden" style={{ backgroundColor: 'var(--cr-surface-hover)' }}>
                        <Image
                          src={article.coverImage.formats?.small?.url ?? article.coverImage.url}
                          alt={article.coverImage.alternativeText ?? article.title}
                          fill
                          className="object-cover"
                          sizes="(max-width: 768px) 100vw, 25vw"
                        />
                      </div>
                    )}
                    <div className="flex flex-1 flex-col p-4">
                      <p
                        className="line-clamp-2 text-sm font-semibold leading-snug transition-colors group-hover:text-cr-primary"
                        style={{ color: 'var(--cr-foreground)' }}
                      >
                        {article.title}
                      </p>
                      {article.summary && (
                        <p
                          className="mt-1.5 line-clamp-2 text-xs"
                          style={{ color: 'var(--cr-foreground-muted)' }}
                        >
                          {article.summary}
                        </p>
                      )}
                      {article.author && (
                        <p
                          className="mt-auto pt-3 text-xs"
                          style={{ color: 'var(--cr-foreground-disabled)' }}
                        >
                          by {article.author}
                        </p>
                      )}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* ── FEATURES GRID — logged-out visitors only ──────────────────── */}
        {!isLoggedIn && (
          <section className="py-8">
            <h2
              className="mb-8 text-center text-2xl font-bold"
              style={{ color: 'var(--cr-foreground)' }}
            >
              Everything You Need for Cube Magic
            </h2>
            <div className="grid gap-5 md:grid-cols-3" style={{ gap: 'var(--cr-card-gap)' }}>
              {[
                {
                  emoji: '🎨',
                  title: 'Design Your Cube',
                  desc: 'Build and manage your cube with powerful tools',
                  items: [
                    'AI-powered card recommendations',
                    'Custom categories and archetypes',
                    'Maybeboard management',
                    'Quick categorization tools',
                    'Import from popular formats',
                  ],
                },
                {
                  emoji: '🎲',
                  title: 'Draft & Play',
                  desc: 'Experience your cube with friends online',
                  items: [
                    'Online draft sessions',
                    'Real-time multiplayer drafting',
                    'Draft history and analytics',
                    'Saved deck management',
                    'Player statistics tracking',
                  ],
                },
                {
                  emoji: '🌟',
                  title: 'Community & Discovery',
                  desc: 'Connect with cube enthusiasts worldwide',
                  items: [
                    'Browse featured cubes',
                    'Read cube primers and guides',
                    'Share playtest reports',
                    'Create inspiration boards',
                    'Follow favorite designers',
                  ],
                },
              ].map(({ emoji, title, desc, items }) => (
                <div
                  key={title}
                  className="flex flex-col rounded-cr-lg border p-6"
                  style={{
                    backgroundColor: 'var(--cr-card-background)',
                    borderColor: 'var(--cr-card-border)',
                    boxShadow: 'var(--cr-card-shadow)',
                  }}
                >
                  <p className="mb-2 text-2xl">{emoji}</p>
                  <h3
                    className="mb-1 text-base font-bold"
                    style={{ color: 'var(--cr-foreground)' }}
                  >
                    {title}
                  </h3>
                  <p className="mb-4 text-sm" style={{ color: 'var(--cr-foreground-muted)' }}>
                    {desc}
                  </p>
                  <ul className="space-y-2">
                    {items.map((item) => (
                      <li key={item} className="flex items-start gap-2 text-sm" style={{ color: 'var(--cr-foreground-secondary)' }}>
                        <span style={{ color: 'var(--cr-primary)' }}>✓</span>
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ── CTA — logged-out visitors only ───────────────────────────── */}
        {!isLoggedIn && (
          <section className="py-8 text-center">
            <div
              className="mx-auto max-w-2xl rounded-cr-xl border p-8 md:p-12"
              style={{
                backgroundColor: 'var(--cr-surface-elevated)',
                borderColor: 'var(--cr-border)',
                boxShadow: 'var(--cr-shadow-md)',
              }}
            >
              <h2
                className="mb-2 text-2xl font-bold md:text-3xl"
                style={{ color: 'var(--cr-foreground)' }}
              >
                Ready to Get Started?
              </h2>
              <p className="mb-6 text-base" style={{ color: 'var(--cr-foreground-muted)' }}>
                Join our community of cube enthusiasts today
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <Button
                  asChild
                  size="lg"
                  style={{
                    backgroundColor: 'var(--cr-primary)',
                    color: 'var(--cr-primary-foreground)',
                  }}
                >
                  <Link href="/auth/signin">Create Account</Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <Link href="/cubes">Browse Cubes</Link>
                </Button>
              </div>
            </div>
          </section>
        )}

      </div>{/* end container */}
    </div>
  );
}

export const dynamic = 'force-dynamic';
