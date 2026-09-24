'use client';

import { useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { trpc } from '@/lib/trpc/client';
import { HUBS, HUB_BY_SLUG } from '@/lib/themes';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { MTGCard } from '@/components/mtg-card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

import {
  Compass,
  Layers,
  TrendingUp,
  Sparkles,
  Package,
  Clock,
  ChevronLeft,
  ChevronRight,
  X,
  Users,
  Zap,
} from 'lucide-react';

// ─────────────────────────────────────────────────────────────────────────────
// Mini helpers
// ─────────────────────────────────────────────────────────────────────────────

const FORMAT_LABELS: Record<string, string> = {
  VINTAGE: 'Vintage', LEGACY: 'Legacy', MODERN: 'Modern',
  PIONEER: 'Pioneer', STANDARD: 'Standard', PEASANT: 'Peasant',
  PAUPER: 'Pauper', CUSTOM: 'Custom',
};
const POWER_LABELS: Record<string, string> = {
  POWERED: 'Powered', UNPOWERED: 'Unpowered', BUDGET: 'Budget', CASUAL: 'Casual',
};

// ─────────────────────────────────────────────────────────────────────────────
// Cube thumbnail card
// ─────────────────────────────────────────────────────────────────────────────

function CubeThumbnailCard({ cube }: { cube: any }) {
  const href = `/cubes/${cube.slug ?? cube.id}`;
  const keyImages: string[] = (cube.cards ?? [])
    .map((c: any) => c.imageUrl)
    .filter(Boolean)
    .slice(0, 3);

  return (
    <Link href={href} className="group block">
      <div
        className="h-full overflow-hidden rounded-cr-lg border transition-[border-color,box-shadow] duration-200"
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
        {/* Stacked card-art strip */}
        {keyImages.length > 0 && (
          <div className="flex h-20 overflow-hidden">
            {keyImages.map((url, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={i}
                src={url}
                alt=""
                className="h-full flex-1 object-cover object-top"
                style={{ marginLeft: i > 0 ? '-16px' : 0 }}
              />
            ))}
          </div>
        )}
        <div className="p-3">
          <p
            className="line-clamp-1 font-semibold leading-tight"
            style={{ color: 'var(--cr-foreground)' }}
          >
            {cube.name}
          </p>
          <p className="mt-0.5 text-xs" style={{ color: 'var(--cr-foreground-muted)' }}>
            by {cube.owner?.name ?? 'Unknown'}
          </p>
          <div className="mt-2 flex flex-wrap gap-1">
            <span
              className="rounded-cr-xs px-1.5 py-0.5 text-[10px] font-medium"
              style={{
                backgroundColor: 'var(--cr-badge-background)',
                color: 'var(--cr-badge-foreground)',
                border: '1px solid var(--cr-badge-border)',
              }}
            >
              {FORMAT_LABELS[cube.format] ?? cube.format}
            </span>
            <span
              className="rounded-cr-xs border px-1.5 py-0.5 text-[10px] font-medium"
              style={{ borderColor: 'var(--cr-border)', color: 'var(--cr-foreground-secondary)' }}
            >
              {POWER_LABELS[cube.powerLevel] ?? cube.powerLevel}
            </span>
            <span
              className="rounded-cr-xs px-1.5 py-0.5 text-[10px] font-medium"
              style={{
                backgroundColor: 'var(--cr-surface-hover)',
                color: 'var(--cr-foreground-muted)',
              }}
            >
              {cube._count?.cards ?? cube.size} cards
            </span>
          </div>
          <div className="mt-1.5 text-[10px]" style={{ color: 'var(--cr-foreground-muted)' }}>
            ♥ {cube._count?.favorites ?? 0}
          </div>
        </div>
      </div>
    </Link>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Card grid (MTG card art)
// ─────────────────────────────────────────────────────────────────────────────

function CardGrid({ cards }: { cards: any[] }) {
  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
      {cards.map((c) => (
        <Link key={c.scryfallId} href={`/cards/${c.scryfallId}`}>
          <div className="relative">
            <MTGCard
              name={c.name}
              imageUrl={c.imageUrl ?? undefined}
              previewImageUrl={c.previewImageUrl ?? undefined}
              manaCost={c.manaCost ?? undefined}
              type={c.type ?? undefined}
              colors={c.colors ?? []}
              rarity={c.rarity ?? undefined}
              showHoverPreview
            />
            {c.cubeCount != null && (
              <div
                className="mt-0.5 text-center text-[10px]"
                style={{ color: 'var(--cr-foreground-muted)' }}
              >
                {c.cubeCount} cubes
              </div>
            )}
          </div>
        </Link>
      ))}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Package item
// ─────────────────────────────────────────────────────────────────────────────

function PackageItem({ pkg }: { pkg: any }) {
  const href = pkg.listType === 'interaction' ? `/interactions/${pkg.id}` : `/lists/${pkg.id}`;
  const isInteraction = pkg.listType === 'interaction';
  return (
    <Link href={href} className="group block">
      <div
        className="h-full cursor-pointer rounded-cr-lg border p-4 transition-[background-color,border-color] duration-150"
        style={{
          backgroundColor: 'var(--cr-surface)',
          borderColor: 'var(--cr-border)',
        }}
        onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.backgroundColor = 'var(--cr-surface-hover)')}
        onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.backgroundColor = 'var(--cr-surface)')}
      >
        <div className="flex items-start gap-2">
          <span
            className="shrink-0 rounded-cr-xs px-1.5 py-0.5 text-[10px] font-semibold capitalize"
            style={{
              backgroundColor: isInteraction ? 'rgba(248,113,113,0.15)' : 'var(--cr-secondary-subtle)',
              color: isInteraction ? 'var(--cr-danger)' : 'var(--cr-secondary)',
            }}
          >
            {pkg.listType}
          </span>
          <p
            className="font-medium leading-tight"
            style={{ color: 'var(--cr-foreground)' }}
          >
            {pkg.name}
          </p>
          <span
            className="ml-auto shrink-0 text-xs"
            style={{ color: 'var(--cr-foreground-muted)' }}
          >
            {pkg._count?.items ?? 0} cards
          </span>
        </div>
        {pkg.description && (
          <p
            className="mt-1.5 line-clamp-2 text-xs"
            style={{ color: 'var(--cr-foreground-muted)' }}
          >
            {pkg.description}
          </p>
        )}
        {(pkg.tags ?? []).length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {(pkg.tags as string[]).slice(0, 4).map((t) => (
              <span
                key={t}
                className="rounded-cr-xs border px-1.5 py-0.5 text-[10px]"
                style={{ borderColor: 'var(--cr-border)', color: 'var(--cr-foreground-muted)' }}
              >
                {t}
              </span>
            ))}
          </div>
        )}
      </div>
    </Link>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Section heading (shared)
// ─────────────────────────────────────────────────────────────────────────────

function SectionHeading({
  icon: Icon,
  label,
  note,
  badge,
}: {
  icon: React.ElementType;
  label: string;
  note?: string;
  badge?: React.ReactNode;
}) {
  return (
    <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold" style={{ color: 'var(--cr-foreground)' }}>
      <Icon className="h-5 w-5" style={{ color: 'var(--cr-primary)' }} />
      {label}
      {note && (
        <span className="text-sm font-normal" style={{ color: 'var(--cr-foreground-muted)' }}>
          {note}
        </span>
      )}
      {badge}
    </h2>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Intersection picker
// ─────────────────────────────────────────────────────────────────────────────

function IntersectionPicker({
  currentSlug,
  secondarySlug,
  onSelect,
}: {
  currentSlug: string;
  secondarySlug?: string;
  onSelect: (slug: string | null) => void;
}) {
  const options = HUBS.filter((h) => h.slug !== currentSlug);

  return (
    <div className="flex items-center gap-2">
      <span className="text-sm" style={{ color: 'var(--cr-foreground-muted)' }}>
        Intersect with:
      </span>
      <Select
        value={secondarySlug ?? '__none__'}
        onValueChange={(v) => onSelect(v === '__none__' ? null : v)}
      >
        <SelectTrigger className="h-8 w-48 text-xs">
          <SelectValue placeholder="None" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="__none__">— None —</SelectItem>
          {options.map((h) => (
            <SelectItem key={h.slug} value={h.slug}>
              {h.icon} {h.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {secondarySlug && (
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onSelect(null)}>
          <X className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Skeleton
// ─────────────────────────────────────────────────────────────────────────────

function PageSkeleton() {
  return (
    <div className="container max-w-6xl space-y-8 py-8">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-5 w-96" />
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="aspect-[5/7] rounded-cr-lg" />
        ))}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Page
// ─────────────────────────────────────────────────────────────────────────────

export default function HubDetailPage() {
  const params = useParams<{ hub: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();

  const hubSlug = params.hub;
  const initialSecondary = searchParams.get('with') ?? undefined;

  const [secondarySlug, setSecondarySlug] = useState<string | undefined>(initialSecondary);
  const [cubesPage, setCubesPage] = useState(1);

  function handleIntersection(slug: string | null) {
    setSecondarySlug(slug ?? undefined);
    setCubesPage(1);
    const url = slug ? `/themes/${hubSlug}?with=${slug}` : `/themes/${hubSlug}`;
    router.replace(url, { scroll: false });
  }

  const { data, isLoading, error } = trpc.themes.getHub.useQuery(
    { slug: hubSlug, secondarySlug, cubesPage },
    { keepPreviousData: true }
  );

  const staticHub = HUB_BY_SLUG[hubSlug];
  const staticSecondary = secondarySlug ? HUB_BY_SLUG[secondarySlug] : undefined;

  if (!staticHub) {
    return (
      <div className="container py-16 text-center">
        <p style={{ color: 'var(--cr-foreground-muted)' }}>Hub &quot;{hubSlug}&quot; not found.</p>
        <Button asChild variant="outline" className="mt-4">
          <Link href="/themes">← Back to Themes</Link>
        </Button>
      </div>
    );
  }

  if (isLoading && !data) return <PageSkeleton />;

  if (error) {
    return (
      <div className="container py-16 text-center">
        <p style={{ color: 'var(--cr-foreground-muted)' }}>Failed to load hub data.</p>
        <Button asChild variant="outline" className="mt-4">
          <Link href="/themes">← Back to Themes</Link>
        </Button>
      </div>
    );
  }

  const hub = data?.hub ?? { ...staticHub };
  const cubeCount = data?.cubeCount ?? 0;
  const topCubes = data?.topCubes;
  const definingCards = data?.definingCards ?? [];
  const stapleCards = data?.stapleCards ?? [];
  const highLiftCards = data?.highLiftCards ?? [];
  const packages = data?.packages ?? [];
  const recentAdditions = data?.recentAdditions ?? [];
  const relatedHubs = data?.relatedHubs ?? [];

  const isIntersection = !!secondarySlug && !!staticSecondary;

  return (
    <div className="container max-w-6xl py-8">
      {/* Breadcrumb */}
      <nav
        className="mb-5 flex items-center gap-1 text-sm"
        style={{ color: 'var(--cr-foreground-muted)' }}
      >
        <Link
          href="/themes"
          className="transition-colors hover:text-cr-foreground"
          style={{ color: 'var(--cr-foreground-muted)' }}
        >
          Themes
        </Link>
        <span>/</span>
        <span style={{ color: 'var(--cr-foreground)' }}>{staticHub.label}</span>
        {isIntersection && (
          <>
            <span>+</span>
            <span style={{ color: 'var(--cr-foreground)' }}>{staticSecondary?.label}</span>
          </>
        )}
      </nav>

      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="mb-1 flex items-center gap-3">
            <span className="text-4xl leading-none" aria-hidden>
              {staticHub.icon}
            </span>
            {isIntersection && (
              <>
                <span className="text-2xl" style={{ color: 'var(--cr-foreground-muted)' }}>+</span>
                <span className="text-3xl leading-none">{staticSecondary?.icon}</span>
              </>
            )}
            <h1
              className="text-3xl font-bold"
              style={{ color: 'var(--cr-foreground)' }}
            >
              {staticHub.label}
              {isIntersection && ` + ${staticSecondary?.label}`}
            </h1>
          </div>
          <p className="max-w-2xl" style={{ color: 'var(--cr-foreground-muted)' }}>
            {isIntersection
              ? `Cubes that combine ${staticHub.label.toLowerCase()} themes with ${staticSecondary?.label.toLowerCase()} environments.`
              : staticHub.description}
          </p>
          <div className="mt-3 flex items-center gap-3">
            {/* Cube count badge */}
            <span
              className="flex items-center gap-1.5 rounded-cr-sm px-2.5 py-1 text-sm font-medium"
              style={{
                backgroundColor: 'var(--cr-primary-subtle)',
                color: 'var(--cr-primary)',
              }}
            >
              <Users className="h-3.5 w-3.5" />
              {cubeCount.toLocaleString()} cubes
            </span>
            {/* Family badge */}
            <span
              className="rounded-cr-sm border px-2.5 py-1 text-xs capitalize"
              style={{ borderColor: 'var(--cr-border)', color: 'var(--cr-foreground-secondary)' }}
            >
              {hub.family}
            </span>
          </div>
        </div>

        {/* Intersection picker */}
        <div className="shrink-0 pt-1">
          <IntersectionPicker
            currentSlug={hubSlug}
            secondarySlug={secondarySlug}
            onSelect={handleIntersection}
          />
        </div>
      </div>

      {cubeCount === 0 ? (
        <div
          className="rounded-cr-lg border py-16 text-center"
          style={{
            backgroundColor: 'var(--cr-surface)',
            borderColor: 'var(--cr-border)',
          }}
        >
          <Compass
            className="mx-auto mb-4 h-12 w-12"
            style={{ color: 'var(--cr-foreground-disabled)' }}
          />
          <p style={{ color: 'var(--cr-foreground-muted)' }}>
            No public cubes found for this{isIntersection ? ' intersection' : ' hub'} yet.
          </p>
        </div>
      ) : (
        <>
          {/* ── Defining cards ─────────────────────────────────────────────── */}
          {definingCards.length > 0 && (
            <section className="mb-10">
              <SectionHeading
                icon={TrendingUp}
                label="Defining Cards"
                note={`most-included across ${isIntersection ? 'intersection ' : ''}${hub.label.toLowerCase()} cubes`}
              />
              <CardGrid cards={definingCards} />
            </section>
          )}

          {/* ── Staples ────────────────────────────────────────────────────── */}
          {stapleCards.length > 0 && stapleCards.length < definingCards.length && (
            <section className="mb-10">
              <SectionHeading
                icon={Layers}
                label="Staples"
                note={`in over 50% of ${hub.label.toLowerCase()} cubes`}
              />
              <CardGrid cards={stapleCards} />
            </section>
          )}

          {/* ── High-lift companions ───────────────────────────────────────── */}
          {highLiftCards.length > 0 && (
            <section className="mb-10">
              <SectionHeading
                icon={Sparkles}
                label="High-Lift Companions"
                note="cards most often cubed alongside the top defining card"
              />
              <CardGrid cards={highLiftCards} />
            </section>
          )}

          {/* ── Recent additions ───────────────────────────────────────────── */}
          {recentAdditions.length > 0 && (
            <section className="mb-10">
              <SectionHeading icon={Clock} label="Recent Additions" note="last 30 days" />
              <CardGrid cards={recentAdditions} />
            </section>
          )}

          {/* ── Packages & interactions ────────────────────────────────────── */}
          {packages.length > 0 && (
            <section className="mb-10">
              <SectionHeading
                icon={packages.some((p: any) => p.listType === 'interaction') ? Zap : Package}
                label="Packages & Interactions"
              />
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {packages.map((pkg: any) => (
                  <PackageItem key={pkg.id} pkg={pkg} />
                ))}
              </div>
            </section>
          )}

          {/* ── Top cubes ─────────────────────────────────────────────────── */}
          {topCubes && topCubes.items.length > 0 && (
            <section className="mb-10">
              <SectionHeading
                icon={Users}
                label="Top Cubes"
                note={isIntersection ? `${staticHub.label} + ${staticSecondary?.label}` : undefined}
                badge={
                  <span
                    className="ml-1 rounded-cr-sm px-2 py-0.5 text-xs font-medium"
                    style={{
                      backgroundColor: 'var(--cr-surface-hover)',
                      color: 'var(--cr-foreground-muted)',
                    }}
                  >
                    {topCubes.total.toLocaleString()}
                  </span>
                }
              />
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {topCubes.items.map((cube: any) => (
                  <CubeThumbnailCard key={cube.id} cube={cube} />
                ))}
              </div>

              {/* Pagination */}
              {topCubes.totalPages > 1 && (
                <div className="mt-5 flex items-center justify-center gap-4">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCubesPage((p) => Math.max(1, p - 1))}
                    disabled={cubesPage === 1}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Previous
                  </Button>
                  <span className="text-sm" style={{ color: 'var(--cr-foreground-muted)' }}>
                    Page {cubesPage} of {topCubes.totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCubesPage((p) => Math.min(topCubes.totalPages, p + 1))}
                    disabled={cubesPage >= topCubes.totalPages}
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </section>
          )}

          {/* ── Related themes ─────────────────────────────────────────────── */}
          {relatedHubs.length > 0 && (
            <section className="mb-4">
              <SectionHeading icon={Compass} label="Related Themes" />
              <div className="flex flex-wrap gap-3">
                {relatedHubs.map((rh: any) => {
                  if (!rh) return null;
                  return (
                    <Link
                      key={rh.slug}
                      href={`/themes/${rh.slug}`}
                      className="flex items-center gap-2 rounded-cr-md border px-3 py-2 text-sm transition-[background-color,border-color] duration-150"
                      style={{
                        borderColor: 'var(--cr-border)',
                        backgroundColor: 'var(--cr-surface)',
                        color: 'var(--cr-foreground)',
                      }}
                      onMouseEnter={(e) => {
                        const el = e.currentTarget as HTMLElement;
                        el.style.borderColor = 'var(--cr-card-hover-border)';
                        el.style.backgroundColor = 'var(--cr-surface-hover)';
                      }}
                      onMouseLeave={(e) => {
                        const el = e.currentTarget as HTMLElement;
                        el.style.borderColor = 'var(--cr-border)';
                        el.style.backgroundColor = 'var(--cr-surface)';
                      }}
                    >
                      <span aria-hidden>{rh.icon}</span>
                      <span className="font-medium">{rh.label}</span>
                      <span
                        className="rounded-cr-xs px-1.5 py-0.5 text-[10px] font-medium"
                        style={{
                          backgroundColor: 'var(--cr-surface-hover)',
                          color: 'var(--cr-foreground-muted)',
                        }}
                      >
                        {rh.count.toLocaleString()}
                      </span>
                      {rh.overlap > 0 && (
                        <span
                          className="rounded-cr-xs border px-1.5 py-0.5 text-[10px]"
                          style={{ borderColor: 'var(--cr-border)', color: 'var(--cr-foreground-muted)' }}
                        >
                          {rh.overlap} shared
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
              <p className="mt-3 text-xs" style={{ color: 'var(--cr-foreground-muted)' }}>
                Click a related theme to explore it, or{' '}
                <button
                  className="underline hover:no-underline"
                  style={{ color: 'var(--cr-link)' }}
                  onClick={() => {
                    const rel = relatedHubs[0];
                    if (rel) handleIntersection(rel.slug);
                  }}
                >
                  intersect with {relatedHubs[0]?.label}
                </button>
                .
              </p>
            </section>
          )}
        </>
      )}
    </div>
  );
}
