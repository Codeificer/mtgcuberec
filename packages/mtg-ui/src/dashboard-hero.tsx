import React from 'react';
import Link from 'next/link';
import { Button } from './ui/button';
import { HeroStats, type HeroStat } from './hero-stats';
import { CreateCubeCTA } from './create-cube-cta';

interface DashboardHeroLoggedInProps {
  isLoggedIn: true;
  stats: HeroStat[];
  createCubeHref: string;
}

interface DashboardHeroLoggedOutProps {
  isLoggedIn: false;
}

export type DashboardHeroProps = DashboardHeroLoggedInProps | DashboardHeroLoggedOutProps;

/**
 * DashboardHero — full-width hero section directly beneath the navigation.
 *
 * Responsible for layout only.  All business data (stats, createCubeHref)
 * must be supplied by the parent (page.tsx).
 *
 * Visual tokens flow from globals.css:
 *   --cr-hero-image / --cr-hero-overlay / --cr-hero-position
 *   --cr-hero-foreground / --cr-hero-muted / --cr-hero-accent
 *   --cr-hero-min-height
 *   --cr-cta-* for the CTA card
 *   --cr-stat-* for the stat items
 */
export function DashboardHero(props: DashboardHeroProps) {
  const { isLoggedIn } = props;

  return (
    <section
      className="relative w-full overflow-hidden"
      style={{ minHeight: 'var(--cr-hero-min-height, 320px)' }}
      aria-label="Dashboard hero"
    >
      {/* Fallback gradient */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{ background: 'linear-gradient(135deg, var(--cr-background-subtle) 0%, var(--cr-surface-selected) 100%)' }}
      />
      {/* Hero artwork */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          backgroundImage: 'var(--cr-hero-image, none)',
          backgroundSize: 'cover',
          backgroundPosition: 'var(--cr-hero-position, center)',
          backgroundRepeat: 'no-repeat',
        }}
      />
      {/* Readability overlay */}
      <div aria-hidden="true" className="absolute inset-0" style={{ background: 'var(--cr-hero-overlay)' }} />

      <div
        className="page-container relative z-10 flex items-center"
        style={{ minHeight: 'inherit', paddingTop: 'var(--cr-space-12)', paddingBottom: 'var(--cr-space-12)' }}
      >
        {isLoggedIn ? (
          <LoggedInLayout stats={props.stats} createCubeHref={props.createCubeHref} />
        ) : (
          <LoggedOutLayout />
        )}
      </div>
    </section>
  );
}

function LoggedInLayout({ stats, createCubeHref }: { stats: HeroStat[]; createCubeHref: string }) {
  return (
    <div className="flex w-full flex-col items-start justify-between gap-10 md:flex-row md:items-center">
      <div className="flex flex-1 flex-col">
        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em]" style={{ color: 'var(--cr-hero-muted)' }}>
          BUILD &nbsp;·&nbsp; DRAFT &nbsp;·&nbsp; DISCOVER &nbsp;·&nbsp; TOGETHER
        </p>
        <h1 className="mb-3 font-bold leading-[1.05]" style={{ fontSize: 'clamp(36px, 4vw, 54px)', color: 'var(--cr-hero-foreground)' }}>
          Welcome{' '}<span style={{ color: 'var(--cr-hero-accent)' }}>back</span>
        </h1>
        <p className="mb-8 text-base leading-relaxed" style={{ color: 'var(--cr-hero-muted)', maxWidth: '480px' }}>
          Manage your cubes, draft with your community, and explore the best of Magic: The Gathering.
        </p>
        <HeroStats stats={stats} />
      </div>
      <div className="w-full md:w-auto md:shrink-0">
        <CreateCubeCTA href={createCubeHref} />
      </div>
    </div>
  );
}

function LoggedOutLayout() {
  return (
    <div className="flex w-full flex-col items-center gap-10 text-center md:flex-row md:items-center md:text-left">
      <div className="flex flex-1 flex-col md:items-start">
        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em]" style={{ color: 'var(--cr-hero-muted)' }}>
          BUILD &nbsp;·&nbsp; DRAFT &nbsp;·&nbsp; DISCOVER &nbsp;·&nbsp; TOGETHER
        </p>
        <h1 className="mb-4 font-bold leading-[1.05]" style={{ fontSize: 'clamp(36px, 4vw, 54px)', color: 'var(--cr-hero-foreground)' }}>
          The Home for{' '}<span style={{ color: 'var(--cr-hero-accent)' }}>MTG Cube</span>
        </h1>
        <p className="mb-8 text-lg leading-relaxed" style={{ color: 'var(--cr-hero-muted)', maxWidth: '500px' }}>
          Design, draft, and discover Magic: The Gathering cubes with data-driven recommendations and a passionate community.
        </p>
        <div className="flex flex-wrap justify-center gap-3 md:justify-start">
          <Button asChild size="lg" style={{ backgroundColor: 'var(--cr-primary)', color: 'var(--cr-primary-foreground)' }}>
            <Link href="/auth/signin">Get Started Free</Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href="/cubes">Explore Cubes</Link>
          </Button>
        </div>
      </div>
      <div className="w-full md:w-auto md:shrink-0">
        <CreateCubeCTA href="/auth/signin" description="Join CubeRec to start building and customizing your first cube." />
      </div>
    </div>
  );
}
