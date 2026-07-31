'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { trpc } from '@/lib/trpc/client';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  BarChart2,
  Package,
  Search,
  Zap,
  Link2,
  Repeat2,
  Lock,
  HelpCircle,
  ExternalLink,
  Trophy,
} from 'lucide-react';

// ── Colour identity → Tailwind dot colour ─────────────────────────────────────

const COLOR_DOT: Record<string, string> = {
  W: 'bg-amber-200 border-amber-400',
  U: 'bg-blue-400 border-blue-600',
  B: 'bg-gray-700 border-gray-500',
  R: 'bg-red-500 border-red-700',
  G: 'bg-green-500 border-green-700',
};

function ColorPips({ colors }: { colors: string[] }) {
  if (!colors.length) {
    return (
      <span
        className="inline-block h-3 w-3 rounded-full border border-gray-400 bg-gray-300"
        title="Colorless"
      />
    );
  }
  return (
    <span className="inline-flex gap-0.5">
      {colors.map((c) => (
        <span
          key={c}
          className={`inline-block h-3 w-3 rounded-full border ${COLOR_DOT[c] ?? 'border-gray-400 bg-gray-300'}`}
          title={c}
        />
      ))}
    </span>
  );
}

// ── Interaction category badge ─────────────────────────────────────────────────

type InteractionCategory = 'combo' | 'synergy' | 'infinite' | 'lock' | 'other';

const CATEGORY_META: Record<
  InteractionCategory,
  { label: string; icon: React.ReactNode; color: string }
> = {
  combo: {
    label: 'Combo',
    icon: <Zap className="h-3.5 w-3.5" />,
    color:
      'bg-yellow-100 text-yellow-800 border-yellow-300 dark:bg-yellow-900/30 dark:text-yellow-300 dark:border-yellow-700',
  },
  synergy: {
    label: 'Synergy',
    icon: <Link2 className="h-3.5 w-3.5" />,
    color:
      'bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-700',
  },
  infinite: {
    label: 'Infinite',
    icon: <Repeat2 className="h-3.5 w-3.5" />,
    color:
      'bg-purple-100 text-purple-800 border-purple-300 dark:bg-purple-900/30 dark:text-purple-300 dark:border-purple-700',
  },
  lock: {
    label: 'Lock',
    icon: <Lock className="h-3.5 w-3.5" />,
    color:
      'bg-red-100 text-red-800 border-red-300 dark:bg-red-900/30 dark:text-red-300 dark:border-red-700',
  },
  other: {
    label: 'Other',
    icon: <HelpCircle className="h-3.5 w-3.5" />,
    color:
      'bg-gray-100 text-gray-700 border-gray-300 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-600',
  },
};

function CategoryBadge({ category }: { category: string | null }) {
  const meta = CATEGORY_META[(category ?? 'other') as InteractionCategory] ?? CATEGORY_META.other;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium ${meta.color}`}
    >
      {meta.icon}
      {meta.label}
    </span>
  );
}

// ── Skeletons ─────────────────────────────────────────────────────────────────

function CardRowSkeleton() {
  return (
    <div className="flex items-center gap-3 border-b border-border py-2.5 last:border-0">
      <Skeleton className="h-5 w-8 shrink-0" />
      <Skeleton className="h-10 w-8 shrink-0 rounded" />
      <div className="flex-1 space-y-1.5">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-3 w-24" />
      </div>
      <Skeleton className="h-5 w-20 shrink-0" />
    </div>
  );
}

function CardGridSkeleton() {
  return (
    <div className="divide-y divide-border">
      {Array.from({ length: 20 }).map((_, i) => (
        <CardRowSkeleton key={i} />
      ))}
    </div>
  );
}

function PkgSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 9 }).map((_, i) => (
        <Skeleton key={i} className="h-28" />
      ))}
    </div>
  );
}

// ── Top Cards tab ─────────────────────────────────────────────────────────────

const RARITY_COLOR: Record<string, string> = {
  common: 'text-gray-400',
  uncommon: 'text-slate-400',
  rare: 'text-yellow-500',
  mythic: 'text-orange-500',
};

function TopCardsTab() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 50;

  const { data, isLoading } = trpc.lists.getTopCards.useQuery();
  const allItems = data?.items ?? [];
  const updatedAt = data?.updatedAt ? new Date(data.updatedAt) : null;

  const filtered = useMemo(() => {
    if (!search.trim()) return allItems;
    const q = search.toLowerCase();
    return allItems.filter(
      (item: any) =>
        item.name.toLowerCase().includes(q) || (item.card?.type ?? '').toLowerCase().includes(q)
    );
  }, [allItems, search]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const pageItems = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  // Reset page when search changes
  useMemo(() => setPage(0), [search]);

  return (
    <div>
      {/* Toolbar */}
      <div className="mb-4 flex items-center gap-3">
        <div className="relative max-w-sm flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Filter cards…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        {updatedAt && (
          <p className="hidden text-xs text-muted-foreground sm:block">
            Last computed {updatedAt.toLocaleDateString()}
          </p>
        )}
        {!isLoading && (
          <p className="text-xs text-muted-foreground">{filtered.length.toLocaleString()} cards</p>
        )}
      </div>

      {isLoading ? (
        <CardGridSkeleton />
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center text-muted-foreground">
            No cards match your filter.
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="rounded-md border">
            <div className="divide-y divide-border">
              {pageItems.map((item: any, idx: number) => {
                const rank = (item.meta as any)?.rank ?? page * PAGE_SIZE + idx + 1;
                const count = (item.meta as any)?.cubeCount;
                const card = item.card;
                return (
                  <div
                    key={item.scryfallId}
                    className="flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-muted/40"
                  >
                    {/* Rank */}
                    <span className="w-8 shrink-0 text-right font-mono text-xs tabular-nums text-muted-foreground">
                      {rank <= 3 ? (
                        <Trophy
                          className={`inline h-4 w-4 ${rank === 1 ? 'text-yellow-500' : rank === 2 ? 'text-slate-400' : 'text-amber-600'}`}
                        />
                      ) : (
                        `#${rank}`
                      )}
                    </span>

                    {/* Card art thumbnail */}
                    <div className="h-11 w-8 shrink-0 overflow-hidden rounded border border-border bg-muted">
                      {card?.imageUrl ? (
                        // eslint-disable-next-line @next/next-image-no-img-element
                        <img
                          src={card.imageUrl}
                          alt={item.name}
                          className="h-full w-full object-cover object-top"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center px-0.5 text-center text-[9px] text-muted-foreground">
                          {item.name.slice(0, 2)}
                        </div>
                      )}
                    </div>

                    {/* Name + type */}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium leading-tight">{item.name}</p>
                      {card?.type && (
                        <p className="truncate text-[11px] text-muted-foreground">{card.type}</p>
                      )}
                    </div>

                    {/* Color pips */}
                    {card?.colors && (
                      <div className="hidden shrink-0 sm:block">
                        <ColorPips colors={card.colors} />
                      </div>
                    )}

                    {/* Rarity */}
                    {card?.rarity && (
                      <span
                        className={`hidden shrink-0 text-[11px] font-medium capitalize md:block ${RARITY_COLOR[card.rarity] ?? 'text-muted-foreground'}`}
                      >
                        {card.rarity}
                      </span>
                    )}

                    {/* Cube count */}
                    {count != null && (
                      <Badge
                        variant="secondary"
                        className="h-5 shrink-0 px-1.5 py-0 text-[11px] tabular-nums"
                      >
                        {count.toLocaleString()} cubes
                      </Badge>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-center gap-2">
              <button
                disabled={page === 0}
                onClick={() => setPage((p) => p - 1)}
                className="rounded border px-3 py-1.5 text-sm transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
              >
                ← Prev
              </button>
              <span className="text-sm text-muted-foreground">
                Page {page + 1} of {totalPages}
              </span>
              <button
                disabled={page >= totalPages - 1}
                onClick={() => setPage((p) => p + 1)}
                className="rounded border px-3 py-1.5 text-sm transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next →
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ── Packages tab ──────────────────────────────────────────────────────────────

function PackagesTab() {
  const [search, setSearch] = useState('');

  const { data, isLoading } = trpc.lists.browsePackages.useQuery({ limit: 200 });
  const allPackages: any[] = data?.items ?? [];

  const filtered = useMemo(() => {
    if (!search.trim()) return allPackages;
    const q = search.toLowerCase();
    return allPackages.filter(
      (p: any) =>
        p.name.toLowerCase().includes(q) ||
        (p.description ?? '').toLowerCase().includes(q) ||
        (p.group ?? '').toLowerCase().includes(q)
    );
  }, [allPackages, search]);

  // Group by `group` when not searching
  const groups = useMemo(() => {
    if (search.trim()) return null;
    const map = new Map<string, any[]>();
    for (const pkg of allPackages) {
      const g = pkg.group ?? 'Other';
      if (!map.has(g)) map.set(g, []);
      map.get(g)!.push(pkg);
    }
    return map;
  }, [allPackages, search]);

  return (
    <div>
      <div className="relative mb-4 max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search packages…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {isLoading ? (
        <PkgSkeleton />
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center text-muted-foreground">
            No packages found.
          </CardContent>
        </Card>
      ) : search.trim() ? (
        /* Flat search results */
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((pkg: any) => (
            <PackageCard key={pkg.id} pkg={pkg} />
          ))}
        </div>
      ) : (
        /* Grouped default view */
        <div className="space-y-8">
          {groups &&
            Array.from(groups.entries()).map(([group, pkgs]) => (
              <section key={group}>
                <div className="mb-3 flex items-center gap-2">
                  <h3 className="text-base font-semibold">{group}</h3>
                  <Badge variant="outline" className="text-xs">
                    {pkgs.length}
                  </Badge>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {pkgs.map((pkg: any) => (
                    <PackageCard key={pkg.id} pkg={pkg} />
                  ))}
                </div>
              </section>
            ))}
        </div>
      )}
    </div>
  );
}

function PackageCard({ pkg }: { pkg: any }) {
  return (
    <Card className="flex flex-col transition-colors hover:border-primary/60">
      <CardContent className="flex flex-1 flex-col gap-2 pb-3 pt-4">
        <div className="flex items-start justify-between gap-2">
          <p className="line-clamp-2 text-sm font-semibold leading-snug">{pkg.name}</p>
          <Badge variant="secondary" className="shrink-0 text-[11px]">
            {pkg._count.items} cards
          </Badge>
        </div>
        {pkg.description && (
          <p className="line-clamp-2 text-xs text-muted-foreground">{pkg.description}</p>
        )}
        <div className="mt-auto flex items-center justify-between pt-1">
          {pkg.group && (
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
              {pkg.group}
            </span>
          )}
          <Link
            href={`/lists/${pkg.id}`}
            className="ml-auto flex items-center gap-1 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
          >
            View <ExternalLink className="h-3 w-3" />
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

// ── Combos tab ────────────────────────────────────────────────────────────────

const CATEGORY_ORDER: InteractionCategory[] = ['combo', 'infinite', 'lock', 'synergy', 'other'];

function CombosTab() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<InteractionCategory | 'all'>('all');

  const { data: interactions = [], isLoading } = trpc.lists.browseInteractions.useQuery({
    limit: 200,
  });

  const filtered = useMemo(() => {
    let list = interactions as any[];
    if (category !== 'all') list = list.filter((i: any) => i.category === category);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (i: any) =>
          i.name.toLowerCase().includes(q) || (i.description ?? '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [interactions, category, search]);

  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const i of interactions as any[]) {
      m[i.category ?? 'other'] = (m[i.category ?? 'other'] ?? 0) + 1;
    }
    return m;
  }, [interactions]);

  return (
    <div>
      {/* Category chips */}
      <div className="mb-4 flex flex-wrap gap-2">
        {(['all', ...CATEGORY_ORDER] as const).map((cat) => {
          const isActive = category === cat;
          const meta = cat !== 'all' ? CATEGORY_META[cat] : null;
          const count = cat === 'all' ? (interactions as any[]).length : (counts[cat] ?? 0);
          return (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                isActive
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border text-muted-foreground hover:border-foreground hover:text-foreground'
              }`}
            >
              {meta?.icon}
              {cat === 'all' ? 'All' : meta?.label}
              <span className="opacity-60">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Search */}
      <div className="relative mb-4 max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search combos…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {isLoading ? (
        <PkgSkeleton />
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center text-muted-foreground">
            No combos found.{' '}
            <Link href="/lists" className="text-foreground underline">
              Browse all lists
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item: any) => (
            <Card key={item.id} className="transition-colors hover:border-primary/60">
              <CardContent className="flex flex-col gap-2 pb-3 pt-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="line-clamp-2 text-sm font-semibold leading-snug">{item.name}</p>
                  <Badge variant="secondary" className="shrink-0 text-[11px]">
                    {item._count.items} cards
                  </Badge>
                </div>
                {item.description && (
                  <p className="line-clamp-2 text-xs text-muted-foreground">{item.description}</p>
                )}
                <div className="flex items-center justify-between pt-1">
                  <CategoryBadge category={item.category} />
                  <Link
                    href={`/lists/${item.id}`}
                    className="flex items-center gap-1 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
                  >
                    View <ExternalLink className="h-3 w-3" />
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function CubeMetaPage() {
  return (
    <div className="container max-w-5xl py-8">
      {/* Header */}
      <div className="mb-7">
        <div className="mb-2 flex items-center gap-3">
          <BarChart2 className="h-7 w-7 text-primary" />
          <h1 className="text-3xl font-bold">Cube Meta</h1>
        </div>
        <p className="max-w-2xl text-muted-foreground">
          The most commonly included cards, packages, and combos across all public cubes. Card
          counts are pre-computed and refreshed daily.
        </p>
      </div>

      <Tabs defaultValue="cards">
        <TabsList className="mb-6">
          <TabsTrigger value="cards" className="flex items-center gap-1.5">
            <Trophy className="h-3.5 w-3.5" />
            Top Cards
          </TabsTrigger>
          <TabsTrigger value="packages" className="flex items-center gap-1.5">
            <Package className="h-3.5 w-3.5" />
            Packages
          </TabsTrigger>
          <TabsTrigger value="combos" className="flex items-center gap-1.5">
            <Zap className="h-3.5 w-3.5" />
            Combos
          </TabsTrigger>
        </TabsList>

        <TabsContent value="cards">
          <TopCardsTab />
        </TabsContent>

        <TabsContent value="packages">
          <PackagesTab />
        </TabsContent>

        <TabsContent value="combos">
          <CombosTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
