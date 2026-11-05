'use client';

import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { detectFormat, FORMAT_VERSIONING, type ImportFormat, type VersioningLevel } from '@/lib/formats';
import { useImportJobs } from '@/lib/import-job-context';
import { trpc } from '@/lib/trpc/client';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { MTGCard, CardViewToggle, type ViewMode } from '@/components/mtg-card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Plus,
  Search,
  X,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  ClipboardList,
  CheckCircle2,
  XCircle,
  Loader2,
  Package,
  ArrowDownToLine,
  Layers,
  FolderOpen,
} from 'lucide-react';
import { useDebounce } from '@/hooks/use-debounce';

// ── Constants ──────────────────────────────────────────────────────────────

const MAIN_TYPES = [
  'Artifact',
  'Creature',
  'Enchantment',
  'Instant',
  'Land',
  'Planeswalker',
  'Sorcery',
];
const SUPERTYPES = ['Basic', 'Legendary', 'Snow', 'World'];
// Well-known MTG keyword abilities (sorted)
const KEYWORDS = [
  'Deathtouch',
  'Defender',
  'Double Strike',
  'Equip',
  'First Strike',
  'Flash',
  'Flying',
  'Haste',
  'Hexproof',
  'Indestructible',
  'Lifelink',
  'Menace',
  'Prowess',
  'Reach',
  'Shroud',
  'Trample',
  'Vigilance',
  'Ward',
  'Fear',
  'Intimidate',
  'Shadow',
  'Horsemanship',
  'Skulk',
  'Unblockable',
  'Dredge',
  'Escape',
  'Flashback',
  'Jump-start',
  'Madness',
  'Disturb',
  'Embalm',
  'Eternalize',
  'Unearth',
  'Aftermath',
  'Cycling',
  'Kicker',
  'Overload',
  'Replicate',
  'Splice',
  'Transmute',
  'Annihilator',
  'Cascade',
  'Convoke',
  'Delve',
  'Emerge',
  'Exploit',
  'Extort',
  'Improvise',
  'Offering',
  'Persist',
  'Populate',
  'Proliferate',
  'Rebound',
  'Riot',
  'Scavenge',
  'Undying',
  'Wither',
  'Enlist',
  'Fabricate',
  'Modular',
  'Sunburst',
  'Protection',
  'Landwalk',
  'Phasing',
  'Bestow',
  'Cipher',
  'Morph',
  'Megamorph',
  'Mutate',
  'Ninjutsu',
  'Reconfigure',
  'Retrace',
  'Suspend',
  'Totem armor',
  'Transform',
].sort();
const COLORS = [
  {
    code: 'W',
    label: 'White',
    bg: 'bg-yellow-50 border-yellow-300 text-yellow-800 hover:bg-yellow-100',
  },
  { code: 'U', label: 'Blue', bg: 'bg-blue-50 border-blue-300 text-blue-800 hover:bg-blue-100' },
  {
    code: 'B',
    label: 'Black',
    bg: 'bg-neutral-200 border-neutral-500 text-neutral-800 hover:bg-neutral-300',
  },
  { code: 'R', label: 'Red', bg: 'bg-red-50 border-red-300 text-red-800 hover:bg-red-100' },
  {
    code: 'G',
    label: 'Green',
    bg: 'bg-green-50 border-green-300 text-green-800 hover:bg-green-100',
  },
  {
    code: 'C',
    label: 'Colorless',
    bg: 'bg-gray-100 border-gray-400 text-gray-700 hover:bg-gray-200',
  },
];
const RARITIES = ['common', 'uncommon', 'rare', 'mythic'];

// Reusable number-range row
function RangeInputs({
  label,
  min,
  max,
  onMinChange,
  onMaxChange,
}: {
  label: string;
  min: string;
  max: string;
  onMinChange: (v: string) => void;
  onMaxChange: (v: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <div className="flex items-center gap-2">
        <Input
          type="number"
          min={0}
          max={99}
          placeholder="Min"
          value={min}
          onChange={(e) => onMinChange(e.target.value)}
          className="h-7 w-20 text-xs"
        />
        <span className="text-xs text-muted-foreground">–</span>
        <Input
          type="number"
          min={0}
          max={99}
          placeholder="Max"
          value={max}
          onChange={(e) => onMaxChange(e.target.value)}
          className="h-7 w-20 text-xs"
        />
      </div>
    </div>
  );
}

// ── Typeahead + dropdown chip input ───────────────────────────────────────
// Shows all options when focused (scrollable), filters as you type.

export function ChipTypeahead({
  label,
  value,
  options,
  onChange,
  allowCustom = false,
}: {
  label: string;
  value: string[];
  options: string[];
  onChange: (v: string[]) => void;
  /** When true, typing a value not in options shows an "Add …" option. */
  allowCustom?: boolean;
}) {
  const [inputVal, setInputVal] = useState('');
  const [open, setOpen] = useState(false);

  // When typing: filter by query. When open with no query: show all unselected options.
  const displayOptions = useMemo(() => {
    const unselected = options.filter((o) => !value.includes(o));
    if (!inputVal.trim()) return unselected.slice(0, 100); // cap for performance
    const lower = inputVal.toLowerCase();
    return unselected.filter((o) => o.toLowerCase().includes(lower)).slice(0, 50);
  }, [inputVal, options, value]);

  const trimmed = inputVal.trim();
  const canAddCustom =
    allowCustom &&
    trimmed.length > 0 &&
    !value.some((v) => v.toLowerCase() === trimmed.toLowerCase()) &&
    !options.some((o) => o.toLowerCase() === trimmed.toLowerCase());

  const add = (opt: string) => {
    onChange([...value, opt]);
    setInputVal('');
  };
  const remove = (opt: string) => onChange(value.filter((v) => v !== opt));

  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      {/* Use onMouseDown on dropdown items to fire before onBlur closes the list */}
      <div className="relative">
        <Input
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && canAddCustom) {
              e.preventDefault();
              add(trimmed);
            }
          }}
          placeholder={`Search or scroll ${label.toLowerCase()}…`}
          className="h-7 pr-6 text-xs"
        />
        {/* Caret icon */}
        <ChevronDown
          className={`pointer-events-none absolute right-1.5 top-1/2 h-3 w-3 -translate-y-1/2 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`}
        />
        {open && (displayOptions.length > 0 || canAddCustom) && (
          <div className="absolute left-0 top-full z-20 mt-0.5 max-h-48 w-full overflow-y-auto rounded-md border bg-popover shadow-md">
            {displayOptions.map((opt) => (
              <button
                key={opt}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  add(opt);
                }}
                className="w-full px-2.5 py-1.5 text-left text-xs hover:bg-accent hover:text-accent-foreground"
              >
                {opt}
              </button>
            ))}
            {canAddCustom && (
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  add(trimmed);
                }}
                className="flex w-full items-center gap-1.5 border-t px-2.5 py-1.5 text-left text-xs text-primary hover:bg-accent hover:text-accent-foreground"
              >
                <Plus className="h-3 w-3" />
                Add "{trimmed}"
              </button>
            )}
          </div>
        )}
        {open && displayOptions.length === 0 && !canAddCustom && trimmed && (
          <div className="absolute left-0 top-full z-20 mt-0.5 w-full rounded-md border bg-popover px-2.5 py-2 text-xs text-muted-foreground shadow-md">
            No matches
          </div>
        )}
      </div>
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {value.map((v) => (
            <Badge
              key={v}
              variant="secondary"
              className="cursor-pointer gap-1 pr-1 text-xs"
              onClick={() => remove(v)}
            >
              {v}
              <X className="h-2.5 w-2.5" />
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Version picker ─────────────────────────────────────────────────────────

function VersionPicker({
  name,
  currentScryfallId,
  onSelect,
  onClose,
}: {
  name: string;
  currentScryfallId: string;
  onSelect: (card: any) => void;
  onClose: () => void;
}) {
  const { data: versions, isLoading } = trpc.cards.getVersions.useQuery({ name });

  return (
    <div className="col-span-full space-y-2 rounded-md border bg-muted/40 p-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-muted-foreground">
          {isLoading
            ? 'Loading versions…'
            : `${versions?.length ?? 0} printing${versions?.length !== 1 ? 's' : ''} of ${name}`}
        </p>
        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onClose}>
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>
      {isLoading && (
        <div className="flex gap-2">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="aspect-[5/7] w-20" />
          ))}
        </div>
      )}
      {versions && (
        <div className="flex flex-wrap gap-2">
          {versions.map((v: any) => (
            <div
              key={v.scryfallId}
              className={`relative w-20 cursor-pointer rounded transition-transform hover:scale-105 ${v.scryfallId === currentScryfallId ? 'ring-2 ring-primary' : ''}`}
              onClick={() => {
                onSelect(v);
                onClose();
              }}
              title={`${v.setName} #${v.collectorNumber} (${v.rarity})`}
            >
              <MTGCard
                name={v.name}
                imageUrl={v.imageUrl || undefined}
                previewImageUrl={v.previewImageUrl || undefined}
                manaCost={v.manaCost || undefined}
                type={v.type}
                colors={v.colors}
                rarity={v.rarity}
              />
              <p className="mt-0.5 truncate px-0.5 text-center text-[9px] leading-tight text-muted-foreground">
                {v.set.toUpperCase()}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Package pick dialog — uses CardSearch in static mode ───────────────────

function PackagePickDialog({
  pkg,
  open,
  onClose,
  onAddCards,
  excludeCards,
}: {
  pkg: any;
  open: boolean;
  onClose: () => void;
  onAddCards: (cards: any[]) => void;
  excludeCards?: Set<string>;
}) {
  const utils = trpc.useUtils();
  const [pkgCards, setPkgCards] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  // Local selection map mirroring the Set<string> CardSearch expects
  const [selected, setSelected] = useState<Map<string, any>>(new Map());

  // Load cards when dialog opens
  useMemo(() => {
    if (!open) return;
    setSelected(new Map());
    setLoading(true);
    utils.lists.getPackageCards
      .fetch({ id: pkg.id })
      .then((items) => {
        const cards = items
          .map((item: any) => item.card)
          .filter((c: any): c is NonNullable<typeof c> => !!c);
        setPkgCards(cards);
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, pkg.id]);

  function handleCardSelect(card: any) {
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(card.scryfallId)) next.delete(card.scryfallId);
      else next.set(card.scryfallId, card);
      return next;
    });
  }

  function handleVersionSwap(oldId: string, newCard: any) {
    setSelected((prev) => {
      if (!prev.has(oldId)) return prev;
      const next = new Map(prev);
      next.delete(oldId);
      next.set(newCard.scryfallId, newCard);
      return next;
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) onClose();
      }}
    >
      <DialogContent className="max-h-[85vh] max-w-4xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="h-4 w-4" />
            {pkg.name}
          </DialogTitle>
          <DialogDescription>Select cards to add to your list.</DialogDescription>
        </DialogHeader>

        {/* Selection confirm bar */}
        {selected.size > 0 && (
          <div className="flex items-center justify-between rounded-lg border bg-muted/30 p-3">
            <span className="text-sm font-medium">
              {selected.size} card{selected.size !== 1 ? 's' : ''} selected
            </span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setSelected(new Map())}>
                Clear
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  onAddCards(Array.from(selected.values()));
                  onClose();
                }}
              >
                <Plus className="mr-1.5 h-4 w-4" />
                Add {selected.size}
              </Button>
            </div>
          </div>
        )}

        {/* CardSearch in static mode — skeletons + filter panel + card grid */}
        <CardSearch
          staticCards={pkgCards}
          staticLoading={loading}
          onCardSelect={handleCardSelect}
          onVersionSwap={handleVersionSwap}
          onAddAll={(cards) => {
            onAddCards(cards);
            onClose();
          }}
          selectedCards={new Set(selected.keys())}
          excludeCards={excludeCards}
        />
      </DialogContent>
    </Dialog>
  );
}

// ── Packages tab ───────────────────────────────────────────────────────────

function PackagesTab({
  onAddAll,
  excludeCards,
}: {
  onAddAll: (cards: any[]) => void;
  excludeCards?: Set<string>;
}) {
  const utils = trpc.useUtils();
  const [search, setSearch] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [activeGroup, setActiveGroup] = useState<string | null>(null);
  const [activeTags, setActiveTags] = useState<string[]>([]);
  const [loadingPkgId, setLoadingPkgId] = useState<string | null>(null);
  const [pickPkg, setPickPkg] = useState<any | null>(null);

  const { data: groupItems = [] } = trpc.lists.listPackageGroups.useQuery();
  const { data: allTags = [] } = trpc.lists.listPackageTags.useQuery();

  const { data, isLoading, fetchNextPage, hasNextPage } =
    trpc.lists.browsePackages.useInfiniteQuery(
      { limit: 200 },
      { getNextPageParam: (last: any) => last.nextCursor }
    );

  const allPackages = data?.pages.flatMap((p: any) => p.items) ?? [];

  const filtered = useMemo(() => {
    let list = allPackages;
    if (activeGroup) list = list.filter((p: any) => p.group === activeGroup);
    if (activeTags.length > 0) {
      list = list.filter((p: any) => activeTags.every((t: string) => (p.tags ?? []).includes(t)));
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (p: any) =>
          p.name.toLowerCase().includes(q) || (p.description ?? '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [allPackages, activeGroup, activeTags, search]);

  async function handleAddAll(pkg: any) {
    setLoadingPkgId(pkg.id);
    try {
      const items = await utils.lists.getPackageCards.fetch({ id: pkg.id });
      const cards = items
        .map((item: any) => item.card)
        .filter((c: any): c is NonNullable<typeof c> => !!c)
        .filter((c: any) => !excludeCards?.has(c.scryfallId));
      if (cards.length > 0) onAddAll(cards);
    } finally {
      setLoadingPkgId(null);
    }
  }

  const activeFilterCount = (activeGroup ? 1 : 0) + activeTags.length;
  const hasFilters = activeFilterCount > 0 || !!search.trim();

  function clearFilters() {
    setActiveGroup(null);
    setActiveTags([]);
  }

  return (
    <div className="space-y-3">
      {/* Search bar + Filters button — same layout as Search Cards tab */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search packages…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 pr-10"
          />
          {search && (
            <Button
              variant="ghost"
              size="icon"
              className="absolute right-1 top-1/2 h-8 w-8 -translate-y-1/2"
              onClick={() => setSearch('')}
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
        <Button
          variant={filtersOpen || activeFilterCount > 0 ? 'default' : 'outline'}
          size="sm"
          className="shrink-0 gap-1.5"
          onClick={() => setFiltersOpen((v) => !v)}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Filters
          {activeFilterCount > 0 && (
            <Badge variant="secondary" className="ml-0.5 h-4 px-1 text-[10px]">
              {activeFilterCount}
            </Badge>
          )}
        </Button>
      </div>

      {/* Collapsible filter panel */}
      {filtersOpen && (
        <div className="space-y-4 rounded-md border bg-muted/30 p-4">
          {/* Group */}
          {groupItems.length > 0 && (
            <div className="space-y-1.5">
              <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Layers className="h-3.5 w-3.5" />
                Group
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveGroup(null)}
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors ${!activeGroup ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground hover:border-foreground hover:text-foreground'}`}
                >
                  All
                </button>
                {groupItems.map(({ group }: { group: string }) => (
                  <button
                    key={group}
                    type="button"
                    onClick={() => setActiveGroup((prev) => (prev === group ? null : group))}
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors ${activeGroup === group ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground hover:border-foreground hover:text-foreground'}`}
                  >
                    {group}
                  </button>
                ))}
              </div>
            </div>
          )}

          {groupItems.length > 0 && allTags.length > 0 && <Separator />}

          {/* Tags */}
          {allTags.length > 0 && (
            <ChipTypeahead
              label="Tags"
              value={activeTags}
              options={allTags}
              onChange={setActiveTags}
            />
          )}

          {activeFilterCount > 0 && (
            <div className="flex justify-end">
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs text-muted-foreground"
                onClick={clearFilters}
              >
                <X className="mr-1 h-3 w-3" />
                Clear all filters
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Loading */}
      {isLoading && (
        <div className="space-y-2">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-lg" />
          ))}
        </div>
      )}

      {/* Package list */}
      {!isLoading && filtered.length === 0 && (
        <p className="py-8 text-center text-sm text-muted-foreground">
          {hasFilters ? 'No packages match your filter.' : 'No packages available.'}
        </p>
      )}

      {filtered.length > 0 && (
        <div className="divide-y overflow-hidden rounded-lg border">
          {filtered.map((pkg: any) => (
            <div key={pkg.id} className="flex items-center gap-3 px-4 py-3">
              <Package className="h-4 w-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="text-sm font-medium leading-tight">{pkg.name}</p>
                  {pkg.group && (
                    <span className="rounded-full bg-primary/10 px-1.5 py-0 text-[10px] text-primary">
                      {pkg.group}
                    </span>
                  )}
                  {(pkg.tags ?? []).map((t: string) => (
                    <span
                      key={t}
                      className="rounded-full border px-1.5 py-0 text-[10px] text-muted-foreground"
                    >
                      {t}
                    </span>
                  ))}
                </div>
                {pkg.description && (
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">{pkg.description}</p>
                )}
                <p className="mt-0.5 text-xs text-muted-foreground">{pkg._count.items} cards</p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setPickPkg(pkg)}
                  className="gap-1.5"
                >
                  Pick Cards
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={loadingPkgId === pkg.id}
                  onClick={() => handleAddAll(pkg)}
                  className="gap-1.5"
                >
                  {loadingPkgId === pkg.id ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Loading…
                    </>
                  ) : (
                    <>
                      <ArrowDownToLine className="h-3.5 w-3.5" />
                      Add All
                    </>
                  )}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {hasNextPage && (
        <div className="pt-1 text-center">
          <Button variant="ghost" size="sm" onClick={() => fetchNextPage()}>
            Load more
          </Button>
        </div>
      )}

      {/* Package card-pick dialog */}
      {pickPkg && (
        <PackagePickDialog
          pkg={pickPkg}
          open={!!pickPkg}
          onClose={() => setPickPkg(null)}
          onAddCards={(cards) => {
            onAddAll(cards);
            setPickPkg(null);
          }}
          excludeCards={excludeCards}
        />
      )}
    </div>
  );
}

// ── Props ──────────────────────────────────────────────────────────────────

interface CardSearchProps {
  onCardSelect: (card: any) => void;
  onAddAll?: (cards: any[]) => void;
  selectedCards?: Set<string>;
  excludeCards?: Set<string>;
  /**
   * Called when the user switches a selected card to a different printing.
   * Receives the old scryfallId and the new card so the parent can do an
   * in-place swap rather than delete+add.
   */
  onVersionSwap?: (oldScryfallId: string, newCard: any) => void;
  /** Pre-seed filter state on first render */
  initialFilters?: {
    types?: string[];
    includeTokens?: boolean;
  };
  /**
   * When provided, CardSearch operates in "static mode": the search query
   * and DB fetch are skipped and all filters are applied client-side against
   * this list. The Packages tab is hidden. Used by PackagePickDialog.
   */
  staticCards?: any[];
  /** Show loading skeletons (used in static mode while the caller fetches cards). */
  staticLoading?: boolean;
  /**
   * When provided, the Import List tab uses the global background import
   * pipeline instead of the local state machine. The import runs even if the
   * user navigates away and cards are added to the cube automatically on
   * completion — no manual "Add Cards" click needed.
   */
  importTarget?: {
    cubeDbId: string;
    cubeName: string;
    cubeSlug: string;
  };
}

// ── Main component ─────────────────────────────────────────────────────────

export function CardSearch({
  onCardSelect,
  onAddAll,
  onVersionSwap,
  selectedCards,
  excludeCards,
  initialFilters,
  staticCards,
  staticLoading,
  importTarget,
}: CardSearchProps) {
  const isStatic = Array.isArray(staticCards);

  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 300);

  // Filter state (seeded from initialFilters on first render)
  const [filtersOpen, setFiltersOpen] = useState(
    () => !!(initialFilters?.types?.length || initialFilters?.includeTokens)
  );
  const [colors, setColors] = useState<string[]>([]);
  const [exactColors, setExactColors] = useState(false);
  const [supertypes, setSupertypes] = useState<string[]>([]);
  const [types, setTypes] = useState<string[]>(() => initialFilters?.types ?? []);
  const [subtypes, setSubtypes] = useState<string[]>([]);
  const [rarities, setRarities] = useState<string[]>([]);
  const [sets, setSets] = useState<string[]>([]);
  const [cmcMin, setCmcMin] = useState('');
  const [cmcMax, setCmcMax] = useState('');
  const [powerMin, setPowerMin] = useState('');
  const [powerMax, setPowerMax] = useState('');
  const [toughnessMin, setToughnessMin] = useState('');
  const [toughnessMax, setToughnessMax] = useState('');
  const [oracleText, setOracleText] = useState('');
  const [formats, setFormats] = useState<string[]>([]);
  const [priceMin, setPriceMin] = useState('');
  const [priceMax, setPriceMax] = useState('');
  const [oracleTags, setOracleTags] = useState<string[]>([]);
  const [artTags, setArtTags] = useState<string[]>([]);
  const [keywords, setKeywords] = useState<string[]>([]);
  const [includeTokens, setIncludeTokens] = useState(() => initialFilters?.includeTokens ?? false);
  const [includeArtCards, setIncludeArtCards] = useState(false);
  const [includeNumberedCards, setIncludeNumberedCards] = useState(false);

  // View mode (image / text)
  const [viewMode, setViewMode] = useState<ViewMode>('image');

  // Version picker / version overrides
  const [versionPickerFor, setVersionPickerFor] = useState<string | null>(null);
  const [versionOverrides, setVersionOverrides] = useState<Map<string, any>>(new Map());

  // Typeahead options (loaded once)
  const { data: filterOptions } = trpc.cards.getFilterOptions.useQuery(undefined, {
    staleTime: Infinity,
  });

  // Set display options: "Set Name (CODE)" and reverse-map to code for the query
  const setOptions = useMemo(
    () => filterOptions?.sets.map((s) => `${s.name} (${s.code.toUpperCase()})`) ?? [],
    [filterOptions]
  );
  const selectedSetCodes = useMemo(
    () =>
      sets.map((s) => {
        const m = s.match(/\(([^)]+)\)$/);
        return m ? m[1]!.toLowerCase() : s.toLowerCase();
      }),
    [sets]
  );

  const parseNum = (v: string) => (v !== '' && /^\d+$/.test(v) ? parseInt(v, 10) : undefined);

  const parsePrice = (v: string) =>
    v !== '' && /^\d+(\.\d+)?$/.test(v) ? parseFloat(v) : undefined;

  const activeFilterCount =
    colors.length +
    supertypes.length +
    types.length +
    subtypes.length +
    rarities.length +
    sets.length +
    formats.length +
    oracleTags.length +
    artTags.length +
    keywords.length +
    (cmcMin ? 1 : 0) +
    (cmcMax ? 1 : 0) +
    (powerMin ? 1 : 0) +
    (powerMax ? 1 : 0) +
    (toughnessMin ? 1 : 0) +
    (toughnessMax ? 1 : 0) +
    (oracleText ? 1 : 0) +
    (priceMin ? 1 : 0) +
    (priceMax ? 1 : 0) +
    (includeTokens ? 1 : 0);

  const hasSearch = debouncedQuery.length >= 2 || activeFilterCount > 0;

  // ── Remote search (normal mode) ─────────────────────────────────────────
  const { data: results, isLoading } = trpc.cards.search.useQuery(
    {
      query: debouncedQuery || undefined,
      colors: colors.length ? colors : undefined,
      exactColors: exactColors || undefined,
      supertypes: supertypes.length ? supertypes : undefined,
      types: types.length ? types : undefined,
      subtypes: subtypes.length ? subtypes : undefined,
      rarities: rarities.length ? rarities : undefined,
      sets: selectedSetCodes.length ? selectedSetCodes : undefined,
      cmcMin: parseNum(cmcMin),
      cmcMax: parseNum(cmcMax),
      powerMin: parseNum(powerMin),
      powerMax: parseNum(powerMax),
      toughnessMin: parseNum(toughnessMin),
      toughnessMax: parseNum(toughnessMax),
      oracleText: oracleText || undefined,
      formats: formats.length ? formats : undefined,
      priceMin: parsePrice(priceMin),
      priceMax: parsePrice(priceMax),
      oracleTags: oracleTags.length ? oracleTags : undefined,
      artTags: artTags.length ? artTags : undefined,
      keywords: keywords.length ? keywords : undefined,
      includeTokens,
      includeArtCards,
      includeNumberedCards,
      page: 1,
      pageSize: 20,
    },
    { enabled: !isStatic && hasSearch }
  );

  // ── Static / client-side filter (package mode) ──────────────────────────
  const staticResults = useMemo(() => {
    if (!isStatic) return undefined;
    const pn = parseNum;
    let list = (staticCards ?? []).map((c) => versionOverrides.get(c.name) ?? c);

    // name query
    if (debouncedQuery.length >= 1) {
      const q = debouncedQuery.toLowerCase();
      list = list.filter((c: any) => c.name.toLowerCase().includes(q));
    }
    // colors
    if (colors.length > 0) {
      list = list.filter((c: any) => {
        const cardColors: string[] = c.colors ?? [];
        if (exactColors) {
          return (
            cardColors.length === colors.length && colors.every((col) => cardColors.includes(col))
          );
        }
        return colors.some((col) => cardColors.includes(col));
      });
    }
    // supertypes
    if (supertypes.length > 0) {
      list = list.filter((c: any) => supertypes.every((s: string) => (c.type ?? '').includes(s)));
    }
    // types
    if (types.length > 0) {
      list = list.filter((c: any) => types.some((t: string) => (c.type ?? '').includes(t)));
    }
    // subtypes
    if (subtypes.length > 0) {
      list = list.filter((c: any) =>
        subtypes.every((s: string) => (c.type ?? '').toLowerCase().includes(s.toLowerCase()))
      );
    }
    // rarities
    if (rarities.length > 0) {
      list = list.filter((c: any) => rarities.includes((c.rarity ?? '').toLowerCase()));
    }
    // set codes
    if (selectedSetCodes.length > 0) {
      list = list.filter((c: any) => selectedSetCodes.includes((c.set ?? '').toLowerCase()));
    }
    // cmc
    const cmcMinN = pn(cmcMin),
      cmcMaxN = pn(cmcMax);
    if (cmcMinN !== undefined) list = list.filter((c: any) => (c.cmc ?? 0) >= cmcMinN);
    if (cmcMaxN !== undefined) list = list.filter((c: any) => (c.cmc ?? 0) <= cmcMaxN);
    // power
    const powerMinN = pn(powerMin),
      powerMaxN = pn(powerMax);
    if (powerMinN !== undefined)
      list = list.filter((c: any) => parseInt(c.power ?? '', 10) >= powerMinN);
    if (powerMaxN !== undefined)
      list = list.filter((c: any) => parseInt(c.power ?? '', 10) <= powerMaxN);
    // toughness
    const toughMinN = pn(toughnessMin),
      toughMaxN = pn(toughnessMax);
    if (toughMinN !== undefined)
      list = list.filter((c: any) => parseInt(c.toughness ?? '', 10) >= toughMinN);
    if (toughMaxN !== undefined)
      list = list.filter((c: any) => parseInt(c.toughness ?? '', 10) <= toughMaxN);
    // oracle text
    if (oracleText.trim()) {
      const q = oracleText.toLowerCase();
      list = list.filter((c: any) => (c.oracleText ?? '').toLowerCase().includes(q));
    }
    // keywords
    if (keywords.length > 0) {
      list = list.filter((c: any) => {
        const text = (c.oracleText ?? '').toLowerCase();
        return keywords.every((kw: string) => text.includes(kw.toLowerCase()));
      });
    }
    // exclude
    list = list.filter((c: any) => !excludeCards?.has(c.scryfallId));
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isStatic,
    staticCards,
    debouncedQuery,
    colors,
    exactColors,
    supertypes,
    types,
    subtypes,
    rarities,
    selectedSetCodes,
    cmcMin,
    cmcMax,
    powerMin,
    powerMax,
    toughnessMin,
    toughnessMax,
    oracleText,
    keywords,
    excludeCards,
    versionOverrides,
  ]);

  const dedupedResults = isStatic
    ? staticResults
    : results?.items
        .filter((card: any) => !excludeCards?.has(card.scryfallId))
        .map((card: any) => versionOverrides.get(card.name) ?? card);

  const toggleColor = (code: string) =>
    setColors((prev) => (prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]));

  const toggleSupertype = (s: string) =>
    setSupertypes((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));

  const toggleRarity = (r: string) =>
    setRarities((prev) => (prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]));

  const toggleFormat = (f: string) =>
    setFormats((prev) => (prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f]));

  const clearAllFilters = () => {
    setColors([]);
    setExactColors(false);
    setSupertypes([]);
    setTypes([]);
    setSubtypes([]);
    setRarities([]);
    setSets([]);
    setCmcMin('');
    setCmcMax('');
    setPowerMin('');
    setPowerMax('');
    setToughnessMin('');
    setToughnessMax('');
    setOracleText('');
    setFormats([]);
    setPriceMin('');
    setPriceMax('');
    setOracleTags([]);
    setArtTags([]);
    setKeywords([]);
    setIncludeTokens(false);
    setIncludeArtCards(false);
    setIncludeNumberedCards(false);
  };

  const toggleVersionPicker = (scryfallId: string) =>
    setVersionPickerFor((prev) => (prev === scryfallId ? null : scryfallId));

  // ── Import-list state ───────────────────────────────────────────────────
  const [importText, setImportText] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Format detection state
  const [detectedFormat, setDetectedFormat] = useState<ImportFormat | null>(null);
  const [ambiguousCandidates, setAmbiguousCandidates] = useState<[ImportFormat, ImportFormat] | null>(null);
  // Only set when user has manually chosen one of the ambiguous options
  const [chosenFormat, setChosenFormat] = useState<ImportFormat | null>(null);

  // Re-detect whenever text changes; reset manual choice when text changes substantially
  useEffect(() => {
    if (!importText.trim()) {
      setDetectedFormat(null);
      setAmbiguousCandidates(null);
      setChosenFormat(null);
      return;
    }
    const result = detectFormat(importText);
    if (result.certain) {
      setDetectedFormat(result.format);
      setAmbiguousCandidates(null);
      setChosenFormat(null);
    } else {
      setDetectedFormat(null);
      setAmbiguousCandidates(result.candidates);
      // Don't reset chosenFormat — user may have already picked
    }
  }, [importText]);

  // The format actually in use: manual choice > certain detection > null
  const activeFormat = chosenFormat ?? detectedFormat;
  // Versioning level for the active format (null when no format is known yet)
  const activeVersioning: VersioningLevel | null = activeFormat ? FORMAT_VERSIONING[activeFormat] : null;

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      file.text().then((text) => {
        setImportText(text);
        setChosenFormat(null); // let detection run fresh on new file
        // Reset so the same file can be re-selected if needed
        e.target.value = '';
      });
    },
    [],
  );
  // Local status is only used when there is no importTarget (legacy inline mode)
  const [importStatus, setImportStatus] = useState<
    { name: string; status: 'found' | 'not_found' }[]
  >([]);
  const [importLoading, setImportLoading] = useState(false);
  const [importQueued, setImportQueued] = useState(false); // background job started
  const utils = trpc.useUtils();

  const { startImport } = useImportJobs();

  /**
   * Extract card names from `text` using the active format parser.
   * Falls back to the original line-stripping heuristic for plain lists.
   */
  const parseImportLines = useCallback((text: string): string[] => {
    const fmt = activeFormat;

    // XMage: extract name from "qty [SET:num] Name"
    if (fmt === 'xmage') {
      return text
        .split('\n')
        .map(l => l.trim())
        .filter(l => l && !l.startsWith('#') && !l.startsWith('//'))
        .map(l => {
          const m = /^(?:SB:\s*)?\d+\s+\[[^\]]+\]\s+(.+)$/i.exec(l);
          return m ? m[1]!.trim() : null;
        })
        .filter((n): n is string => n !== null && n.length > 0);
    }

    // Forge .dck: extract name from "qty Name|SET", skip section headers
    if (fmt === 'forge-dck') {
      return text
        .split('\n')
        .map(l => l.trim())
        .filter(l => l && !l.startsWith('#') && !/^\[/.test(l) && !l.includes('='))
        .map(l => {
          const m = /^\d+\s+(.+?)(?:\|[A-Z0-9]{1,8})?$/i.exec(l);
          return m ? m[1]!.trim() : null;
        })
        .filter((n): n is string => n !== null && n.length > 0);
    }

    // Card-versions / Arena: extract name from "qty Name (SET) num"
    if (fmt === 'card-versions') {
      return text
        .split('\n')
        .map(l => l.trim())
        .filter(l => l && !l.startsWith('#') && !l.startsWith('//'))
        .map(l => {
          const m = /^\d+\s+(.+?)\s+\([A-Z0-9]{2,6}\)\s+[A-Za-z0-9★*-]+$/i.exec(l);
          return m ? m[1]!.trim() : null;
        })
        .filter((n): n is string => n !== null && n.length > 0);
    }

    // CubeCobra CSV: name is the first column (quoted)
    if (fmt === 'cubecobra-csv') {
      return text
        .split('\n')
        .slice(1) // skip header row
        .map(l => l.trim())
        .filter(l => l.length > 0)
        .map(l => {
          // First field, possibly quoted
          const m = /^"([^"]+)"|^([^,]+)/.exec(l);
          return m ? (m[1] ?? m[2] ?? '').trim() : null;
        })
        .filter((n): n is string => n !== null && n.length > 0);
    }

    // card-name / mtgo / fallback: strip optional leading quantity
    return text
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !l.startsWith('//') && !l.startsWith('#'))
      .filter((l) => !/^sideboard\s*:?\s*$/i.test(l))
      .filter((l) => !/^\[/.test(l)) // skip section headers
      .map((l) => l.replace(/^\d+x?\s+/i, '').trim())
      .filter((l) => l.length > 0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFormat]);

  const handleImport = useCallback(async () => {
    const names = parseImportLines(importText);
    if (names.length === 0) return;

    // ── Background mode: hand off to global context ──────────────────────
    if (importTarget) {
      startImport({
        cubeDbId: importTarget.cubeDbId,
        cubeName: importTarget.cubeName,
        cubeSlug: importTarget.cubeSlug,
        names,
      });
      setImportQueued(true);
      setImportText('');
      return;
    }

    // ── Legacy inline mode (no importTarget) ────────────────────────────
    setImportLoading(true);
    setImportStatus([]);
    const results: { name: string; status: 'found' | 'not_found' }[] = [];
    for (const name of names) {
      try {
        const card = await utils.cards.getByName.fetch({ name, exact: false });
        if (card) {
          onCardSelect(card);
          results.push({ name: card.name, status: 'found' });
        } else {
          results.push({ name, status: 'not_found' });
        }
      } catch {
        results.push({ name, status: 'not_found' });
      }
    }
    setImportStatus(results);
    setImportLoading(false);
  }, [importText, importTarget, parseImportLines, utils, onCardSelect, startImport]);

  return (
    <div className="space-y-4">
      {!isStatic && (
        <p className="text-sm text-muted-foreground">
          Search for individual cards by name or use filters. Use <strong>Add Card Packages</strong>{' '}
          to add curated groups of cards at once, or <strong>Import List</strong> to paste a
          decklist.
        </p>
      )}
      <Tabs defaultValue="search" className="space-y-4">
        <TabsList>
          <TabsTrigger value="search" className="gap-1.5">
            <Search className="h-3.5 w-3.5" />
            {isStatic ? 'Filter' : 'Search Cards'}
          </TabsTrigger>
          {onAddAll && !isStatic && (
            <TabsTrigger value="packages" className="gap-1.5">
              <Package className="h-3.5 w-3.5" />
              Add Card Packages
            </TabsTrigger>
          )}
          {!isStatic && (
            <TabsTrigger value="import" className="gap-1.5">
              <ClipboardList className="h-3.5 w-3.5" />
              Import List
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="import" className="space-y-4">
          {/* ── Shared format detection feedback ───────────────────────────── */}
          {importText.trim().length > 0 && (
            activeFormat ? (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-green-600" />
                <span>
                  Format detected:{' '}
                  <span className="font-medium capitalize">{activeFormat}</span>
                  {' · '}
                  {activeVersioning === 'full' && (
                    <span className="text-green-700 dark:text-green-400 font-medium">
                      set + collector number included
                    </span>
                  )}
                  {activeVersioning === 'set-only' && (
                    <span className="text-sky-700 dark:text-sky-400 font-medium">
                      set code included, no collector number
                    </span>
                  )}
                  {activeVersioning === 'none' && (
                    <span className="text-muted-foreground">
                      name only — no version data
                    </span>
                  )}
                </span>
              </div>
            ) : ambiguousCandidates ? (
              <div className="rounded-md border border-amber-300 bg-amber-50 dark:bg-amber-950/30 px-3 py-2.5 text-sm space-y-2">
                <p className="font-medium text-amber-800 dark:text-amber-300">
                  Which format is this list?
                </p>
                <p className="text-amber-700 dark:text-amber-400 text-xs">
                  This list looks like either a plain card-name list or an MTGO export — both use the same line format. Pick one to continue:
                </p>
                <div className="flex gap-2">
                  {ambiguousCandidates.map((fmt) => (
                    <Button
                      key={fmt}
                      size="sm"
                      variant={chosenFormat === fmt ? 'default' : 'outline'}
                      className="capitalize"
                      onClick={() => setChosenFormat(fmt)}
                    >
                      {fmt === 'card-name' ? 'Card names' : 'MTGO'}
                    </Button>
                  ))}
                </div>
              </div>
            ) : null
          )}

          {importTarget ? (
            /* ── Background import mode ─────────────────────────────────── */
            importQueued ? (
              <div className="flex items-center gap-2 rounded-md border bg-muted/40 px-4 py-3 text-sm">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" />
                <span>
                  Import queued — cards will be added to the cube automatically. You can leave this
                  page; watch the progress bar in the bottom-right corner.
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="ml-auto shrink-0"
                  onClick={() => setImportQueued(false)}
                >
                  Import more
                </Button>
              </div>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">
                  Paste a list or load a file. Supported: plain names, Arena / card-versions,
                  XMage .dck, Forge .dck, MTGO, CubeCobra CSV. Cards will be added in the
                  background — you can navigate away at any time.
                </p>
                <Textarea
                  placeholder={'Lightning Bolt\n1 Counterspell (LEA) 55\n1 [MH2:2] Arcbound Javelineer'}
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  className="min-h-[180px] font-mono text-sm"
                />
                <div className="flex items-center gap-2">
                  <Button
                    onClick={handleImport}
                    disabled={parseImportLines(importText).length === 0 || (ambiguousCandidates !== null && chosenFormat === null)}
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Import{' '}
                    {parseImportLines(importText).length > 0
                      ? `${parseImportLines(importText).length} card${parseImportLines(importText).length !== 1 ? 's' : ''}`
                      : 'Cards'}
                  </Button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".txt,.csv,.dck,.dec"
                    className="hidden"
                    onChange={handleFileSelect}
                    aria-label="Load list from file"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <FolderOpen className="mr-2 h-4 w-4" />
                    Load from file
                  </Button>
                </div>
              </>
            )
          ) : (
            /* ── Legacy inline mode (no importTarget) ───────────────────── */
            <>
              <p className="text-sm text-muted-foreground">
                Paste a list or load a file. Supported: plain names, Arena / card-versions,
                XMage .dck, Forge .dck, MTGO, CubeCobra CSV.
              </p>
              <Textarea
                placeholder={'Lightning Bolt\n1 Counterspell (LEA) 55\n1 [MH2:2] Arcbound Javelineer'}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                className="min-h-[180px] font-mono text-sm"
              />
              <div className="flex items-center gap-2">
                <Button
                  onClick={handleImport}
                  disabled={importLoading || parseImportLines(importText).length === 0 || (ambiguousCandidates !== null && chosenFormat === null)}
                >
                  {importLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Importing…
                    </>
                  ) : (
                    <>
                      <Plus className="mr-2 h-4 w-4" />
                      Import{' '}
                      {parseImportLines(importText).length > 0
                        ? `${parseImportLines(importText).length} card${parseImportLines(importText).length !== 1 ? 's' : ''}`
                        : 'Cards'}
                    </>
                  )}
                </Button>
                {importStatus.length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setImportStatus([]);
                      setImportText('');
                    }}
                  >
                    Clear
                  </Button>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,.csv,.dck,.dec"
                  className="hidden"
                  onChange={handleFileSelect}
                  aria-label="Load list from file"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <FolderOpen className="mr-2 h-4 w-4" />
                  Load from file
                </Button>
              </div>
              {importStatus.length > 0 && (
                <div className="divide-y rounded-md border text-sm">
                  {importStatus.map((r, i) => (
                    <div key={i} className="flex items-center gap-2 px-3 py-1.5">
                      {r.status === 'found' ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" />
                      ) : (
                        <XCircle className="h-4 w-4 shrink-0 text-destructive" />
                      )}
                      <span
                        className={
                          r.status === 'not_found' ? 'text-muted-foreground line-through' : ''
                        }
                      >
                        {r.name}
                      </span>
                      {r.status === 'not_found' && (
                        <span className="ml-auto text-xs text-destructive">Not found</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </TabsContent>

        <TabsContent value="search" className="space-y-4">
          {/* ── Search bar + filter toggle ──────────────────────────────────── */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Search by name…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pl-10 pr-10"
              />
              {query && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute right-1 top-1/2 h-8 w-8 -translate-y-1/2"
                  onClick={() => setQuery('')}
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
            <Button
              variant={filtersOpen || activeFilterCount > 0 ? 'default' : 'outline'}
              size="sm"
              className="shrink-0 gap-1.5"
              onClick={() => setFiltersOpen((v) => !v)}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filters
              {activeFilterCount > 0 && (
                <Badge variant="secondary" className="ml-0.5 h-4 px-1 text-[10px]">
                  {activeFilterCount}
                </Badge>
              )}
            </Button>
          </div>

          {!isStatic && query.length > 0 && query.length < 2 && !activeFilterCount && (
            <p className="py-2 text-center text-sm text-muted-foreground">
              Type at least 2 characters to search
            </p>
          )}

          {/* ── Filter panel ────────────────────────────────────────────────── */}
          {filtersOpen && (
            <div className="space-y-4 rounded-md border bg-muted/30 p-4">
              {/* ── Color ─────────────────────────────────────────────────── */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-muted-foreground">Color</p>
                  {colors.length > 0 && (
                    <label className="flex cursor-pointer select-none items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={exactColors}
                        onChange={(e) => setExactColors(e.target.checked)}
                        className="h-3 w-3 rounded"
                      />
                      <span className="text-[11px] text-muted-foreground">
                        Exact (no other colors)
                      </span>
                    </label>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {COLORS.map(({ code, label, bg }) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => toggleColor(code)}
                      className={`rounded border px-2.5 py-1 text-xs font-medium transition-colors ${
                        colors.includes(code)
                          ? 'border-primary bg-primary text-primary-foreground'
                          : bg
                      }`}
                      title={label}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <Separator />

              {/* ── Supertype ─────────────────────────────────────────────── */}
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground">Supertype</p>
                <div className="flex flex-wrap gap-1.5">
                  {SUPERTYPES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => toggleSupertype(s)}
                      className={`rounded border px-2.5 py-1 text-xs font-medium transition-colors ${
                        supertypes.includes(s)
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border hover:bg-muted'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <Separator />

              {/* ── Card type + Subtype ───────────────────────────────────── */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <ChipTypeahead
                  label="Card Type"
                  value={types}
                  options={MAIN_TYPES}
                  onChange={setTypes}
                />
                <ChipTypeahead
                  label="Subtype"
                  value={subtypes}
                  options={filterOptions?.subtypes ?? []}
                  onChange={setSubtypes}
                />
              </div>

              <Separator />

              {/* ── Numeric ranges ────────────────────────────────────────── */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <RangeInputs
                  label="Mana Value (CMC)"
                  min={cmcMin}
                  max={cmcMax}
                  onMinChange={setCmcMin}
                  onMaxChange={setCmcMax}
                />
                <RangeInputs
                  label="Power"
                  min={powerMin}
                  max={powerMax}
                  onMinChange={setPowerMin}
                  onMaxChange={setPowerMax}
                />
                <RangeInputs
                  label="Toughness"
                  min={toughnessMin}
                  max={toughnessMax}
                  onMinChange={setToughnessMin}
                  onMaxChange={setToughnessMax}
                />
              </div>

              <Separator />

              {/* ── Rarity ────────────────────────────────────────────────── */}
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground">Rarity</p>
                <div className="flex flex-wrap gap-1.5">
                  {RARITIES.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => toggleRarity(r)}
                      className={`rounded border px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                        rarities.includes(r)
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border hover:bg-muted'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <Separator />

              {/* ── Set ───────────────────────────────────────────────────── */}
              <ChipTypeahead label="Set" value={sets} options={setOptions} onChange={setSets} />

              <Separator />

              {/* ── Keywords ──────────────────────────────────────────────── */}
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground">Keywords</p>
                <div className="flex flex-wrap gap-1.5">
                  {KEYWORDS.map((kw) => (
                    <button
                      key={kw}
                      type="button"
                      onClick={() =>
                        setKeywords((prev) =>
                          prev.includes(kw) ? prev.filter((k) => k !== kw) : [...prev, kw]
                        )
                      }
                      className={`rounded border px-2.5 py-1 text-xs font-medium transition-colors ${
                        keywords.includes(kw)
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border hover:bg-muted'
                      }`}
                    >
                      {kw}
                    </button>
                  ))}
                </div>
              </div>

              <Separator />

              {/* ── Oracle text ───────────────────────────────────────────── */}
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground">Oracle Text Contains</p>
                <Input
                  value={oracleText}
                  onChange={(e) => setOracleText(e.target.value)}
                  placeholder="e.g. flying, draw a card, enters the battlefield…"
                  className="h-7 text-xs"
                />
              </div>

              <Separator />

              {/* ── Format legality ───────────────────────────────────────── */}
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground">Legal in Format</p>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      'standard',
                      'pioneer',
                      'modern',
                      'legacy',
                      'vintage',
                      'pauper',
                      'commander',
                    ] as const
                  ).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => toggleFormat(f)}
                      className={`rounded border px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                        formats.includes(f)
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border hover:bg-muted'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              <Separator />

              {/* ── Price (USD) ───────────────────────────────────────────── */}
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground">Price USD</p>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    min={0}
                    step={0.01}
                    placeholder="Min $"
                    value={priceMin}
                    onChange={(e) => setPriceMin(e.target.value)}
                    className="h-7 w-24 text-xs"
                  />
                  <span className="text-xs text-muted-foreground">–</span>
                  <Input
                    type="number"
                    min={0}
                    step={0.01}
                    placeholder="Max $"
                    value={priceMax}
                    onChange={(e) => setPriceMax(e.target.value)}
                    className="h-7 w-24 text-xs"
                  />
                </div>
              </div>

              <Separator />

              {/* ── Oracle tags + Art tags ─────────────────────────────────── */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <ChipTypeahead
                  label="Oracle Tags"
                  value={oracleTags}
                  options={filterOptions?.oracleTags ?? []}
                  onChange={setOracleTags}
                />
                <ChipTypeahead
                  label="Art Tags"
                  value={artTags}
                  options={filterOptions?.artTags ?? []}
                  onChange={setArtTags}
                />
              </div>

              <Separator />

              {/* ── Card type exclusions + clear ──────────────────────────── */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                  {(
                    [
                      {
                        checked: includeTokens,
                        onChange: setIncludeTokens,
                        label: 'Include tokens',
                      },
                      {
                        checked: includeArtCards,
                        onChange: setIncludeArtCards,
                        label: 'Include art cards',
                      },
                      {
                        checked: includeNumberedCards,
                        onChange: setIncludeNumberedCards,
                        label: 'Include numbered/★ variants',
                      },
                    ] as const
                  ).map(({ checked, onChange, label }) => (
                    <label
                      key={label}
                      className="flex cursor-pointer select-none items-center gap-1.5"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => onChange(e.target.checked)}
                        className="h-3.5 w-3.5 rounded"
                      />
                      <span className="text-xs text-muted-foreground">{label}</span>
                    </label>
                  ))}
                </div>
                {activeFilterCount > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs text-muted-foreground"
                    onClick={clearAllFilters}
                  >
                    <X className="mr-1 h-3 w-3" />
                    Clear all filters
                  </Button>
                )}
              </div>
            </div>
          )}

          {/* ── Loading skeletons ────────────────────────────────────────────── */}
          {(isStatic ? staticLoading : isLoading) && (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {[...Array(12)].map((_, i) => (
                <Skeleton key={i} className="aspect-[5/7]" />
              ))}
            </div>
          )}

          {/* ── Results grid ────────────────────────────────────────────────── */}
          {dedupedResults && dedupedResults.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">
                  {isStatic
                    ? `${dedupedResults.length} card${dedupedResults.length !== 1 ? 's' : ''}`
                    : `Found ${dedupedResults.length} card${dedupedResults.length !== 1 ? 's' : ''}`}
                </p>
                <div className="ml-auto flex items-center gap-2">
                  <CardViewToggle mode={viewMode} onChange={setViewMode} />
                  {onAddAll && (
                    <Button variant="outline" size="sm" onClick={() => onAddAll(dedupedResults)}>
                      <Plus className="mr-2 h-4 w-4" />
                      Add All {dedupedResults.length} Card{dedupedResults.length !== 1 ? 's' : ''}
                    </Button>
                  )}
                </div>
              </div>

              <div
                className={
                  viewMode === 'text'
                    ? 'flex flex-col gap-1'
                    : 'grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6'
                }
              >
                {dedupedResults.map((card: any) => {
                  const isSelected = selectedCards?.has(card.scryfallId);
                  const pickerOpen = versionPickerFor === card.scryfallId;

                  return [
                    <div key={card.scryfallId} className="relative flex flex-col gap-1">
                      <div className="relative">
                        <MTGCard
                          name={card.name}
                          imageUrl={card.imageUrl || undefined}
                          previewImageUrl={card.previewImageUrl || undefined}
                          manaCost={card.manaCost || undefined}
                          type={card.type}
                          colors={card.colors}
                          rarity={card.rarity}
                          viewMode={viewMode}
                          onClick={() => onCardSelect(card)}
                          className={isSelected ? 'ring-2 ring-primary' : ''}
                        />
                        {isSelected && (
                          <div className="pointer-events-none absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                            ✓
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        className="flex w-full items-center justify-center gap-0.5 py-0.5 text-[10px] text-muted-foreground transition-colors hover:text-foreground"
                        onClick={() => toggleVersionPicker(card.scryfallId)}
                        title="Choose a different printing"
                      >
                        {pickerOpen ? (
                          <>
                            <ChevronUp className="h-3 w-3" />
                            Hide versions
                          </>
                        ) : (
                          <>
                            <ChevronDown className="h-3 w-3" />
                            Versions
                          </>
                        )}
                      </button>
                    </div>,

                    pickerOpen && (
                      <VersionPicker
                        key={`${card.scryfallId}-versions`}
                        name={card.name}
                        currentScryfallId={card.scryfallId}
                        onSelect={(v) => {
                          // Update the display override so the grid shows the new printing
                          setVersionOverrides((prev) => new Map(prev).set(card.name, v));
                          if (isSelected) {
                            if (onVersionSwap) {
                              // Parent handles in-place swap by old scryfallId
                              onVersionSwap(card.scryfallId, v);
                            } else {
                              // Fallback: deselect old, select new
                              onCardSelect(card);
                              onCardSelect(v);
                            }
                          }
                        }}
                        onClose={() => setVersionPickerFor(null)}
                      />
                    ),
                  ];
                })}
              </div>
            </div>
          )}

          {/* ── Empty state ──────────────────────────────────────────────────── */}
          {(isStatic || hasSearch) &&
            !(isStatic ? staticLoading : isLoading) &&
            dedupedResults?.length === 0 && (
              <Card>
                <CardContent className="py-12 text-center">
                  <p className="text-muted-foreground">No cards found</p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Try adjusting your search or filters
                  </p>
                </CardContent>
              </Card>
            )}
        </TabsContent>

        {onAddAll && (
          <TabsContent value="packages" className="space-y-4">
            <PackagesTab onAddAll={onAddAll} excludeCards={excludeCards} />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
