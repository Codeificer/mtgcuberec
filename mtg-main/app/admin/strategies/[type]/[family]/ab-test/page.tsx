'use client';

/**
 * Visual A/B test page for replacement strategy comparison.
 *
 * URL: /admin/strategies/replacement/[family]/ab-test
 *
 * Features:
 *   - Pick a cube (optional) + card to replace
 *   - Side-by-side ReplacerSuggestionsPanel columns per strategy version
 *   - Per-card 👍/👎 verdicts, winner / tie declaration, score tally
 *   - Save a test (name + description), load / delete saved tests
 *   - Re-run a saved test on any version; "pre-mark from losers" seeds verdicts
 *     from prior run history so already-bad cards are flagged automatically
 *   - Batch run: execute all saved tests at once, review each with pre-marks
 */

import { useState, useCallback, useEffect, useMemo } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { trpc } from '@/lib/trpc/client';
import { isMtgCategoryAllowed } from '@/lib/cookie-consent';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import {
  ResultCard,
  type Verdict,
  type SortKey,
  type SortDir,
  type ViewMode,
  ALL_SORT_OPTIONS,
  RESULT_SIZE_OPTS,
  sortResults,
} from '@/components/card-replacer';
import { type CardSize } from '@/components/card-display-controls';
import { CubeCardBoard } from '@/components/cube-card-board';
import { GRID_CLASSES } from '@/components/card-display-controls';
import { MTGCard } from '@/components/mtg-card';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  BarChart2,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Clock,
  FlaskConical,
  Layers,
  LayoutList,
  LayoutGrid,
  Search,
  ThumbsUp,
  ThumbsDown,
  Trophy,
  Handshake,
  RotateCcw,
  Save,
  BookOpen,
  Trash2,
  Play,
  PlayCircle,
  Sparkles,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { SMALL_FIXTURE } from '@/__tests__/fixtures/core-replacement-taxonomy.small';
import { LARGE_FIXTURE } from '@/__tests__/fixtures/core-replacement-taxonomy.large';
import type { TaxonomyRow } from '@/__tests__/fixtures/core-replacement-taxonomy.small';

// ── Types ─────────────────────────────────────────────────────────────────────

/** Shape stored in StrategyTest.input for replacement tests */
interface SavedTestInput {
  target:    any;
  cubeId?:   string | null;
  cubeName?: string | null;
  cubeCards: any[];
  candidates: any[];
  limit:     number;
}

// ── Unified A/B Comparison Table ──────────────────────────────────────────────

/**
 * Renders all strategy versions as columns in a single table.
 * One shared toolbar controls sort/view/size for all columns simultaneously.
 * Each row = one rank position; each cell = that version's card at that rank.
 */
function ABComparisonTable({
  cubeId,
  scryfallId,
  versions,
  verdicts,
  onVerdictChange,
  winners,
  onWinnerChange,
  onReset,
}: {
  cubeId:          string;
  scryfallId:      string;
  /** Array of { key, label, version, isDefault, isEnabled } */
  versions:        any[];
  /** verdicts[versionKey][scryfallId] = 'good'|'bad'|null */
  verdicts:        Record<string, Record<string, Verdict>>;
  onVerdictChange: (versionKey: string, scryfallId: string, verdict: Verdict) => void;
  winners:         string | 'tie' | null;
  onWinnerChange:  (w: string | 'tie' | null) => void;
  onReset:         () => void;
}) {
  // ── Shared display state ────────────────────────────────────────────────────
  const [sortKey,  setSortKey]  = useState<SortKey>('score');
  const [sortDir,  setSortDir]  = useState<SortDir>('desc');
  const [cardSize, setCardSize] = useState<CardSize>('xl');
  const [viewMode, setViewMode] = useState<ViewMode>('list');

  // ── Per-version data fetching ───────────────────────────────────────────────
  // We fetch for up to 4 versions; hooks must be unconditional so we always call 4.
  const q0 = trpc.cubes.getReplacements.useQuery(
    { cubeId, scryfallId, strategy: versions[0]?.key ?? '', limit: 12 },
    { enabled: !!versions[0] && !!scryfallId },
  );
  const q1 = trpc.cubes.getReplacements.useQuery(
    { cubeId, scryfallId, strategy: versions[1]?.key ?? '', limit: 12 },
    { enabled: !!versions[1] && !!scryfallId },
  );
  const q2 = trpc.cubes.getReplacements.useQuery(
    { cubeId, scryfallId, strategy: versions[2]?.key ?? '', limit: 12 },
    { enabled: !!versions[2] && !!scryfallId },
  );
  const q3 = trpc.cubes.getReplacements.useQuery(
    { cubeId, scryfallId, strategy: versions[3]?.key ?? '', limit: 12 },
    { enabled: !!versions[3] && !!scryfallId },
  );

  const queries = [q0, q1, q2, q3].slice(0, versions.length);

  const sortedPerVersion = useMemo(
    () => queries.map(q => sortResults(q.data?.replacements ?? [], sortKey, sortDir)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [q0.data, q1.data, q2.data, q3.data, sortKey, sortDir],
  );

  const maxRows  = Math.max(...sortedPerVersion.map(r => r.length), 0);
  const anyBusy  = queries.some(q => q.isLoading || q.isFetching);
  const anyVerd  = Object.values(verdicts).some(v => Object.values(v).some(x => x !== null));

  const score = (key: string) => {
    const v    = verdicts[key] ?? {};
    const good = Object.values(v).filter(x => x === 'good').length;
    const bad  = Object.values(v).filter(x => x === 'bad').length;
    return { good, bad, total: good + bad };
  };

  const sortOptions = ALL_SORT_OPTIONS;

  // ── Column widths based on view mode / size ─────────────────────────────────
  const colMinWidth = viewMode === 'image'
    ? cardSize === 'xl' ? '180px' : cardSize === 'lg' ? '140px' : cardSize === 'sm' ? '80px' : '112px'
    : '220px';

  return (
    <div className="space-y-3">
      {/* ── Shared toolbar ───────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-2 px-1">
        {/* Sort key */}
        <Select
          value={sortKey}
          onValueChange={v => {
            const opt = sortOptions.find(o => o.key === v);
            setSortKey(v as SortKey);
            setSortDir(opt?.defaultDir ?? 'desc');
          }}
        >
          <SelectTrigger className="h-8 w-40 text-xs">
            <SelectValue placeholder="Sort by…" />
          </SelectTrigger>
          <SelectContent>
            {sortOptions.map(o => (
              <SelectItem key={o.key} value={o.key} className="text-xs">{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Sort direction toggle */}
        <button
          type="button"
          onClick={() => setSortDir(d => d === 'asc' ? 'desc' : 'asc')}
          className="h-8 w-8 flex items-center justify-center rounded border border-border bg-background text-muted-foreground hover:text-foreground hover:border-foreground/40 transition-colors"
          title={sortDir === 'asc' ? 'Ascending — click for descending' : 'Descending — click for ascending'}
        >
          {sortDir === 'asc'
            ? <ArrowUp className="h-3.5 w-3.5" />
            : <ArrowDown className="h-3.5 w-3.5" />
          }
        </button>

        {/* View mode */}
        <div className="flex rounded-md border border-border overflow-hidden">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={cn('h-8 w-8 flex items-center justify-center text-xs transition-colors', viewMode === 'list' ? 'bg-primary text-primary-foreground' : 'bg-background text-muted-foreground hover:bg-muted')}
            title="List view"
          >
            <LayoutList className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('image')}
            className={cn('h-8 w-8 flex items-center justify-center text-xs transition-colors', viewMode === 'image' ? 'bg-primary text-primary-foreground' : 'bg-background text-muted-foreground hover:bg-muted')}
            title="Image view"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Size chips — only relevant in list view */}
        {viewMode === 'list' && (
          <div className="flex items-center gap-1">
            {RESULT_SIZE_OPTS.map(s => (
              <button
                key={s.size}
                type="button"
                onClick={() => setCardSize(s.size)}
                className={cn(
                  'h-8 px-2 rounded border text-xs transition-colors',
                  cardSize === s.size ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-background text-muted-foreground hover:border-foreground/40',
                )}
              >
                {s.label}
              </button>
            ))}
          </div>
        )}

        {anyBusy && <span className="text-xs text-muted-foreground animate-pulse">Loading…</span>}
        {!anyBusy && maxRows > 0 && (
          <span className="text-xs text-muted-foreground">{maxRows} results</span>
        )}
      </div>

      {/* ── Comparison grid ───────────────────────────────────────────────── */}
      {maxRows === 0 && anyBusy ? (
        <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${versions.length}, minmax(0, 1fr))` }}>
          {versions.map((v: any) => (
            <div key={v.key} className="space-y-2">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-16 w-full rounded-lg" />
              ))}
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <div
            className="grid gap-2"
            style={{ gridTemplateColumns: `repeat(${versions.length}, minmax(${colMinWidth}, 1fr))` }}
          >
            {/* Column headers */}
            {versions.map((v: any, ci: number) => {
              const isWin = winners === v.key;
              const s = score(v.key);
              return (
                <div
                  key={v.key}
                  className={cn(
                    'rounded-lg border px-3 py-2 flex items-center gap-2 flex-wrap',
                    isWin ? 'border-yellow-400 bg-yellow-400/10' : 'border-border bg-muted/40',
                  )}
                >
                  <span className="font-semibold text-sm">{v.label}</span>
                  <Badge variant="outline" className="font-mono text-xs">{v.version}</Badge>
                  {v.isDefault && (
                    <Badge className="text-xs bg-primary/10 text-primary border-primary/30 gap-1 px-1.5">
                      <CheckCircle2 className="h-3 w-3" />default
                    </Badge>
                  )}
                  {isWin && (
                    <Badge className="text-xs bg-yellow-400/20 text-yellow-700 border-yellow-400/40 gap-1 ml-auto">
                      <Trophy className="h-3 w-3" />Winner
                    </Badge>
                  )}
                  {s.total > 0 && !isWin && (
                    <div className="ml-auto flex items-center gap-1.5">
                      <span className="flex items-center gap-0.5 text-xs text-green-600 font-medium"><ThumbsUp className="h-3 w-3" />{s.good}</span>
                      <span className="flex items-center gap-0.5 text-xs text-red-500 font-medium"><ThumbsDown className="h-3 w-3" />{s.bad}</span>
                    </div>
                  )}
                  {/* Total candidates */}
                  {queries[ci]?.data && !queries[ci]?.isFetching && (
                    <span className="text-[10px] text-muted-foreground w-full">
                      {(queries[ci]!.data as any).totalCandidates?.toLocaleString()} candidates
                    </span>
                  )}
                </div>
              );
            })}

            {/* Rows: one row = one rank across all versions */}
            {viewMode === 'list' && Array.from({ length: maxRows }, (_, rowIdx) => (
              versions.map((v: any, ci: number) => {
                const card = sortedPerVersion[ci]?.[rowIdx];
                if (!card) return (
                  <div key={`${v.key}-${rowIdx}-empty`} className="rounded-lg border border-dashed border-border/40 h-16" />
                );
                const verdict = verdicts[v.key]?.[card.scryfallId] ?? null;
                return (
                  <ResultCard
                    key={`${v.key}-${rowIdx}`}
                    card={card}
                    rank={rowIdx + 1}
                    cardSize={cardSize}
                    viewMode="list"
                    verdict={verdict}
                    onVerdict={verdict => onVerdictChange(v.key, card.scryfallId, verdict)}
                    selected={false}
                    onSelect={() => {}}
                  />
                );
              })
            ))}

            {/* Image view: per-version image column (1 card per row for easy comparison) */}
            {viewMode === 'image' && versions.map((v: any, ci: number) => (
              <div key={v.key} className="flex flex-col gap-1.5">
                {sortedPerVersion[ci]?.map((card: any, rowIdx: number) => {
                  const verdict = verdicts[v.key]?.[card.scryfallId] ?? null;
                  return (
                    <ResultCard
                      key={card.scryfallId}
                      card={card}
                      rank={rowIdx + 1}
                      cardSize={cardSize}
                      viewMode="image"
                      verdict={verdict}
                      onVerdict={verdict => onVerdictChange(v.key, card.scryfallId, verdict)}
                      selected={false}
                      onSelect={() => {}}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Winner / tie bar ─────────────────────────────────────────────── */}
      <div className={cn(
        'rounded-xl border bg-card px-5 py-4 flex flex-wrap items-center gap-3 transition-all',
        winners ? 'border-yellow-400/60 bg-yellow-400/5' : '',
      )}>
        <div className="flex flex-col gap-0.5 mr-auto">
          <span className="text-sm font-semibold">Declare outcome</span>
          <span className="text-xs text-muted-foreground">
            {anyVerd ? 'Pick the winner or mark a tie.' : 'Mark cards 👍 / 👎, then declare the winner.'}
          </span>
        </div>

        {versions.map((v: any) => {
          const s   = score(v.key);
          const isW = winners === v.key;
          return (
            <button key={v.key} type="button"
              onClick={() => onWinnerChange(winners === v.key ? null : v.key)}
              className={cn(
                'flex items-center gap-2 px-3 py-2 rounded-lg border text-sm font-medium transition-colors',
                isW ? 'border-yellow-400 bg-yellow-400/15 text-yellow-700' : 'border-border bg-background text-muted-foreground hover:border-yellow-400/60 hover:text-yellow-700',
              )}
            >
              <Trophy className="h-4 w-4" />
              {v.label}
              {s.total > 0 && <span className="flex items-center gap-1 text-xs opacity-70"><span className="text-green-600">{s.good}↑</span><span className="text-red-500">{s.bad}↓</span></span>}
            </button>
          );
        })}

        <button type="button"
          onClick={() => onWinnerChange(winners === 'tie' ? null : 'tie')}
          className={cn(
            'flex items-center gap-2 px-3 py-2 rounded-lg border text-sm font-medium transition-colors',
            winners === 'tie' ? 'border-blue-400 bg-blue-400/15 text-blue-700' : 'border-border bg-background text-muted-foreground hover:border-blue-400/60 hover:text-blue-700',
          )}
        >
          <Handshake className="h-4 w-4" />Tie
        </button>

        {(anyVerd || winners) && (
          <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={onReset}>
            <RotateCcw className="h-3.5 w-3.5 mr-1.5" />Reset
          </Button>
        )}

        {winners && winners !== 'tie' && (
          <div className="w-full text-xs text-muted-foreground border-t pt-2 mt-1">
            {(() => {
              const wv = versions.find((v: any) => v.key === winners);
              const ws = score(winners);
              const others = versions.filter((v: any) => v.key !== winners).map((v: any) => ({ ...v, s: score(v.key) }));
              return (
                <span>
                  <span className="text-yellow-700 font-medium"><Trophy className="h-3 w-3 inline mr-0.5" />{wv?.label} v{wv?.version}</span>
                  {' '}wins with {ws.good} good / {ws.bad} bad
                  {others.length > 0 && <> vs {others.map((o: any) => `${o.label} (${o.s.good}↑ ${o.s.bad}↓)`).join(', ')}</>}
                </span>
              );
            })()}
          </div>
        )}
        {winners === 'tie' && (
          <div className="w-full text-xs text-muted-foreground border-t pt-2 mt-1">
            <Handshake className="h-3 w-3 inline mr-0.5 text-blue-500" />
            <span className="text-blue-600 font-medium">Tie</span> — all versions performed equally.
          </div>
        )}
      </div>
    </div>
  );
}



// ── Mana cost pips ────────────────────────────────────────────────────────────

const PIP_BG: Record<string, string> = {
  W: 'bg-amber-100 border-amber-300 text-amber-800',
  U: 'bg-blue-200 border-blue-400 text-blue-900',
  B: 'bg-gray-800 border-gray-600 text-white',
  R: 'bg-red-500 border-red-700 text-white',
  G: 'bg-green-600 border-green-800 text-white',
  C: 'bg-gray-200 border-gray-400 text-gray-700',
};

const RARITY_COLOR: Record<string, string> = {
  common:   'text-gray-400',
  uncommon: 'text-slate-400',
  rare:     'text-yellow-500',
  mythic:   'text-orange-500',
};

function ManaCost({ cost }: { cost?: string | null }) {
  if (!cost) return null;
  const tokens = cost.match(/\{[^}]+\}/g) ?? [];
  return (
    <span className="inline-flex items-center gap-0.5">
      {tokens.map((tok, i) => {
        const sym = tok.slice(1, -1);
        const bg  = PIP_BG[sym] ?? 'bg-gray-200 border-gray-400 text-gray-700';
        return (
          <span key={i} className={cn('inline-flex items-center justify-center w-4 h-4 rounded-full border text-[9px] font-bold leading-none', bg)}>
            {sym}
          </span>
        );
      })}
    </span>
  );
}

// ── Target card summary bar ───────────────────────────────────────────────────

function TargetCardBar({
  card,
  cube,
  onClear,
  onSelectCube,
}: {
  card:         any;
  cube:         { id: string; name: string } | null;
  onClear:      () => void;
  /** Called when cube context changes — null = detach */
  onSelectCube: (cube: { id: string; name: string } | null) => void;
}) {
  const [showCubePicker, setShowCubePicker] = useState(false);
  const rawPrice = card?.prices?.usd ?? null;
  const price    = rawPrice ? parseFloat(rawPrice) : null;

  return (
    <div className="space-y-3">
      <div className="flex gap-4 p-4 rounded-lg bg-muted/60 border border-border">
        <div className="w-56 h-[314px] shrink-0 rounded overflow-hidden border border-border bg-background shadow-sm">
          {card.imageUrl
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={card.imageUrl} alt={card.name} className="w-full h-full object-cover object-top" />
            : <div className="w-full h-full bg-muted" />
          }
        </div>
        <div className="min-w-0 flex flex-col justify-center gap-1.5 flex-1">
          <div className="flex items-start justify-between gap-3">
            <p className="text-base font-bold leading-tight">{card.name}</p>
            <div className="flex items-center gap-2 shrink-0">
              {price !== null && !isNaN(price) && (
                <span className="text-sm font-semibold tabular-nums">${price.toFixed(2)}</span>
              )}
              <button type="button" onClick={onClear} className="text-muted-foreground hover:text-foreground transition-colors" title="Change card">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
          {card.type && <p className="text-xs text-muted-foreground">{card.type}</p>}
          <div className="flex items-center gap-2 flex-wrap">
            <ManaCost cost={card.manaCost} />
            {card.cmc != null && <span className="text-xs text-muted-foreground">CMC {card.cmc}</span>}
            {card.rarity && (
              <span className={cn('text-xs capitalize font-medium', RARITY_COLOR[card.rarity] ?? 'text-muted-foreground')}>
                {card.rarity}
              </span>
            )}
            {card.set && <span className="text-xs text-muted-foreground uppercase font-mono">{card.set}</span>}
          </div>
          {card.oracleText && (
            <p className="text-xs text-muted-foreground leading-relaxed whitespace-pre-line line-clamp-3">
              {card.oracleText}
            </p>
          )}

          {/* Cube context row */}
          <div className="flex items-center gap-2 pt-1 mt-1 border-t border-border/50 flex-wrap">
            {cube && !showCubePicker ? (
              <>
                <Badge variant="outline" className="text-xs gap-1 font-normal">
                  <Layers className="h-3 w-3 text-muted-foreground" />
                  {cube.name}
                </Badge>
                <span className="text-[10px] text-muted-foreground">cube context active</span>
                <button
                  type="button"
                  onClick={() => setShowCubePicker(true)}
                  className="text-[11px] text-primary hover:underline ml-auto"
                >
                  Change
                </button>
                <button
                  type="button"
                  onClick={() => onSelectCube(null)}
                  className="text-[11px] text-muted-foreground hover:text-destructive transition-colors flex items-center gap-0.5"
                  title="Remove cube — test card only"
                >
                  <X className="h-3 w-3" />Detach
                </button>
              </>
            ) : !showCubePicker ? (
              <>
                <span className="text-[11px] text-muted-foreground">No cube — card only</span>
                <button
                  type="button"
                  onClick={() => setShowCubePicker(true)}
                  className="text-[11px] text-primary hover:underline ml-auto"
                >
                  + Attach a cube
                </button>
              </>
            ) : null}
          </div>
        </div>
      </div>

      {/* Inline cube picker — shown when changing/attaching a cube */}
      {showCubePicker && (
        <div className="rounded-lg border bg-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              {cube ? 'Change cube' : 'Attach a cube'}
            </p>
            <button
              type="button"
              onClick={() => setShowCubePicker(false)}
              className="text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <CubePicker
            selected={null}
            onSelect={c => {
              if (c) { onSelectCube(c); setShowCubePicker(false); }
            }}
          />
        </div>
      )}
    </div>
  );
}

// ── Recent cubes helpers ──────────────────────────────────────────────────────

const RECENT_CUBES_KEY = 'ab-test:recent-cubes';
const RECENT_CUBES_MAX = 5;

interface RecentCube { id: string; name: string; coverImage?: string | null; ownerName?: string | null; }

function loadRecentCubes(): RecentCube[] {
  if (!isMtgCategoryAllowed('functional')) return [];
  try {
    return JSON.parse(localStorage.getItem(RECENT_CUBES_KEY) ?? '[]');
  } catch { return []; }
}

function saveRecentCube(cube: RecentCube) {
  if (!isMtgCategoryAllowed('functional')) return;
  try {
    const prev = loadRecentCubes().filter(c => c.id !== cube.id);
    localStorage.setItem(RECENT_CUBES_KEY, JSON.stringify([cube, ...prev].slice(0, RECENT_CUBES_MAX)));
  } catch { /* ignore */ }
}

// ── Cube picker ───────────────────────────────────────────────────────────────

function CubePicker({
  selected,
  onSelect,
}: {
  selected: { id: string; name: string } | null;
  onSelect: (cube: { id: string; name: string } | null) => void;
}) {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [recentCubes, setRecentCubes] = useState<RecentCube[]>([]);

  // Load recents from localStorage on mount (client-only)
  useEffect(() => { setRecentCubes(loadRecentCubes()); }, []);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), 250);
    return () => clearTimeout(t);
  }, [query]);

  const { data: results = [], isFetching } = trpc.admin.searchCubesAdmin.useQuery(
    { query: debouncedQuery },
    { enabled: debouncedQuery.length > 1 },
  );

  const handlePick = (cube: RecentCube) => {
    saveRecentCube(cube);
    setRecentCubes(loadRecentCubes());
    onSelect({ id: cube.id, name: cube.name });
    setQuery('');
  };

  // Shared cube card thumbnail
  const CubeCard = ({ cube, onClick }: { cube: RecentCube; onClick: () => void }) => (
    <button
      type="button"
      onClick={onClick}
      className="group relative rounded-lg overflow-hidden border border-border hover:border-primary transition-colors text-left"
    >
      <div className="aspect-[5/7] bg-muted relative">
        {cube.coverImage
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={cube.coverImage} alt={cube.name} className="w-full h-full object-cover" />
          : <div className="w-full h-full flex items-center justify-center bg-muted"><span className="text-[10px] text-muted-foreground text-center px-1 leading-tight">{cube.name.slice(0, 20)}</span></div>
        }
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors" />
      </div>
      <div className="p-1.5">
        <p className="text-xs font-medium leading-tight line-clamp-2">{cube.name}</p>
        {cube.ownerName && <p className="text-[10px] text-muted-foreground truncate">{cube.ownerName}</p>}
      </div>
    </button>
  );

  if (selected) {
    return (
      <div className="flex items-center gap-2 py-1">
        <span className="text-sm font-medium">{selected.name}</span>
        <Badge variant="outline" className="text-xs font-mono">{selected.id.slice(0, 8)}…</Badge>
        <button type="button" onClick={() => onSelect(null)} className="text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 ml-auto">
          <X className="h-3 w-3" /> Remove
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Recent cubes */}
      {recentCubes.length > 0 && debouncedQuery.length <= 1 && (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Recent</p>
          <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8 gap-2">
            {recentCubes.map(cube => (
              <CubeCard key={cube.id} cube={cube} onClick={() => handlePick(cube)} />
            ))}
          </div>
        </div>
      )}

      {/* Search */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
          <Input className="pl-9 text-sm" placeholder="Type to search cubes (optional)…" value={query} onChange={e => setQuery(e.target.value)} />
        </div>
        {isFetching && (
          <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-7 gap-2">
            {[...Array(7)].map((_, i) => <Skeleton key={i} className="aspect-[5/7] rounded-lg" />)}
          </div>
        )}
        {!isFetching && debouncedQuery.length > 1 && (results as any[]).length === 0 && (
          <p className="text-xs text-muted-foreground">No cubes found.</p>
        )}
        {!isFetching && (results as any[]).length > 0 && (
          <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8 gap-2">
            {(results as any[]).map((cube: any) => (
              <CubeCard
                key={cube.id}
                cube={{ id: cube.id, name: cube.name, coverImage: cube.coverImage, ownerName: cube.owner?.name }}
                onClick={() => handlePick({ id: cube.id, name: cube.name, coverImage: cube.coverImage, ownerName: cube.owner?.name })}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Card + cube picker (unified) ──────────────────────────────────────────────

/**
 * Single step that lets the user pick a card either:
 *   "From a cube"   — cube picker first, then that cube's card board
 *   "Search all"    — global card name search (no cube context)
 *
 * Calls onPick(card, cube | null) so the parent knows both pieces together.
 */
function CardAndCubePicker({
  initialCube,
  selectedCard,
  onPick,
}: {
  initialCube:  { id: string; name: string } | null;
  selectedCard: any | null;
  onPick:       (card: any, cube: { id: string; name: string } | null) => void;
}) {
  // 'cube' mode shows the cube picker then the cube's card board
  // 'search' mode shows a global search with no cube context
  const [mode, setMode] = useState<'cube' | 'search'>(initialCube ? 'cube' : 'search');
  const [cube, setCube] = useState<{ id: string; name: string } | null>(initialCube);

  // Global card search state
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  useEffect(() => {
    if (mode !== 'search') return;
    const t = setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query, mode]);

  const globalSearch = trpc.cards.search.useQuery(
    { query: debouncedQuery, pageSize: 24, page: 1 },
    { enabled: mode === 'search' && debouncedQuery.length > 1, keepPreviousData: true },
  );

  // Cube cards
  const cubeCardsQ = trpc.cubes.getCards.useQuery(
    { id: cube?.id ?? '' },
    { enabled: mode === 'cube' && !!cube },
  );
  const cubeCardList: any[] = (cubeCardsQ.data as any[]) ?? [];
  const categories = useMemo(() => {
    if (!cubeCardList.length) return [];
    const seen = new Map<string, any>();
    for (const card of cubeCardList)
      for (const cat of (card.categories ?? []))
        if (!seen.has(cat.id)) seen.set(cat.id, cat);
    return [...seen.values()];
  }, [cubeCardList]);

  const switchMode = (m: 'cube' | 'search') => {
    setMode(m);
    if (m === 'search') setCube(null);
  };

  const globalCards: any[] = globalSearch.data?.items ?? [];

  return (
    <div className="space-y-4">
      {/* ── Mode toggle ───────────────────────────────────────────────── */}
      <div className="flex items-center gap-1 rounded-lg border border-border p-1 w-fit bg-muted/30">
        <button
          type="button"
          onClick={() => switchMode('cube')}
          className={cn(
            'flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors',
            mode === 'cube'
              ? 'bg-background shadow-sm text-foreground border border-border'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <Layers className="h-3.5 w-3.5" />
          From a cube
        </button>
        <button
          type="button"
          onClick={() => switchMode('search')}
          className={cn(
            'flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors',
            mode === 'search'
              ? 'bg-background shadow-sm text-foreground border border-border'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <Search className="h-3.5 w-3.5" />
          Search all cards
        </button>
      </div>

      {/* ── Cube mode ─────────────────────────────────────────────────── */}
      {mode === 'cube' && (
        <div className="space-y-4">
          {/* Cube picker */}
          {!cube ? (
            <div className="space-y-1.5">
              <p className="text-xs text-muted-foreground">Select a cube to browse its cards. The cube's card pool will be used as context for scoring.</p>
              <CubePicker selected={null} onSelect={c => setCube(c)} />
            </div>
          ) : (
            <div className="flex items-center gap-2 py-1 px-3 rounded-lg bg-muted/40 border border-border">
              <Layers className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              <span className="text-sm font-medium">{cube.name}</span>
              <Badge variant="outline" className="text-xs font-mono">{cube.id.slice(0, 8)}…</Badge>
              <button
                type="button"
                onClick={() => setCube(null)}
                className="text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 ml-auto"
              >
                <X className="h-3 w-3" /> Change
              </button>
            </div>
          )}

          {/* Card board — only visible once a cube is chosen */}
          {cube && (
            <div className="overflow-y-auto max-h-[65vh]">
              <CubeCardBoard
                cards={cubeCardList}
                isLoading={cubeCardsQ.isLoading}
                label="Pick a card to replace"
                categories={categories}
                onCardClick={card => onPick(card, cube)}
                selectedCard={selectedCard}
                emptyMessage="No cards in this cube yet."
              />
            </div>
          )}
        </div>
      )}

      {/* ── Search mode ───────────────────────────────────────────────── */}
      {mode === 'search' && (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Search any card by name. The test will be card-only with no cube context — strategies will score from the full card database.
          </p>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
            <Input className="pl-9 text-sm" placeholder="Type a card name…" value={query} onChange={e => setQuery(e.target.value)} />
          </div>
          {globalSearch.isFetching && (
            <div className={`grid ${GRID_CLASSES.md}`}>
              {[...Array(12)].map((_, i) => <Skeleton key={i} className="aspect-[5/7]" />)}
            </div>
          )}
          {!globalSearch.isFetching && debouncedQuery.length > 1 && globalCards.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-4">No cards found for "{debouncedQuery}".</p>
          )}
          {!globalSearch.isFetching && debouncedQuery.length <= 1 && (
            <p className="text-xs text-muted-foreground text-center py-4">Type a card name above to search.</p>
          )}
          {!globalSearch.isFetching && globalCards.length > 0 && (
            <div className={`grid ${GRID_CLASSES.md}`}>
              {globalCards.map((card: any) => (
                <div key={card.scryfallId} className="relative group cursor-pointer rounded-[inherit]" title={card.name} onClick={() => onPick(card, null)}>
                  <div className={selectedCard?.scryfallId === card.scryfallId ? 'ring-2 ring-primary ring-offset-2 rounded-[inherit]' : ''}>
                    <MTGCard name={card.name} imageUrl={card.imageUrl ?? undefined} previewImageUrl={card.previewImageUrl ?? undefined}
                      manaCost={card.manaCost ?? undefined} type={card.type ?? undefined} colors={card.colors ?? []}
                      rarity={card.rarity ?? undefined} oracleText={card.oracleText ?? undefined} viewMode="image" showHoverPreview />
                  </div>
                  {selectedCard?.scryfallId !== card.scryfallId && (
                    <div className="absolute inset-0 rounded-[inherit] ring-2 ring-primary/60 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Save test dialog (inline) ─────────────────────────────────────────────────

function SaveTestDialog({
  strategyType,
  family,
  strategyKeys,
  targetCard,
  cube,
  onSaved,
  onClose,
}: {
  strategyType:  string;
  family:        string;
  /** The strategy version keys currently being compared — stored with the test */
  strategyKeys:  string[];
  targetCard:    any;
  cube:          { id: string; name: string } | null;
  onSaved:       (test: any) => void;
  onClose:       () => void;
}) {
  const [name, setName] = useState(targetCard?.name ?? '');
  const [desc, setDesc] = useState('');
  const { toast }       = useToast();

  const save = trpc.admin.saveStrategyTest.useMutation({
    onSuccess: (t) => {
      toast({ title: 'Test saved', description: t.name });
      onSaved(t);
    },
    onError: (e) => toast({ title: 'Save failed', description: e.message, variant: 'destructive' }),
  });

  return (
    <div className="rounded-xl border bg-card p-5 space-y-3 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="font-semibold text-sm">Save test case</p>
        <button type="button" onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
      </div>
      <div className="space-y-2">
        <Input
          className="text-sm"
          placeholder="Test name…"
          value={name}
          onChange={e => setName(e.target.value)}
          maxLength={200}
        />
        <Textarea
          className="text-xs min-h-[60px] resize-none"
          placeholder="Optional notes about what this test is checking…"
          value={desc}
          onChange={e => setDesc(e.target.value)}
          maxLength={2000}
        />
        {/* Show which strategy versions this test is scoped to */}
        {strategyKeys.length > 0 && (
          <p className="text-[11px] text-muted-foreground">
            Scoped to: <span className="font-mono">{strategyKeys.join(', ')}</span>
          </p>
        )}
      </div>
      <div className="flex gap-2">
        <Button
          size="sm"
          disabled={!name.trim() || save.isLoading}
          onClick={() => save.mutate({
            name:         name.trim(),
            description:  desc.trim() || undefined,
            strategyType,
            family,
            input: {
              target:       targetCard,
              cubeId:       cube?.id ?? null,
              cubeName:     cube?.name ?? null,
              strategyKeys, // which versions were being compared
              cubeCards:    [],
              candidates:   [],
              limit:        12,
            },
          })}
        >
          <Save className="h-3.5 w-3.5 mr-1.5" />
          {save.isLoading ? 'Saving…' : 'Save'}
        </Button>
        <Button size="sm" variant="ghost" onClick={onClose}>Cancel</Button>
      </div>
    </div>
  );
}

// ── Saved tests panel ─────────────────────────────────────────────────────────

/** Small run-history badge row for a single run entry */
function RunHistoryRow({ run }: { run: any }) {
  const d = run.ranAt ? new Date(run.ranAt) : null;
  return (
    <div className="flex items-center gap-2 py-1 px-2 rounded text-[10px] bg-muted/40 border border-border/60">
      <Clock className="h-2.5 w-2.5 text-muted-foreground shrink-0" />
      <span className="text-muted-foreground">{d ? d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}</span>
      <span className="font-mono text-muted-foreground">{run.strategyKey}</span>
      {run.score && (
        <>
          <span className="text-green-600 font-medium flex items-center gap-0.5"><ThumbsUp className="h-2.5 w-2.5" />{run.score.good}</span>
          <span className="text-red-500 font-medium flex items-center gap-0.5"><ThumbsDown className="h-2.5 w-2.5" />{run.score.bad}</span>
        </>
      )}
      {run.winnerKey === 'tie' && <span className="text-blue-500 font-medium flex items-center gap-0.5"><Handshake className="h-2.5 w-2.5" />Tie</span>}
      {run.winnerKey && run.winnerKey !== 'tie' && (
        <span className="text-yellow-600 font-medium flex items-center gap-0.5"><Trophy className="h-2.5 w-2.5" />{run.winnerKey}</span>
      )}
    </div>
  );
}

function SavedTestsPanel({
  strategyType,
  family,
  onLoadTest,
}: {
  strategyType: string;
  family:       string;
  versions:     any[];
  onLoadTest:   (test: any) => void;
}) {
  const [open, setOpen]           = useState(false);
  const [expandedRuns, setExpRuns] = useState<Set<string>>(new Set());
  const { toast }                 = useToast();

  const { data: tests = [], isLoading, refetch } = trpc.admin.listStrategyTests.useQuery(
    { strategyType, family },
    { enabled: open },
  );

  const del = trpc.admin.deleteStrategyTest.useMutation({
    onSuccess: () => { refetch(); toast({ title: 'Test deleted' }); },
    onError:   (e) => toast({ title: 'Delete failed', description: e.message, variant: 'destructive' }),
  });

  const toggleRuns = (id: string) =>
    setExpRuns(prev => { const s = new Set(prev); s.has(id) ? s.delete(id) : s.add(id); return s; });

  return (
    <div className="rounded-xl border bg-card overflow-hidden">
      <button
        type="button"
        className="w-full px-5 py-3.5 flex items-center gap-2 hover:bg-muted/30 transition-colors"
        onClick={() => setOpen(o => !o)}
      >
        <BookOpen className="h-4 w-4 text-muted-foreground" />
        <span className="font-semibold text-sm">Saved Tests</span>
        {(tests as any[]).length > 0 && (
          <Badge variant="secondary" className="text-xs">{(tests as any[]).length}</Badge>
        )}
        <span className="ml-auto text-muted-foreground">
          {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </span>
      </button>

      {open && (
        <div className="border-t">
          {isLoading && (
            <div className="p-4 space-y-2">
              {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-12 w-full rounded" />)}
            </div>
          )}
          {!isLoading && (tests as any[]).length === 0 && (
            <p className="px-5 py-4 text-xs text-muted-foreground">No saved tests yet. Run a comparison and save it.</p>
          )}
          {!isLoading && (tests as any[]).length > 0 && (
            <div className="divide-y">
              {(tests as any[]).map((t: any) => {
                const runs   = (t.runs as any[]) ?? [];
                const lastRun = runs.at(-1);
                const target  = (t.input as SavedTestInput)?.target;
                const runsOpen = expandedRuns.has(t.id);
                return (
                  <div key={t.id} className="divide-y">
                    <div className="px-5 py-3 flex items-start gap-3 hover:bg-muted/20 transition-colors">
                      {/* Card art thumbnail */}
                      <div className="w-8 h-11 shrink-0 rounded overflow-hidden border border-border bg-muted mt-0.5">
                        {target?.imageUrl
                          // eslint-disable-next-line @next/next/no-img-element
                          ? <img src={target.imageUrl} alt={target.name} className="w-full h-full object-cover object-top" />
                          : <div className="w-full h-full bg-muted" />
                        }
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium leading-tight truncate">{t.name}</p>
                        <p className="text-xs text-muted-foreground truncate">{target?.name ?? '—'}</p>
                        {/* Last run summary */}
                        {lastRun && (
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="text-[10px] text-muted-foreground">Last: {new Date(lastRun.ranAt).toLocaleDateString()}</span>
                            {lastRun.score && (
                              <>
                                <span className="text-[10px] text-green-600 font-medium flex items-center gap-0.5"><ThumbsUp className="h-2.5 w-2.5" />{lastRun.score.good}</span>
                                <span className="text-[10px] text-red-500 font-medium flex items-center gap-0.5"><ThumbsDown className="h-2.5 w-2.5" />{lastRun.score.bad}</span>
                              </>
                            )}
                            {lastRun.winnerKey === 'tie' && <span className="text-[10px] text-blue-500 font-medium flex items-center gap-0.5"><Handshake className="h-2.5 w-2.5" />Tie</span>}
                            {lastRun.winnerKey && lastRun.winnerKey !== 'tie' && (
                              <span className="text-[10px] text-yellow-600 flex items-center gap-0.5 font-medium"><Trophy className="h-2.5 w-2.5" />{lastRun.winnerKey}</span>
                            )}
                            {/* Run count + expand toggle */}
                            {runs.length > 0 && (
                              <button
                                type="button"
                                onClick={() => toggleRuns(t.id)}
                                className="text-[10px] text-primary hover:underline flex items-center gap-0.5 ml-1"
                              >
                                <Clock className="h-2.5 w-2.5" />
                                {runs.length} run{runs.length !== 1 ? 's' : ''}
                                {runsOpen ? <ChevronDown className="h-2.5 w-2.5" /> : <ChevronRight className="h-2.5 w-2.5" />}
                              </button>
                            )}
                          </div>
                        )}
                        {!lastRun && <p className="text-[10px] text-muted-foreground mt-0.5">No runs yet</p>}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => onLoadTest(t)}>
                          <Play className="h-3 w-3" />Load
                        </Button>
                        <Button
                          size="sm" variant="ghost" className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                          disabled={del.isLoading} onClick={() => del.mutate({ id: t.id })}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                    {/* Run history — collapsible */}
                    {runsOpen && runs.length > 0 && (
                      <div className="px-5 py-2 bg-muted/20 space-y-1">
                        <p className="text-[10px] text-muted-foreground uppercase tracking-wide font-medium mb-1">Run history ({runs.length})</p>
                        {[...runs].reverse().map((run: any, i: number) => (
                          <RunHistoryRow key={run.runId ?? i} run={run} />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Taxonomy Validation Panel ─────────────────────────────────────────────────

const CLASSIFICATION_COLORS: Record<TaxonomyRow['classification'], string> = {
  high_confidence_with_caveat: 'bg-blue-100 text-blue-700 border-blue-200',
  strict_candidate:            'bg-green-100 text-green-700 border-green-200',
  near_strict_candidate:       'bg-yellow-100 text-yellow-700 border-yellow-200',
};

const CLASSIFICATION_SHORT: Record<TaxonomyRow['classification'], string> = {
  high_confidence_with_caveat: 'high+caveat',
  strict_candidate:            'strict',
  near_strict_candidate:       'near-strict',
};

type RowVerdict = 'pass' | 'fail' | null;

function TaxonomyValidationPanel() {
  const [open,        setOpen]        = useState(false);
  const [dataset,     setDataset]     = useState<'small' | 'large'>('small');
  const [verdicts,    setVerdicts]    = useState<Record<number, RowVerdict>>({});
  const [filterClass, setFilterClass] = useState<TaxonomyRow['classification'] | 'all'>('all');

  const rows = dataset === 'small' ? SMALL_FIXTURE : LARGE_FIXTURE;

  const visible = filterClass === 'all'
    ? rows
    : rows.filter(r => r.classification === filterClass);

  const totalVerdicted = Object.values(verdicts).filter(v => v !== null).length;
  const passed  = Object.values(verdicts).filter(v => v === 'pass').length;
  const failed  = Object.values(verdicts).filter(v => v === 'fail').length;
  const pct     = totalVerdicted > 0 ? Math.round((passed / totalVerdicted) * 100) : null;

  const toggleVerdict = (rank: number) =>
    setVerdicts(prev => {
      const cur = prev[rank];
      const next: RowVerdict = cur === null || cur === undefined ? 'pass' : cur === 'pass' ? 'fail' : null;
      return { ...prev, [rank]: next };
    });

  const resetVerdicts = () => setVerdicts({});

  return (
    <div className="rounded-xl border bg-card overflow-hidden">
      <button
        type="button"
        className="w-full px-5 py-3.5 flex items-center gap-2 hover:bg-muted/30 transition-colors"
        onClick={() => setOpen(o => !o)}
      >
        <BookOpen className="h-4 w-4 text-muted-foreground" />
        <span className="font-semibold text-sm">Taxonomy Validation</span>
        <span className="text-xs text-muted-foreground">
          Check replacement pairs from the curated fixture dataset
        </span>
        {totalVerdicted > 0 && (
          <span className="ml-2 flex items-center gap-1 text-xs">
            <span className="text-green-600 font-medium">{passed}✓</span>
            {failed > 0 && <span className="text-red-500 font-medium">{failed}✗</span>}
            {pct !== null && <span className="text-muted-foreground">({pct}%)</span>}
          </span>
        )}
        <span className="ml-auto text-muted-foreground">
          {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </span>
      </button>

      {open && (
        <div className="border-t p-5 space-y-4">
          {/* ── Controls row ── */}
          <div className="flex flex-wrap items-center gap-4">
            {/* Dataset picker */}
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Dataset</p>
              <div className="flex gap-2">
                {(['small', 'large'] as const).map(d => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => { setDataset(d); resetVerdicts(); }}
                    className={cn(
                      'px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors',
                      dataset === d
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border bg-background text-muted-foreground hover:border-foreground/40',
                    )}
                  >
                    {d === 'small' ? `Small (${SMALL_FIXTURE.length})` : `Large (${LARGE_FIXTURE.length})`}
                  </button>
                ))}
              </div>
            </div>

            {/* Classification filter */}
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Filter</p>
              <div className="flex gap-1.5 flex-wrap">
                {(['all', 'high_confidence_with_caveat', 'strict_candidate', 'near_strict_candidate'] as const).map(f => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFilterClass(f)}
                    className={cn(
                      'px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors',
                      filterClass === f
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border bg-background text-muted-foreground hover:border-foreground/40',
                    )}
                  >
                    {f === 'all' ? `All (${rows.length})` : CLASSIFICATION_SHORT[f]}
                  </button>
                ))}
              </div>
            </div>

            {/* Summary + reset */}
            <div className="ml-auto flex items-center gap-3">
              {totalVerdicted > 0 && (
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-green-600 font-medium">{passed} pass</span>
                  <span className="text-red-500 font-medium">{failed} fail</span>
                  <span className="text-muted-foreground">{totalVerdicted}/{rows.length} reviewed</span>
                  {pct !== null && (
                    <span className="font-semibold text-foreground">{pct}%</span>
                  )}
                </div>
              )}
              {totalVerdicted > 0 && (
                <Button size="sm" variant="ghost" className="h-7 text-xs gap-1 text-muted-foreground" onClick={resetVerdicts}>
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </Button>
              )}
            </div>
          </div>

          {/* ── Progress bar ── */}
          {rows.length > 0 && totalVerdicted > 0 && (
            <div className="h-1.5 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full bg-green-500 transition-all"
                style={{ width: `${(passed / rows.length) * 100}%` }}
              />
            </div>
          )}

          {/* ── Table ── */}
          <div className="rounded-lg border overflow-hidden">
            <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="sticky top-0 z-10 bg-muted/80 backdrop-blur-sm border-b">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium text-muted-foreground w-8">#</th>
                    <th className="px-3 py-2 text-left font-medium text-muted-foreground">Old card</th>
                    <th className="px-3 py-2 text-left font-medium text-muted-foreground">New card</th>
                    <th className="px-3 py-2 text-left font-medium text-muted-foreground">Class</th>
                    <th className="px-3 py-2 text-left font-medium text-muted-foreground w-12">Score</th>
                    <th className="px-3 py-2 text-left font-medium text-muted-foreground">Caveats</th>
                    <th className="px-3 py-2 text-center font-medium text-muted-foreground w-16">Verdict</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {visible.map(row => {
                    const v = verdicts[row.rank] ?? null;
                    return (
                      <tr
                        key={row.rank}
                        className={cn(
                          'hover:bg-muted/20 transition-colors',
                          v === 'pass' ? 'bg-green-50/40 dark:bg-green-950/20' : '',
                          v === 'fail' ? 'bg-red-50/40 dark:bg-red-950/20' : '',
                        )}
                      >
                        <td className="px-3 py-2 text-muted-foreground tabular-nums">{row.rank}</td>
                        <td className="px-3 py-2 font-medium max-w-[160px] truncate" title={row.old_card}>
                          {row.old_card}
                        </td>
                        <td className="px-3 py-2 max-w-[160px] truncate" title={row.new_card}>
                          {row.new_card}
                        </td>
                        <td className="px-3 py-2">
                          <span className={cn(
                            'inline-block px-1.5 py-0.5 rounded border text-[10px] font-medium whitespace-nowrap',
                            CLASSIFICATION_COLORS[row.classification],
                          )}>
                            {CLASSIFICATION_SHORT[row.classification]}
                          </span>
                        </td>
                        <td className="px-3 py-2 tabular-nums text-muted-foreground">
                          {row.confidence_score}
                        </td>
                        <td className="px-3 py-2 text-muted-foreground max-w-[240px]">
                          <span className="line-clamp-2 leading-tight" title={row.caveats}>
                            {row.caveats || '—'}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-center">
                          <button
                            type="button"
                            onClick={() => toggleVerdict(row.rank)}
                            title={v === null ? 'Click to mark pass' : v === 'pass' ? 'Click to mark fail' : 'Click to clear'}
                            className={cn(
                              'inline-flex items-center justify-center w-7 h-7 rounded-full border transition-colors font-bold text-sm',
                              v === 'pass' ? 'bg-green-500 border-green-600 text-white' : '',
                              v === 'fail' ? 'bg-red-500 border-red-600 text-white' : '',
                              v === null  ? 'border-border bg-background text-muted-foreground hover:border-foreground/40' : '',
                            )}
                          >
                            {v === 'pass' ? '✓' : v === 'fail' ? '✗' : '·'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <p className="text-[11px] text-muted-foreground">
            Click a verdict button to cycle: unset → pass (✓) → fail (✗) → unset.
            Switching datasets resets all verdicts.
          </p>
        </div>
      )}
    </div>
  );
}

// ── Batch run panel ───────────────────────────────────────────────────────────

function BatchRunPanel({
  strategyType,
  family,
  versions,
}: {
  strategyType: string;
  family:       string;
  versions:     any[];
}) {
  const [open, setOpen]                   = useState(false);
  const [selectedKeys, setSelectedKeys]   = useState<string[]>([]);
  const [selectedTestIds, setSelectedTestIds] = useState<Set<string>>(new Set()); // which tests to run
  const [results, setResults]             = useState<any[]>([]);
  const [activeIdx, setActiveIdx]         = useState(0);
  const [allVerdicts, setAllVerdicts]     = useState<Record<string, Record<string, Record<string, Verdict>>>>({});
  const [allWinners, setAllWinners]       = useState<Record<string, string | 'tie' | null>>({});
  const { toast }                         = useToast();

  // Load saved tests when panel is opened so we can show checkboxes
  const { data: savedTests = [], isLoading: loadingTests } = trpc.admin.listStrategyTests.useQuery(
    { strategyType, family },
    { enabled: open },
  );

  // Initialise selection to all tests when they first load
  useEffect(() => {
    if ((savedTests as any[]).length > 0 && selectedTestIds.size === 0) {
      setSelectedTestIds(new Set((savedTests as any[]).map((t: any) => t.id)));
    }
  }, [(savedTests as any[]).length]); // eslint-disable-line react-hooks/exhaustive-deps

  const allTestsSelected = (savedTests as any[]).length > 0 &&
    (savedTests as any[]).every((t: any) => selectedTestIds.has(t.id));

  const toggleTestId = (id: string) =>
    setSelectedTestIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const toggleAllTests = () =>
    setSelectedTestIds(allTestsSelected
      ? new Set()
      : new Set((savedTests as any[]).map((t: any) => t.id)),
    );

  const batchRun = trpc.admin.batchRunTests.useMutation({
    onSuccess: (data) => {
      setResults(data.results);
      setActiveIdx(0);
      const seeded: typeof allVerdicts = {};
      for (const r of data.results) {
        seeded[r.testId] = {};
        for (const [key, vmap] of Object.entries(r.seededVerdicts as Record<string, Record<string, Verdict>>)) {
          seeded[r.testId]![key] = { ...(vmap as Record<string, Verdict>) };
        }
      }
      setAllVerdicts(seeded);
      setAllWinners({});
      toast({ title: `${data.results.length} test${data.results.length !== 1 ? 's' : ''} loaded`, description: 'Pre-marks applied from prior run history.' });
    },
    onError: (e) => toast({ title: 'Batch run failed', description: e.message, variant: 'destructive' }),
  });

  const saveRun = trpc.admin.saveTestRun.useMutation({
    onError: (e) => toast({ title: 'Save failed', description: e.message, variant: 'destructive' }),
  });

  const toggleKey = (key: string) =>
    setSelectedKeys(ks => ks.includes(key) ? ks.filter(k => k !== key) : [...ks, key]);

  const current = results[activeIdx];

  const handleSaveCurrentRun = () => {
    if (!current) return;
    const winner = allWinners[current.testId] ?? null;
    const ranAt  = new Date().toISOString();
    for (const key of selectedKeys) {
      const verdicts = allVerdicts[current.testId]?.[key] ?? {};
      saveRun.mutate({
        testId:      current.testId,
        runId:       `${key}-${ranAt}`,
        strategyKey: key,
        ranAt,
        verdicts:    verdicts as any,
        winnerKey:   winner,
      });
    }
    toast({ title: 'Run saved', description: current.testName });
  };

  const selectedTestIdsArray = [...selectedTestIds];
  const canRun = selectedKeys.length > 0 && selectedTestIdsArray.length > 0 && !batchRun.isLoading;

  return (
    <div className="rounded-xl border bg-card overflow-hidden">
      <button
        type="button"
        className="w-full px-5 py-3.5 flex items-center gap-2 hover:bg-muted/30 transition-colors"
        onClick={() => setOpen(o => !o)}
      >
        <PlayCircle className="h-4 w-4 text-muted-foreground" />
        <span className="font-semibold text-sm">Batch Run</span>
        <span className="text-xs text-muted-foreground">Run saved tests against selected versions</span>
        <span className="ml-auto text-muted-foreground">
          {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </span>
      </button>

      {open && (
        <div className="border-t p-5 space-y-4">
          {/* ── Versions to compare ── */}
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Versions to compare</p>
            <div className="flex flex-wrap gap-2">
              {versions.map((v: any) => (
                <button
                  key={v.key}
                  type="button"
                  onClick={() => toggleKey(v.key)}
                  className={cn(
                    'flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors',
                    selectedKeys.includes(v.key)
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border bg-background text-muted-foreground hover:border-foreground/40',
                  )}
                >
                  {v.label} <span className="font-mono opacity-70">v{v.version}</span>
                  {v.isDefault && <Badge className="h-3.5 text-[9px] px-1 bg-primary/20 text-primary border-primary/30">default</Badge>}
                </button>
              ))}
            </div>
          </div>

          {/* ── Test selection ── */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Tests to run</p>
              {(savedTests as any[]).length > 0 && (
                <button
                  type="button"
                  onClick={toggleAllTests}
                  className="text-xs text-primary hover:underline ml-auto"
                >
                  {allTestsSelected ? 'Deselect all' : 'Select all'}
                </button>
              )}
            </div>
            {loadingTests && (
              <div className="space-y-1.5">
                {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-9 w-full rounded" />)}
              </div>
            )}
            {!loadingTests && (savedTests as any[]).length === 0 && (
              <p className="text-xs text-muted-foreground py-1">No saved tests yet — save a test from the comparison view first.</p>
            )}
            {!loadingTests && (savedTests as any[]).length > 0 && (
              <div className="rounded-lg border divide-y">
                {(savedTests as any[]).map((t: any) => {
                  const checked  = selectedTestIds.has(t.id);
                  const target   = (t.input as SavedTestInput)?.target;
                  const lastRun  = (t.runs as any[]).at(-1);
                  const scopedTo = (t.input as any)?.strategyKeys as string[] | undefined;
                  return (
                    <label
                      key={t.id}
                      className={cn(
                        'flex items-center gap-3 px-3 py-2.5 cursor-pointer hover:bg-muted/20 transition-colors',
                        checked ? 'bg-primary/5' : '',
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleTestId(t.id)}
                        className="h-3.5 w-3.5 accent-primary shrink-0"
                      />
                      {/* Card art */}
                      <div className="w-7 h-10 shrink-0 rounded overflow-hidden border border-border bg-muted">
                        {target?.imageUrl
                          // eslint-disable-next-line @next/next/no-img-element
                          ? <img src={target.imageUrl} alt={target.name} className="w-full h-full object-cover object-top" />
                          : <div className="w-full h-full bg-muted" />
                        }
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium leading-tight truncate">{t.name}</p>
                        <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                          <span className="text-[10px] text-muted-foreground truncate">{target?.name ?? '—'}</span>
                          {/* Which strategies this test was originally scoped to */}
                          {scopedTo && scopedTo.length > 0 && (
                            <span className="text-[10px] text-muted-foreground font-mono">({scopedTo.join(', ')})</span>
                          )}
                          {lastRun?.score && (
                            <>
                              <span className="text-[10px] text-green-600 font-medium flex items-center gap-0.5"><ThumbsUp className="h-2.5 w-2.5" />{lastRun.score.good}</span>
                              <span className="text-[10px] text-red-500 font-medium flex items-center gap-0.5"><ThumbsDown className="h-2.5 w-2.5" />{lastRun.score.bad}</span>
                            </>
                          )}
                          {lastRun?.winnerKey && lastRun.winnerKey !== 'tie' && (
                            <span className="text-[10px] text-yellow-600 flex items-center gap-0.5 font-medium"><Trophy className="h-2.5 w-2.5" />{lastRun.winnerKey}</span>
                          )}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <Button
            size="sm"
            disabled={!canRun}
            onClick={() => batchRun.mutate({
              strategyType,
              family,
              strategyKeys: selectedKeys,
              testIds: selectedTestIdsArray,
            })}
          >
            <PlayCircle className="h-3.5 w-3.5 mr-1.5" />
            {batchRun.isLoading
              ? 'Running…'
              : `Run ${selectedTestIdsArray.length} test${selectedTestIdsArray.length !== 1 ? 's' : ''} (${selectedKeys.length} version${selectedKeys.length !== 1 ? 's' : ''})`
            }
          </Button>

          {/* Results */}
          {results.length > 0 && (
            <div className="space-y-4 pt-2">
              {/* Test navigation — tabs + prev/next + jump select */}
              <div className="flex items-center gap-2 flex-wrap">
                <Button
                  size="sm" variant="outline" className="h-7 w-7 p-0" disabled={activeIdx === 0}
                  onClick={() => setActiveIdx(i => Math.max(0, i - 1))}
                  title="Previous test"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>

                {/* Jump-to select */}
                <select
                  value={activeIdx}
                  onChange={e => setActiveIdx(Number(e.target.value))}
                  className="h-7 text-xs rounded-md border border-border bg-background px-2 text-foreground cursor-pointer"
                >
                  {results.map((r: any, i: number) => (
                    <option key={r.testId} value={i}>
                      {i + 1}. {r.testName}{allWinners[r.testId] ? ' 🏆' : ''}
                    </option>
                  ))}
                </select>

                <span className="text-xs text-muted-foreground">{activeIdx + 1} / {results.length}</span>

                <Button
                  size="sm" variant="outline" className="h-7 w-7 p-0" disabled={activeIdx >= results.length - 1}
                  onClick={() => setActiveIdx(i => Math.min(results.length - 1, i + 1))}
                  title="Next test"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>

                {/* Pill tabs for quick overview — show all with winner dots */}
                <div className="flex items-center gap-1 flex-wrap ml-2">
                  {results.map((r: any, i: number) => (
                    <button
                      key={r.testId}
                      type="button"
                      onClick={() => setActiveIdx(i)}
                      className={cn(
                        'flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] transition-colors',
                        i === activeIdx
                          ? 'border-primary bg-primary/10 text-primary font-medium'
                          : 'border-border bg-background text-muted-foreground hover:border-foreground/40',
                      )}
                    >
                      {i + 1}
                      {allWinners[r.testId] && <Trophy className="h-2.5 w-2.5 text-yellow-500" />}
                    </button>
                  ))}
                </div>
              </div>

              {/* Active test */}
              {current && (
                <div className="space-y-3">
                  {/* Target card */}
                  <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/40 border">
                    <div className="w-10 h-14 shrink-0 rounded overflow-hidden border border-border bg-background">
                      {current.targetCard?.imageUrl
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={current.targetCard.imageUrl} alt={current.targetCard.name} className="w-full h-full object-cover object-top" />
                        : <div className="w-full h-full bg-muted" />
                      }
                    </div>
                    <div>
                      <p className="text-sm font-semibold">{current.testName}</p>
                      <p className="text-xs text-muted-foreground">{current.targetCard?.name} — {current.targetCard?.type}</p>
                      {Object.values(current.seededVerdicts as Record<string, Record<string, Verdict>>).some(v => Object.keys(v).length > 0) && (
                        <p className="text-xs text-amber-600 font-medium mt-0.5 flex items-center gap-1">
                          <Sparkles className="h-3 w-3" /> Pre-marks applied from prior run history
                        </p>
                      )}
                    </div>
                    <div className="ml-auto flex gap-2">
                      <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={handleSaveCurrentRun} disabled={saveRun.isLoading}>
                        <Save className="h-3 w-3" />
                        Save run
                      </Button>
                    </div>
                  </div>

                  {/* Unified comparison table */}
                  <ABComparisonTable
                    cubeId={current.cubeId ?? ''}
                    scryfallId={current.targetCard?.scryfallId ?? ''}
                    versions={selectedKeys.map((key: string) => versions.find((vv: any) => vv.key === key) ?? { key, label: key, version: '' })}
                    verdicts={allVerdicts[current.testId] ?? {}}
                    onVerdictChange={(vKey, sid, verdict) =>
                      setAllVerdicts(prev => ({
                        ...prev,
                        [current.testId]: {
                          ...(prev[current.testId] ?? {}),
                          [vKey]: { ...(prev[current.testId]?.[vKey] ?? {}), [sid]: verdict },
                        },
                      }))
                    }
                    winners={allWinners[current.testId] ?? null}
                    onWinnerChange={(w) => setAllWinners(prev => ({ ...prev, [current.testId]: w }))}
                    onReset={() => setAllVerdicts(prev => ({ ...prev, [current.testId]: {} }))}
                  />

                  {/* Outcome action bar */}
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Pre-mark button */}
                    <Button variant="ghost" size="sm" className="h-7 text-xs gap-1 text-amber-600"
                      onClick={() => {
                        setAllVerdicts(prev => {
                          const seeded = current.seededVerdicts as Record<string, Record<string, Verdict>>;
                          const updated: typeof prev = { ...prev, [current.testId]: { ...(prev[current.testId] ?? {}) } };
                          for (const [k, vmap] of Object.entries(seeded))
                            updated[current.testId]![k] = { ...(updated[current.testId]?.[k] ?? {}), ...(vmap as Record<string, Verdict>) };
                          return updated;
                        });
                      }}
                    >
                      <Sparkles className="h-3 w-3" />
                      Re-apply pre-marks
                    </Button>
                    <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={handleSaveCurrentRun} disabled={saveRun.isLoading}>
                      <Save className="h-3 w-3" />
                      {saveRun.isLoading ? 'Saving…' : 'Save run'}
                    </Button>
                    {activeIdx < results.length - 1 && (
                      <Button size="sm" className="h-7 text-xs gap-1 ml-auto"
                        onClick={() => setActiveIdx(i => i + 1)}
                      >
                        Next test <ArrowRight className="h-3 w-3" />
                      </Button>
                    )}
                    {activeIdx === results.length - 1 && (
                      <span className="text-xs text-muted-foreground ml-auto">Last test</span>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function ABTestPage() {
  const params       = useParams<{ type: string; family: string }>();
  const searchParams = useSearchParams();
  const { toast }    = useToast();

  const strategyType = decodeURIComponent(params.type);
  const family       = decodeURIComponent(params.family);

  const versionParam  = searchParams.get('versions');
  const requestedKeys = versionParam ? versionParam.split(',').filter(Boolean) : null;

  const { data: byType = [], isLoading: loadingStrategies } = trpc.admin.listAllStrategies.useQuery();
  const typeGroup   = (byType as any[]).find((g: any) => g.type === strategyType);
  const familyGroup = typeGroup?.families.find((f: any) => f.family === family);
  const allVersions: any[] = familyGroup?.versions ?? [];
  const versions = requestedKeys
    ? allVersions.filter((v: any) => requestedKeys.includes(v.key))
    : allVersions;

  // ── Picker state ─────────────────────────────────────────────────────────
  const [cube,       setCube]       = useState<{ id: string; name: string } | null>(null);
  const [targetCard, setTargetCard] = useState<any | null>(null);

  // ── Verdict + winner state ────────────────────────────────────────────────
  const [allVerdicts, setAllVerdicts] = useState<Record<string, Record<string, Verdict>>>({});
  const [winner,      setWinner]      = useState<string | 'tie' | null>(null);

  // ── Save test UI ──────────────────────────────────────────────────────────
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [savedTestId,    setSavedTestId]    = useState<string | null>(null);

  // ── Save current run ──────────────────────────────────────────────────────
  const saveRun = trpc.admin.saveTestRun.useMutation({
    onSuccess: () => toast({ title: 'Run saved' }),
    onError:   (e) => toast({ title: 'Save failed', description: e.message, variant: 'destructive' }),
  });

  const handleVerdictChange = useCallback((strategyKey: string, scryfallId: string, verdict: Verdict) => {
    setAllVerdicts(prev => ({
      ...prev,
      [strategyKey]: { ...(prev[strategyKey] ?? {}), [scryfallId]: verdict },
    }));
  }, []);

  const reset = useCallback(() => { setAllVerdicts({}); setWinner(null); }, []);

  // Pick a card (and its cube context) from the unified picker
  const handlePickCard = useCallback((card: any, pickedCube: { id: string; name: string } | null) => {
    setCube(pickedCube);
    setTargetCard(card);
    reset();
  }, [reset]);

  // Clear the card entirely — goes back to the picker
  const handleClearCard = useCallback(() => {
    setTargetCard(null);
    reset();
    setSavedTestId(null);
    setShowSaveDialog(false);
  }, [reset]);

  const cubeIdForPanel = cube?.id ?? '';

  // Load a saved test into the comparison UI
  const handleLoadTest = useCallback((test: any) => {
    const inp = test.input as SavedTestInput;
    if (inp?.target) {
      setTargetCard(inp.target);
      if (inp.cubeId && inp.cubeName) setCube({ id: inp.cubeId, name: inp.cubeName });
      setSavedTestId(test.id);
      reset();

      // Pre-mark verdicts from prior run history
      const runs: any[] = test.runs ?? [];
      const priorMap: Record<string, Verdict> = {};
      for (const run of runs) {
        if (!run.verdicts) continue;
        for (const [sid, v] of Object.entries(run.verdicts as Record<string, Verdict>)) {
          if (v === 'good') priorMap[sid] = 'good';
          else if (v === 'bad' && priorMap[sid] !== 'good') priorMap[sid] = 'bad';
        }
      }

      // Seed verdicts into all current version columns (will be refined once panels load)
      if (Object.keys(priorMap).length > 0) {
        const seeded: Record<string, Record<string, Verdict>> = {};
        for (const v of allVersions) seeded[v.key] = { ...priorMap };
        setAllVerdicts(seeded);
        toast({ title: 'Test loaded', description: 'Pre-marks applied from prior run history.' });
      } else {
        toast({ title: 'Test loaded' });
      }
    }
  }, [allVersions, reset, toast]);

  const handleSaveRun = useCallback(() => {
    if (!savedTestId) return;
    const ranAt = new Date().toISOString();
    for (const v of versions) {
      const verdicts = allVerdicts[v.key] ?? {};
      saveRun.mutate({
        testId:      savedTestId,
        runId:       `${v.key}-${ranAt}`,
        strategyKey: v.key,
        ranAt,
        verdicts:    verdicts as any,
        winnerKey:   winner,
      });
    }
  }, [savedTestId, versions, allVerdicts, winner, saveRun]);

  return (
    <div className="min-h-screen bg-background">
      {/* Top nav */}
      <div className="border-b bg-card sticky top-0 z-10">
        <div className="max-w-[1600px] mx-auto px-4 md:px-8 py-3 flex items-center gap-3">
          <Link href="/admin?tab=strategies" className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="h-4 w-4" />
            Back to Strategies
          </Link>
          <span className="text-muted-foreground">/</span>
          <div className="flex items-center gap-2">
            <FlaskConical className="h-4 w-4 text-muted-foreground" />
            <span className="font-semibold text-sm capitalize">{family.replace(/-/g, ' ')}</span>
            <Badge variant="secondary" className="text-xs capitalize">{strategyType}</Badge>
          </div>
          <Link
            href={`/admin/strategies/${encodeURIComponent(strategyType)}/${encodeURIComponent(family)}/analytics`}
            className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <BarChart2 className="h-4 w-4" />
            Analytics
          </Link>
          {!loadingStrategies && versions.length > 0 && (
            <div className="ml-auto flex items-center gap-2">
              <Layers className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-xs text-muted-foreground hidden sm:block">{versions.length} version{versions.length !== 1 ? 's' : ''}:</span>
              {versions.map((v: any) => (
                <Badge key={v.key} variant={v.isDefault ? 'default' : 'outline'} className="text-xs gap-1">
                  {v.isDefault && <CheckCircle2 className="h-3 w-3" />}
                  {v.label} <span className="font-mono opacity-70">{v.version}</span>
                </Badge>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="max-w-[1600px] mx-auto px-4 md:px-8 py-6 space-y-5">

        {!loadingStrategies && versions.length === 0 && (
          <div className="rounded-lg border py-16 text-center text-sm text-muted-foreground">
            No versions found for <span className="font-mono">{family}</span>.{' '}
            <Link href="/admin?tab=strategies" className="text-primary hover:underline">Go to Strategies</Link>
          </div>
        )}

        {versions.length > 0 && (
          <>
            {/* ── Saved tests panel ── */}
            <SavedTestsPanel
              strategyType={strategyType}
              family={family}
              versions={versions}
              onLoadTest={handleLoadTest}
            />

            {/* ── Taxonomy validation panel ── */}
            <TaxonomyValidationPanel />

            {/* ── Batch run panel ── */}
            <BatchRunPanel
              strategyType={strategyType}
              family={family}
              versions={versions}
            />

            {/* ── Card to replace (unified cube + card picker) ── */}
            <div className="rounded-xl border bg-card overflow-hidden">
              <div className="px-5 py-3.5 border-b bg-muted/30 flex items-center gap-2">
                <span className="font-semibold text-sm">Card to replace</span>
                {targetCard && (
                  <div className="ml-auto flex items-center gap-2">
                    {cube && <Badge variant="outline" className="text-xs gap-1"><Layers className="h-3 w-3" />{cube.name}</Badge>}
                    <Badge variant="outline" className="text-xs">{targetCard.name}</Badge>
                  </div>
                )}
              </div>
              <div className="p-5">
                {targetCard ? (
                  <TargetCardBar
                    card={targetCard}
                    cube={cube}
                    onClear={handleClearCard}
                    onSelectCube={setCube}
                  />
                ) : (
                  <CardAndCubePicker
                    initialCube={cube}
                    selectedCard={null}
                    onPick={handlePickCard}
                  />
                )}
              </div>
            </div>

            {/* ── Step 3: Side-by-side comparison ── */}
            {targetCard && (
              <>
                {/* Save test / save run toolbar */}
                <div className="flex items-center gap-2 flex-wrap">
                  {!savedTestId && !showSaveDialog && (
                    <Button size="sm" variant="outline" onClick={() => setShowSaveDialog(true)}>
                      <Save className="h-3.5 w-3.5 mr-1.5" />
                      Save this test
                    </Button>
                  )}
                  {savedTestId && (
                    <Button size="sm" variant="outline" disabled={saveRun.isLoading} onClick={handleSaveRun}>
                      <Save className="h-3.5 w-3.5 mr-1.5" />
                      {saveRun.isLoading ? 'Saving…' : 'Save run results'}
                    </Button>
                  )}
                  {savedTestId && (
                    <Badge variant="secondary" className="text-xs gap-1">
                      <CheckCircle2 className="h-3 w-3" />
                      Loaded from saved test
                    </Badge>
                  )}
                </div>

                {/* Save test dialog */}
                {showSaveDialog && (
                  <SaveTestDialog
                    strategyType={strategyType}
                    family={family}
                    strategyKeys={versions.map((v: any) => v.key)}
                    targetCard={targetCard}
                    cube={cube}
                    onSaved={(t) => { setSavedTestId(t.id); setShowSaveDialog(false); }}
                    onClose={() => setShowSaveDialog(false)}
                  />
                )}

                {/* Unified comparison table — one shared toolbar, versions as columns */}
                <ABComparisonTable
                  cubeId={cubeIdForPanel}
                  scryfallId={targetCard.scryfallId}
                  versions={versions}
                  verdicts={allVerdicts}
                  onVerdictChange={handleVerdictChange}
                  winners={winner}
                  onWinnerChange={setWinner}
                  onReset={reset}
                />

                {/* Save run — below the comparison table */}
                {savedTestId && (
                  <div className="flex justify-end">
                    <Button size="sm" variant="outline" disabled={saveRun.isLoading} onClick={handleSaveRun}>
                      <Save className="h-3.5 w-3.5 mr-1.5" />
                      {saveRun.isLoading ? 'Saving…' : 'Save run results'}
                    </Button>
                  </div>
                )}
              </>
            )}

            {!targetCard && (
              <div className="rounded-xl border border-dashed py-16 text-center text-muted-foreground">
                <FlaskConical className="h-8 w-8 mx-auto mb-3 opacity-30" />
                <p className="text-sm">
                  {cube ? 'Select a card from the cube above to start comparing strategies.' : "Select a card above to see each strategy version's output side-by-side."}
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
