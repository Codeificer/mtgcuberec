'use client';

import { useEffect, useState } from 'react';
import { CubeCard } from '@/components/cube-card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Clock, GalleryVerticalEnd, Image as ImageIcon, Search } from 'lucide-react';
import { trpc } from '@/lib/trpc/client';
import { isMtgCategoryAllowed } from '@/lib/cookie-consent';

const PREF_CUBE_VIEW = 'pref:cube-view';
type ViewMode = 'expanded' | 'condensed';

// ─── Types ──────────────────────────────────────────────────────────────────

/** Minimal cube shape CubeCard accepts */
export type CubeGridItem = {
  id: string;
  slug?: string | null;
  name: string;
  description?: string | null;
  coverImage?: string | null;
  format: string;
  powerLevel: string;
  size: number;
  visibility?: string;
  createdAt?: Date | string | null;
  updatedAt?: Date | string | null;
  owner?: { id?: string | null; name?: string | null; slug?: string | null } | null;
  _count?: { favorites?: number; cards?: number } | null;
  /** Card images used as carousel fallback when no coverImage is set */
  cards?: { imageUrl: string | null; isKeyCard?: boolean; name?: string }[] | null;
};

/** A single tab configuration for the tabs bar */
export interface CubeGridTab {
  /** Unique id used as the Tabs value */
  id: string;
  /** Display label */
  label: string;
  /** Optional icon element rendered before the label */
  icon?: React.ReactNode;
  /**
   * Data source for this tab.
   * 'trending'  → cubes.search sorted by favorites desc
   * 'recent'    → cubes.search sorted by createdAt desc
   * 'featured'  → admin.getHomepageFeatures cubes
   * 'static'    → uses the static `cubes` prop passed to CubeGrid
   * 'my-cubes'  → alias for 'static'; renders the cubes prop with its own empty state
   */
  source: 'trending' | 'recent' | 'featured' | 'static' | 'my-cubes';
}

interface CubeGridProps {
  /**
   * Static cube list. Required when any tab has source='static', or when no
   * tabs are configured (pure static mode).
   */
  cubes?: CubeGridItem[];
  isLoading?: boolean;

  /** Message shown when the list is empty and not loading */
  emptyMessage?: string;

  /** Extra content shown inside the empty state card (e.g. a CTA button) */
  emptyAction?: React.ReactNode;

  // ── Controls ────────────────────────────────────────────────────────────

  /**
   * Show the search input. When true and mode is live (tabs with non-static
   * sources or no tabs), the query is sent to the tRPC search endpoint.
   * When the cubes prop is a static list, filtering is done locally.
   */
  showSearch?: boolean;

  /**
   * Show the format + sort-order selects.
   * Same live-vs-local logic as showSearch.
   */
  showFilters?: boolean;

  /** Show the expanded/condensed view-mode switcher */
  showViewToggle?: boolean;

  /** Fix the card variant and hide the toggle */
  fixedVariant?: ViewMode;

  // ── Tabs ────────────────────────────────────────────────────────────────

  /**
   * Tab configuration. When provided, the component renders a Tabs bar and
   * each tab fetches its own data (unless source='static').
   * When omitted, no tabs are rendered.
   */
  tabs?: CubeGridTab[];

  /** Default active tab id (defaults to first tab) */
  defaultTab?: string;

  /**
   * Pre-seed the search input with this value. Useful when the parent page
   * has already captured a query string (e.g. /search?q=...).
   */
  defaultSearch?: string;
}

// ─── Sub-components ─────────────────────────────────────────────────────────

function ViewToggle({ mode, onChange }: { mode: ViewMode; onChange: (m: ViewMode) => void }) {
  return (
    <div
      className="flex items-center gap-0.5 rounded-cr-md border p-0.5"
      style={{ borderColor: 'var(--cr-border)', backgroundColor: 'var(--cr-surface-hover)' }}
    >
      <button
        onClick={() => onChange('expanded')}
        title="Expanded cards"
        className="rounded-cr-sm p-1.5 transition-colors"
        style={{
          backgroundColor: mode === 'expanded' ? 'var(--cr-surface-elevated)' : 'transparent',
          color: mode === 'expanded' ? 'var(--cr-foreground)' : 'var(--cr-foreground-muted)',
        }}
      >
        <GalleryVerticalEnd className="h-4 w-4" />
      </button>
      <button
        onClick={() => onChange('condensed')}
        title="Image cards"
        className="rounded-cr-sm p-1.5 transition-colors"
        style={{
          backgroundColor: mode === 'condensed' ? 'var(--cr-surface-elevated)' : 'transparent',
          color: mode === 'condensed' ? 'var(--cr-foreground)' : 'var(--cr-foreground-muted)',
        }}
      >
        <ImageIcon className="h-4 w-4" />
      </button>
    </div>
  );
}

function LoadingSkeleton({ variant }: { variant: ViewMode }) {
  return (
    <div className="grid gap-[var(--cr-card-gap)] md:grid-cols-2 lg:grid-cols-3">
      {[...Array(6)].map((_, i) =>
        variant === 'condensed' ? (
          <Skeleton key={i} className="h-52" />
        ) : (
          <div
            key={i}
            className="overflow-hidden rounded-cr-lg border"
            style={{
              borderColor: 'var(--cr-card-border)',
              backgroundColor: 'var(--cr-card-background)',
            }}
          >
            <Skeleton className="h-44 w-full rounded-none" />
            <div className="space-y-3 p-5">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="mt-2 h-9 w-full" />
            </div>
          </div>
        )
      )}
    </div>
  );
}

function CubeList({
  cubes,
  isLoading,
  variant,
  emptyMessage,
  emptyAction,
}: {
  cubes: CubeGridItem[];
  isLoading: boolean;
  variant: ViewMode;
  emptyMessage: string;
  emptyAction?: React.ReactNode;
}) {
  if (isLoading) return <LoadingSkeleton variant={variant} />;

  if (cubes.length === 0) {
    return (
      <div
        className="rounded-cr-lg border p-12 text-center"
        style={{ borderColor: 'var(--cr-border)', backgroundColor: 'var(--cr-surface)' }}
      >
        <p className="text-sm" style={{ color: 'var(--cr-foreground-muted)' }}>
          {emptyMessage}
        </p>
        {emptyAction && <div className="mt-4">{emptyAction}</div>}
      </div>
    );
  }

  return (
    <div className="grid gap-[var(--cr-card-gap)] md:grid-cols-2 lg:grid-cols-3">
      {cubes.map((cube) => (
        <CubeCard key={cube.id} cube={cube} variant={variant} />
      ))}
    </div>
  );
}

// ─── Per-tab data hooks ──────────────────────────────────────────────────────

function useTrendingCubes(search: string, format: string, sort: string) {
  const { data, isLoading } = trpc.cubes.search.useQuery({
    page: 1,
    pageSize: 24,
    sortBy: sort as any,
    sortOrder: sort === 'name' ? 'asc' : 'desc',
    query: search || undefined,
    format: format ? [format as any] : undefined,
  });
  return { cubes: (data?.items ?? []) as CubeGridItem[], isLoading };
}

function useRecentCubes(search: string, format: string) {
  const { data, isLoading } = trpc.cubes.search.useQuery({
    page: 1,
    pageSize: 24,
    sortBy: 'updatedAt' as any,
    sortOrder: 'desc',
    query: search || undefined,
    format: format ? [format as any] : undefined,
  });
  return { cubes: (data?.items ?? []) as CubeGridItem[], isLoading };
}

function useFeaturedCubes() {
  const { data, isLoading } = trpc.admin.getHomepageFeatures.useQuery();
  return { cubes: (data?.cubes ?? []) as CubeGridItem[], isLoading };
}

/** A single tab content pane that fetches its own data */
function TabPane({
  tab,
  search,
  format,
  sort,
  staticCubes,
  staticLoading,
  viewMode,
  emptyMessage,
  emptyAction,
}: {
  tab: CubeGridTab;
  search: string;
  format: string;
  sort: string;
  staticCubes: CubeGridItem[];
  staticLoading: boolean;
  viewMode: ViewMode;
  emptyMessage: string;
  emptyAction?: React.ReactNode;
}) {
  const trending = useTrendingCubes(search, format, sort);
  const recent = useRecentCubes(search, format);
  const featured = useFeaturedCubes();

  // Pick the right data based on source
  let cubes: CubeGridItem[];
  let isLoading: boolean;

  if (tab.source === 'static' || tab.source === 'my-cubes') {
    cubes = staticCubes;
    isLoading = staticLoading;
  } else if (tab.source === 'trending') {
    cubes = trending.cubes;
    isLoading = trending.isLoading;
  } else if (tab.source === 'recent') {
    cubes = recent.cubes;
    isLoading = recent.isLoading;
  } else {
    cubes = featured.cubes;
    isLoading = featured.isLoading;
  }

  return (
    <CubeList
      cubes={cubes}
      isLoading={isLoading}
      variant={viewMode}
      emptyMessage={emptyMessage}
      emptyAction={emptyAction}
    />
  );
}

// ─── Main: search-driven pane (no tabs) ─────────────────────────────────────

function LiveSearchPane({
  search,
  format,
  sort,
  viewMode,
  emptyMessage,
  emptyAction,
}: {
  search: string;
  format: string;
  sort: string;
  viewMode: ViewMode;
  emptyMessage: string;
  emptyAction?: React.ReactNode;
}) {
  const { data, isLoading } = trpc.cubes.search.useQuery({
    page: 1,
    pageSize: 24,
    query: search || undefined,
    format: format ? [format as any] : undefined,
    sortBy: sort as any,
    sortOrder: sort === 'name' ? 'asc' : 'desc',
  });
  return (
    <CubeList
      cubes={(data?.items ?? []) as CubeGridItem[]}
      isLoading={isLoading}
      variant={viewMode}
      emptyMessage={emptyMessage}
      emptyAction={emptyAction}
    />
  );
}

// ─── CubeGrid ────────────────────────────────────────────────────────────────

// Default live tabs shown by every "explore" CubeGrid
const DEFAULT_LIVE_TABS: CubeGridTab[] = [
  { id: 'all', label: 'All', source: 'recent' },
  { id: 'trending', label: 'Trending', source: 'trending' },
  {
    id: 'recent',
    label: 'Recently Updated',
    icon: <Clock className="h-3.5 w-3.5" />,
    source: 'recent',
  },
  { id: 'featured', label: 'Featured', source: 'featured' },
];

export function CubeGrid({
  cubes: staticCubes = [],
  isLoading: staticLoading = false,
  emptyMessage = 'No cubes found.',
  emptyAction,
  showSearch = false,
  showFilters = false,
  showViewToggle = true,
  fixedVariant,
  tabs: tabsProp,
  defaultTab,
  defaultSearch = '',
}: CubeGridProps) {
  const [viewMode, setViewMode] = useState<ViewMode>(fixedVariant ?? 'expanded');
  const [search, setSearch] = useState(defaultSearch);
  const [format, setFormat] = useState('');
  const [sort, setSort] = useState('updatedAt');

  // Read user preference from localStorage on mount (only when not fixed)
  useEffect(() => {
    if (fixedVariant) return;
    if (!isMtgCategoryAllowed('functional')) return;
    try {
      const saved = localStorage.getItem(PREF_CUBE_VIEW);
      if (saved === 'condensed' || saved === 'expanded') setViewMode(saved);
    } catch {}
  }, [fixedVariant]);

  function changeViewMode(mode: ViewMode) {
    setViewMode(mode);
    if (!fixedVariant && isMtgCategoryAllowed('functional')) {
      try {
        localStorage.setItem(PREF_CUBE_VIEW, mode);
      } catch {}
    }
  }

  // Resolve effective tabs:
  // • If caller passed explicit tabs, use them as-is.
  // • If caller passed cubes + showSearch/showFilters (explore context), replace
  //   the first "All" tab with a static source so it shows the caller's cubes.
  //   The tab still reads "All" — on my-cubes that IS all of their cubes.
  // • If caller passed showSearch/showFilters but no cubes, use the default live tabs.
  // • Otherwise (pure static, e.g. profile page) no tabs.
  const isExploreContext = showSearch || showFilters;
  const tabs: CubeGridTab[] | undefined =
    tabsProp ??
    (isExploreContext && staticCubes.length > 0
      ? [{ id: 'all', label: 'All', source: 'my-cubes' }, ...DEFAULT_LIVE_TABS.slice(1)]
      : isExploreContext
        ? DEFAULT_LIVE_TABS
        : undefined);

  // Local filtering + sorting for static cubes (my-cubes / profile)
  const filteredStaticCubes = (() => {
    const list = isExploreContext
      ? staticCubes.filter((cube) => {
          const q = search.toLowerCase();
          const matchesSearch =
            !q ||
            cube.name.toLowerCase().includes(q) ||
            (cube.description ?? '').toLowerCase().includes(q);
          const matchesFormat = !format || cube.format === format;
          return matchesSearch && matchesFormat;
        })
      : [...staticCubes];

    if (!isExploreContext || !sort) return list;

    return [...list].sort((a, b) => {
      switch (sort) {
        case 'name':
          return (a.name ?? '').localeCompare(b.name ?? '');
        case 'favorites':
          return (b._count?.favorites ?? 0) - (a._count?.favorites ?? 0);
        case 'size':
          return b.size - a.size;
        case 'updatedAt':
          return new Date(b.updatedAt ?? 0).getTime() - new Date(a.updatedAt ?? 0).getTime();
        case 'createdAt':
          return new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime();
        default:
          return 0;
      }
    });
  })();

  // Determine whether we are in "live query" mode or "static" mode.
  // Live mode: tabs present with non-static sources, OR no tabs + explore context.
  const hasLiveTabs = tabs && tabs.some((t) => t.source !== 'static' && t.source !== 'my-cubes');
  const isLiveMode = hasLiveTabs || (!tabs && isExploreContext);

  const activeEmptyMessage = search || format ? 'No cubes match your filters.' : emptyMessage;

  // ── Controls bar ────────────────────────────────────────────────────────
  const showControlBar = showSearch || showFilters || (showViewToggle && !fixedVariant);

  return (
    <div className="space-y-4">
      {showControlBar && (
        <div className="flex flex-wrap items-center gap-3">
          {showSearch && (
            <div className="relative min-w-[200px] max-w-sm flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: 'var(--cr-foreground-muted)' }}
              />
              <Input
                placeholder="Search cubes..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
          )}

          {showFilters && (
            <>
              <Select
                value={format || 'all'}
                onValueChange={(v) => setFormat(v === 'all' ? '' : v)}
              >
                <SelectTrigger className="w-[160px]">
                  <SelectValue placeholder="All Formats" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Formats</SelectItem>
                  <SelectItem value="VINTAGE">Vintage</SelectItem>
                  <SelectItem value="LEGACY">Legacy</SelectItem>
                  <SelectItem value="MODERN">Modern</SelectItem>
                  <SelectItem value="PIONEER">Pioneer</SelectItem>
                  <SelectItem value="STANDARD">Standard</SelectItem>
                  <SelectItem value="PEASANT">Peasant</SelectItem>
                  <SelectItem value="PAUPER">Pauper</SelectItem>
                  <SelectItem value="CUSTOM">Custom</SelectItem>
                </SelectContent>
              </Select>

              <Select value={sort} onValueChange={setSort}>
                <SelectTrigger className="w-[160px]">
                  <SelectValue placeholder="Sort by" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="updatedAt">Recently Updated</SelectItem>
                  <SelectItem value="createdAt">Newest</SelectItem>
                  <SelectItem value="favorites">Most Favorited</SelectItem>
                  <SelectItem value="name">Name A–Z</SelectItem>
                </SelectContent>
              </Select>
            </>
          )}

          {showViewToggle && !fixedVariant && (
            <div className="ml-auto">
              <ViewToggle mode={viewMode} onChange={changeViewMode} />
            </div>
          )}
        </div>
      )}

      {/* ── Tabs or plain grid ─────────────────────────────────────────────── */}
      {tabs && tabs.length > 0 ? (
        <Tabs defaultValue={defaultTab ?? tabs[0]?.id}>
          <div className="mb-4 flex items-center gap-4">
            <TabsList>
              {tabs.map((tab) => (
                <TabsTrigger key={tab.id} value={tab.id} className="flex items-center gap-1.5">
                  {tab.icon}
                  {tab.label}
                </TabsTrigger>
              ))}
            </TabsList>
            {/* View toggle moves beside tabs when controls bar is hidden */}
            {!showControlBar && showViewToggle && !fixedVariant && (
              <div className="ml-auto">
                <ViewToggle mode={viewMode} onChange={changeViewMode} />
              </div>
            )}
          </div>

          {tabs.map((tab) => (
            <TabsContent key={tab.id} value={tab.id}>
              <TabPane
                tab={tab}
                search={search}
                format={format}
                sort={sort}
                staticCubes={filteredStaticCubes}
                staticLoading={staticLoading}
                viewMode={viewMode}
                emptyMessage={activeEmptyMessage}
                emptyAction={emptyAction}
              />
            </TabsContent>
          ))}
        </Tabs>
      ) : isLiveMode ? (
        <LiveSearchPane
          search={search}
          format={format}
          sort={sort}
          viewMode={viewMode}
          emptyMessage={activeEmptyMessage}
          emptyAction={emptyAction}
        />
      ) : (
        <CubeList
          cubes={filteredStaticCubes}
          isLoading={staticLoading}
          variant={viewMode}
          emptyMessage={activeEmptyMessage}
          emptyAction={emptyAction}
        />
      )}
    </div>
  );
}
