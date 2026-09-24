'use client';

import Link from 'next/link';
import { trpc } from '@/lib/trpc/client';
import { HUBS, type HubDef, type HubFamily } from '@/lib/themes';
import { Skeleton } from '@/components/ui/skeleton';

import { Compass } from 'lucide-react';

// ── family labels ─────────────────────────────────────────────────────────────
const FAMILY_LABELS: Record<HubFamily, string> = {
  strategy: 'Gameplay Themes',
  env: 'Cube Environments',
  meta: 'Meta Types',
};

const FAMILY_ORDER: HubFamily[] = ['strategy', 'env', 'meta'];

// ── hub card ──────────────────────────────────────────────────────────────────
function HubCard({ hub, count }: { hub: HubDef; count?: number }) {
  return (
    <Link
      href={`/themes/${hub.slug}`}
      className="group flex flex-col rounded-cr-lg border p-4 transition-[border-color,box-shadow] duration-200"
      style={{
        backgroundColor: 'var(--cr-card-background)',
        borderColor: 'var(--cr-card-border)',
        boxShadow: 'var(--cr-card-shadow)',
      }}
      onMouseEnter={(e) => {
        const el = e.currentTarget as HTMLElement;
        el.style.borderColor = 'var(--cr-card-hover-border)';
        el.style.boxShadow = 'var(--cr-card-hover-shadow)';
      }}
      onMouseLeave={(e) => {
        const el = e.currentTarget as HTMLElement;
        el.style.borderColor = 'var(--cr-card-border)';
        el.style.boxShadow = 'var(--cr-card-shadow)';
      }}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-2xl leading-none" aria-hidden>
          {hub.icon}
        </span>
        {count != null ? (
          <span
            className="rounded-cr-sm px-2 py-0.5 text-[11px] font-medium tabular-nums"
            style={{
              backgroundColor: 'var(--cr-primary-subtle)',
              color: 'var(--cr-primary)',
            }}
          >
            {count.toLocaleString()} cubes
          </span>
        ) : (
          <Skeleton className="h-5 w-16 rounded-full" />
        )}
      </div>
      <h3
        className="font-semibold leading-tight transition-colors"
        style={{ color: 'var(--cr-foreground)' }}
      >
        {hub.label}
      </h3>
      <p
        className="mt-1 line-clamp-2 text-xs"
        style={{ color: 'var(--cr-foreground-muted)' }}
      >
        {hub.description}
      </p>
    </Link>
  );
}

// ── page ──────────────────────────────────────────────────────────────────────
export default function ThemesIndexPage() {
  const { data: counts } = trpc.themes.hubCounts.useQuery(undefined, {
    staleTime: 1000 * 60 * 10, // 10 min
  });

  const countMap: Record<string, number> = Object.fromEntries(
    (counts ?? []).map((c) => [c.slug, c.count])
  );

  const byFamily = FAMILY_ORDER.map((family) => ({
    family,
    label: FAMILY_LABELS[family],
    hubs: HUBS.filter((h) => h.family === family),
  }));

  return (
    <div className="container max-w-6xl py-8">
      {/* Header */}
      <div className="mb-8">
        <div className="mb-2 flex items-center gap-3">
          <div
            className="flex h-9 w-9 items-center justify-center rounded-cr-md"
            style={{
              backgroundColor: 'var(--cr-primary-subtle)',
              color: 'var(--cr-primary)',
            }}
          >
            <Compass className="h-5 w-5" />
          </div>
          <h1
            className="text-3xl font-bold"
            style={{ color: 'var(--cr-foreground)' }}
          >
            Theme &amp; Archetype Hubs
          </h1>
        </div>
        <p
          className="max-w-2xl"
          style={{ color: 'var(--cr-foreground-muted)' }}
        >
          Explore cubes by gameplay theme, format environment, or meta type. Each hub surfaces top
          cubes, defining cards, packages, and recent additions — or combine two hubs to find the
          intersection.
        </p>
      </div>

      {/* Sections by family */}
      <div className="space-y-12">
        {byFamily.map(({ family, label, hubs }) => (
          <section key={family}>
            <h2
              className="mb-4 text-xl font-semibold"
              style={{ color: 'var(--cr-foreground)' }}
            >
              {label}
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {hubs.map((hub) => (
                <HubCard key={hub.slug} hub={hub} count={countMap[hub.slug]} />
              ))}
            </div>
          </section>
        ))}
      </div>

      {/* Intersection hint */}
      <div
        className="mt-12 rounded-cr-lg border p-5"
        style={{
          backgroundColor: 'var(--cr-surface-hover)',
          borderColor: 'var(--cr-border)',
        }}
      >
        <h3
          className="mb-1 font-semibold"
          style={{ color: 'var(--cr-foreground)' }}
        >
          Hub Intersections
        </h3>
        <p
          className="text-sm"
          style={{ color: 'var(--cr-foreground-muted)' }}
        >
          On any hub page you can add a second hub to see cubes that sit at their intersection —
          for example{' '}
          <Link
            href="/themes/graveyard?with=peasant"
            className="font-medium underline hover:no-underline"
            style={{ color: 'var(--cr-link)' }}
          >
            Peasant + Graveyard
          </Link>{' '}
          or{' '}
          <Link
            href="/themes/storm?with=powered"
            className="font-medium underline hover:no-underline"
            style={{ color: 'var(--cr-link)' }}
          >
            Powered + Storm
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
