'use client';

import { useState, useMemo } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import { MTGCard, type ViewMode } from '@/components/mtg-card';
import { DeckReplacer } from '@/components/deck-replacer';
import {
  CardDisplayControls,
  DECK_GRID_CLASSES,
  type CardSize,
  SortSelect,
  sortCards,
  type SortBy,
  type SortDir,
} from '@/components/card-display-controls';
import {
  ArrowLeft,
  Bot,
  User,
  Star,
  Hash,
  Palette,
  Swords,
  ArrowDownUp,
  Layers,
  BarChart2,
  Hand,
  Download,
  RefreshCw,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { formatDeckExport } from '@/lib/deck-export';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const COLOR_ORDER = ['W', 'U', 'B', 'R', 'G'];
const COLOR_LABELS: Record<string, string> = {
  W: 'White',
  U: 'Blue',
  B: 'Black',
  R: 'Red',
  G: 'Green',
};
const COLOR_PILL: Record<string, string> = {
  W: 'bg-amber-100 text-amber-900 border-amber-300',
  U: 'bg-blue-100 text-blue-900 border-blue-300',
  B: 'bg-gray-800 text-gray-100 border-gray-600',
  R: 'bg-red-100 text-red-900 border-red-300',
  G: 'bg-green-100 text-green-900 border-green-300',
};

type GroupMode = 'default' | 'color' | 'type' | 'cmc';

function primaryColor(card: any): string {
  if (!card.colors?.length) return 'Colorless';
  if (card.colors.length > 1) return 'Multicolor';
  return COLOR_LABELS[card.colors[0]] ?? card.colors[0];
}
function primaryType(card: any): string {
  const t = (card.type ?? '').toLowerCase();
  if (t.includes('creature')) return 'Creature';
  if (t.includes('instant')) return 'Instant';
  if (t.includes('sorcery')) return 'Sorcery';
  if (t.includes('enchantment')) return 'Enchantment';
  if (t.includes('artifact')) return 'Artifact';
  if (t.includes('planeswalker')) return 'Planeswalker';
  if (t.includes('land')) return 'Land';
  return 'Other';
}
const TYPE_ORDER = [
  'Creature',
  'Instant',
  'Sorcery',
  'Enchantment',
  'Artifact',
  'Planeswalker',
  'Land',
  'Other',
];

function groupCards(cards: any[], mode: GroupMode, sort: SortBy, dir: SortDir) {
  // Expand quantity > 1 for sorting (lands), keep as-is for display
  const sorted = sortCards(cards, sort, dir);
  if (mode === 'default') return [{ label: `All (${sorted.length})`, cards: sorted }];
  if (mode === 'color') {
    const map = new Map<string, any[]>();
    const order = [...COLOR_ORDER.map((c) => COLOR_LABELS[c]!), 'Multicolor', 'Colorless'];
    for (const c of sorted) {
      const k = primaryColor(c);
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(c);
    }
    return order
      .filter((k) => map.has(k))
      .map((k) => ({ label: `${k} (${map.get(k)!.length})`, cards: map.get(k)! }));
  }
  if (mode === 'type') {
    const map = new Map<string, any[]>();
    for (const c of sorted) {
      const k = primaryType(c);
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(c);
    }
    return TYPE_ORDER.filter((k) => map.has(k)).map((k) => ({
      label: `${k} (${map.get(k)!.length})`,
      cards: map.get(k)!,
    }));
  }
  // cmc
  const map = new Map<number, any[]>();
  for (const c of sorted) {
    const b = Math.min(c.cmc ?? 0, 7);
    if (!map.has(b)) map.set(b, []);
    map.get(b)!.push(c);
  }
  return [...map.keys()]
    .sort((a, b) => a - b)
    .map((k) => ({
      label: k === 7 ? `7+ CMC (${map.get(k)!.length})` : `${k} CMC (${map.get(k)!.length})`,
      cards: map.get(k)!,
    }));
}

const GROUP_OPTS: { mode: GroupMode; label: string; icon: React.ReactNode }[] = [
  { mode: 'default', label: 'All', icon: <Layers className="h-3.5 w-3.5" /> },
  { mode: 'color', label: 'Color', icon: <Palette className="h-3.5 w-3.5" /> },
  { mode: 'type', label: 'Type', icon: <Swords className="h-3.5 w-3.5" /> },
  { mode: 'cmc', label: 'Mana Value', icon: <ArrowDownUp className="h-3.5 w-3.5" /> },
];

function parseScore(notes: string | null | undefined): number | null {
  if (!notes) return null;
  const matches = [...notes.matchAll(/:\s*(\d+)\/\d+/g)];
  if (!matches.length) return null;
  return matches.reduce((sum, m) => sum + parseInt(m[1]!), 0);
}

// ---------------------------------------------------------------------------
// Analytics helpers
// ---------------------------------------------------------------------------

/** Hypergeometric P(X = k): drawing k successes in n draws from pop N with K successes. */
function hypergeomPMF(N: number, K: number, n: number, k: number): number {
  function comb(a: number, b: number): number {
    if (b < 0 || b > a) return 0;
    if (b === 0 || b === a) return 1;
    b = Math.min(b, a - b);
    let r = 1;
    for (let i = 0; i < b; i++) r = (r * (a - i)) / (i + 1);
    return r;
  }
  return (comb(K, k) * comb(N - K, n - k)) / comb(N, n);
}

/** P(drawing at least `min` and at most `max` lands in a 7-card opening hand). */
function handLandProb(
  deckSize: number,
  landCount: number,
  minLands: number,
  maxLands: number
): number {
  let p = 0;
  for (let k = minLands; k <= Math.min(maxLands, 7); k++) {
    p += hypergeomPMF(deckSize, landCount, 7, k);
  }
  return p;
}

const COLOUR_SYMBOLS = new Set(['W', 'U', 'B', 'R', 'G']);
const RARITY_COLOR: Record<string, string> = {
  common: 'bg-slate-400',
  uncommon: 'bg-slate-300',
  rare: 'bg-yellow-400',
  mythic: 'bg-orange-500',
};

function countPips(manaCost: string | null): Map<string, number> {
  const tally = new Map<string, number>();
  if (!manaCost) return tally;
  for (const token of manaCost.match(/\{[^}]+\}/g) ?? []) {
    const parts = token.slice(1, -1).split('/');
    const coloured = parts.filter((p) => COLOUR_SYMBOLS.has(p));
    if (!coloured.length) continue;
    const share = 1 / coloured.length;
    for (const c of coloured) tally.set(c, (tally.get(c) ?? 0) + share);
  }
  return tally;
}

// ---------------------------------------------------------------------------
// Analytics panel component
// ---------------------------------------------------------------------------
function DeckAnalytics({ cards }: { cards: any[] }) {
  // Expand cards by quantity so a ×4 card counts 4 times
  const expanded: any[] = cards.flatMap((c) => Array(c.quantity ?? 1).fill(c));
  const nonLand = expanded.filter((c) => !c.type?.toLowerCase().includes('land'));
  const landCards = expanded.filter((c) => c.type?.toLowerCase().includes('land'));
  const total = expanded.length;

  // ── Mana curve ────────────────────────────────────────────────────────────
  const cmcBuckets = [0, 1, 2, 3, 4, 5, 6, 7]; // 7 = "7+"
  const curveCounts = new Array(8).fill(0) as number[];
  for (const c of nonLand) {
    const b = Math.min(7, Math.floor(c.cmc ?? 0));
    curveCounts[b]!++;
  }
  const curveMax = Math.max(1, ...curveCounts);

  // ── Colour distribution (pip count) ──────────────────────────────────────
  const pipTotals = new Map<string, number>();
  for (const c of nonLand) {
    for (const [col, v] of countPips(c.manaCost)) {
      pipTotals.set(col, (pipTotals.get(col) ?? 0) + v);
    }
  }
  const pipOrder = ['W', 'U', 'B', 'R', 'G'];
  const pipColLabel: Record<string, string> = {
    W: 'White',
    U: 'Blue',
    B: 'Black',
    R: 'Red',
    G: 'Green',
  };
  const pipColBg: Record<string, string> = {
    W: 'bg-amber-300',
    U: 'bg-blue-500',
    B: 'bg-gray-700',
    R: 'bg-red-500',
    G: 'bg-green-600',
  };
  const activePips = pipOrder.filter((c) => (pipTotals.get(c) ?? 0) > 0);
  const pipMax = Math.max(1, ...activePips.map((c) => pipTotals.get(c) ?? 0));

  // ── Type breakdown ────────────────────────────────────────────────────────
  const typeOrder = [
    'Creature',
    'Instant',
    'Sorcery',
    'Enchantment',
    'Artifact',
    'Planeswalker',
    'Land',
    'Other',
  ];
  const typeCounts = new Map<string, number>();
  for (const c of expanded) {
    const k = primaryType(c);
    typeCounts.set(k, (typeCounts.get(k) ?? 0) + 1);
  }
  const typeMax = Math.max(1, ...typeOrder.map((t) => typeCounts.get(t) ?? 0));

  // ── Rarity breakdown ──────────────────────────────────────────────────────
  const rarityOrder = ['common', 'uncommon', 'rare', 'mythic'];
  const rarityLabels: Record<string, string> = {
    common: 'Common',
    uncommon: 'Uncommon',
    rare: 'Rare',
    mythic: 'Mythic',
  };
  const rarityCounts = new Map<string, number>();
  for (const c of nonLand) {
    const r = (c.rarity ?? 'common').toLowerCase();
    rarityCounts.set(r, (rarityCounts.get(r) ?? 0) + 1);
  }

  // ── Average CMC (non-land) ────────────────────────────────────────────────
  const avgCmc = nonLand.length
    ? (nonLand.reduce((s, c) => s + (c.cmc ?? 0), 0) / nonLand.length).toFixed(2)
    : '—';

  // ── Opening hand land probability ─────────────────────────────────────────
  const landCount = landCards.length;
  const deckSize = total;
  const pGoodHand =
    deckSize >= 7 ? Math.round(handLandProb(deckSize, landCount, 2, 4) * 100) : null;
  const pFlood = deckSize >= 7 ? Math.round(handLandProb(deckSize, landCount, 5, 7) * 100) : null;
  const pScrew = deckSize >= 7 ? Math.round(handLandProb(deckSize, landCount, 0, 1) * 100) : null;

  // ── Bar chart primitives ──────────────────────────────────────────────────
  const BAR_H = 80; // svg height
  const BAR_W = 24;
  const BAR_GAP = 6;

  return (
    <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {/* Mana Curve */}
      <Card>
        <CardHeader className="pb-2 pt-4">
          <CardTitle className="flex items-center gap-1.5 text-sm">
            <BarChart2 className="h-4 w-4 text-muted-foreground" />
            Mana Curve
            <span className="ml-auto text-xs font-normal text-muted-foreground">avg {avgCmc}</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="pb-4">
          <svg
            width={(BAR_W + BAR_GAP) * 8 - BAR_GAP}
            height={BAR_H + 20}
            className="w-full overflow-visible"
            viewBox={`0 0 ${(BAR_W + BAR_GAP) * 8 - BAR_GAP} ${BAR_H + 20}`}
          >
            {cmcBuckets.map((b, i) => {
              const count = curveCounts[b] ?? 0;
              const barH = Math.round((count / curveMax) * BAR_H);
              const x = i * (BAR_W + BAR_GAP);
              const y = BAR_H - barH;
              return (
                <g key={b}>
                  <rect
                    x={x}
                    y={y}
                    width={BAR_W}
                    height={barH}
                    rx={3}
                    className="fill-primary/80"
                  />
                  {count > 0 && (
                    <text
                      x={x + BAR_W / 2}
                      y={y - 3}
                      textAnchor="middle"
                      fontSize={9}
                      className="fill-muted-foreground"
                    >
                      {count}
                    </text>
                  )}
                  <text
                    x={x + BAR_W / 2}
                    y={BAR_H + 13}
                    textAnchor="middle"
                    fontSize={9}
                    className="fill-muted-foreground"
                  >
                    {b === 7 ? '7+' : b}
                  </text>
                </g>
              );
            })}
          </svg>
        </CardContent>
      </Card>

      {/* Color Distribution */}
      <Card>
        <CardHeader className="pb-2 pt-4">
          <CardTitle className="flex items-center gap-1.5 text-sm">
            <Palette className="h-4 w-4 text-muted-foreground" />
            Colour Distribution
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 pb-4">
          {activePips.length === 0 && (
            <p className="text-xs text-muted-foreground">No coloured pips.</p>
          )}
          {activePips.map((col) => {
            const v = pipTotals.get(col) ?? 0;
            const pct = Math.round((v / pipMax) * 100);
            return (
              <div key={col} className="space-y-0.5">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{pipColLabel[col]}</span>
                  <span>{v.toFixed(1)}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full rounded-full ${pipColBg[col]}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Type Breakdown */}
      <Card>
        <CardHeader className="pb-2 pt-4">
          <CardTitle className="flex items-center gap-1.5 text-sm">
            <Swords className="h-4 w-4 text-muted-foreground" />
            Card Types
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 pb-4">
          {typeOrder
            .filter((t) => (typeCounts.get(t) ?? 0) > 0)
            .map((t) => {
              const v = typeCounts.get(t) ?? 0;
              const pct = Math.round((v / typeMax) * 100);
              return (
                <div key={t} className="space-y-0.5">
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>{t}</span>
                    <span>{v}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary/70"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
        </CardContent>
      </Card>

      {/* Opening Hand + Rarity */}
      <Card>
        <CardHeader className="pb-2 pt-4">
          <CardTitle className="flex items-center gap-1.5 text-sm">
            <Hash className="h-4 w-4 text-muted-foreground" />
            Stats
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 pb-4">
          {/* Rarity breakdown */}
          <div className="space-y-1.5">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              Rarity
            </p>
            <div className="flex flex-wrap gap-2">
              {rarityOrder
                .filter((r) => (rarityCounts.get(r) ?? 0) > 0)
                .map((r) => (
                  <div key={r} className="flex items-center gap-1">
                    <span className={`h-2.5 w-2.5 rounded-full ${RARITY_COLOR[r]}`} />
                    <span className="text-xs text-muted-foreground">
                      {rarityLabels[r]} {rarityCounts.get(r)}
                    </span>
                  </div>
                ))}
            </div>
          </div>

          <Separator />

          {/* Opening hand */}
          <div className="space-y-1.5">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              Opening Hand ({landCount} lands / {total} cards)
            </p>
            {pGoodHand !== null && (
              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">Keep (2–4 lands)</span>
                  <span className="font-medium text-green-600 dark:text-green-400">
                    {pGoodHand}%
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">Flood (5+ lands)</span>
                  <span className="font-medium text-amber-600 dark:text-amber-400">{pFlood}%</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">Screw (0–1 land)</span>
                  <span className="font-medium text-red-600 dark:text-red-400">{pScrew}%</span>
                </div>
              </div>
            )}
            {pGoodHand === null && (
              <p className="text-xs text-muted-foreground">Deck too small to calculate.</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------
export default function DeckViewerPage() {
  const params = useParams();
  const deckId = params.id as string;
  const [groupMode, setGroupMode] = useState<GroupMode>('color');
  const [cardSize, setCardSize] = useState<CardSize>('lg');
  const [viewMode, setViewMode] = useState<ViewMode>('image');
  const [sortBy, setSortBy] = useState<SortBy>('cmc');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [showSide, setShowSide] = useState(false);
  const [showReplacements, setShowReplacements] = useState(false);

  const { data: deck, isLoading } = trpc.users.getDeckById.useQuery({ id: deckId });

  const mainGroups = useMemo(
    () => groupCards(deck?.mainboardCards ?? [], groupMode, sortBy, sortDir),
    [deck, groupMode, sortBy, sortDir]
  );
  const sideGroups = useMemo(
    () => groupCards(deck?.sideboardCards ?? [], 'color', sortBy, sortDir),
    [deck, sortBy, sortDir]
  );

  if (isLoading) {
    return (
      <div className="container max-w-7xl py-8">
        <Skeleton className="mb-6 h-10 w-64" />
        <div className="grid grid-cols-4 gap-3 md:grid-cols-6 lg:grid-cols-8">
          {[...Array(20)].map((_, i) => (
            <Skeleton key={i} className="aspect-[5/7]" />
          ))}
        </div>
      </div>
    );
  }

  if (!deck) {
    return (
      <div className="container py-8">
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            Deck not found
          </CardContent>
        </Card>
      </div>
    );
  }

  const p = deck.participant as any;
  const isAI = p?.isAI ?? false;
  const sessionId = p?.session?.id;
  const cubeName = p?.session?.cube?.name;
  const cubeId = p?.session?.cube?.id;
  const score = parseScore(deck.notes as string | null);
  const tokenCards = (deck as any).tokenCards ?? [];
  const mainCount = deck.mainboardCards.reduce((s: number, c: any) => s + (c.quantity ?? 1), 0);
  const sideCount = deck.sideboardCards.reduce((s: number, c: any) => s + (c.quantity ?? 1), 0);

  return (
    <div className="container max-w-7xl py-8">
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="mb-6">
        {sessionId && (
          <Button variant="ghost" asChild className="-ml-2 mb-4">
            <Link href={`/drafts/${sessionId}/results`}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Draft Results
            </Link>
          </Button>
        )}

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="mb-1 flex items-center gap-2">
              {isAI ? (
                <Bot className="h-5 w-5 text-muted-foreground" />
              ) : (
                <User className="h-5 w-5" />
              )}
              <h1 className="text-3xl font-bold">{deck.name}</h1>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {cubeName && cubeId && (
                <Button variant="outline" size="sm" asChild className="h-7 text-xs">
                  <Link href={`/cubes/${cubeId}`}>{cubeName}</Link>
                </Button>
              )}
              {deck.archetype && <Badge variant="outline">{deck.archetype}</Badge>}
              {score !== null && (
                <Badge variant="secondary" className="gap-1">
                  <Star className="h-3.5 w-3.5" />
                  {score}/100
                </Badge>
              )}
              {/* Colour pips */}
              {(deck.colors ?? [])
                .filter((c: string) => COLOR_ORDER.includes(c))
                .map((c: string) => (
                  <span
                    key={c}
                    className={`inline-flex items-center rounded border px-1.5 py-0 text-[11px] font-semibold ${COLOR_PILL[c] ?? 'bg-muted'}`}
                  >
                    {COLOR_LABELS[c] ?? c}
                  </span>
                ))}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {mainCount} mainboard{sideCount > 0 ? ` · ${sideCount} sideboard` : ''}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => setShowReplacements(true)}
            >
              <RefreshCw className="h-4 w-4" />
              Find replacements
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="gap-1.5">
                  <Download className="h-4 w-4" />
                  Export Deck
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onClick={() => {
                    const res = formatDeckExport(
                      {
                        name: deck.name,
                        mainboard: (deck.mainboardCards ?? []).map((c: any) => ({
                          name: c.name,
                          quantity: c.quantity ?? 1,
                          set: c.set,
                          collectorNumber: c.collectorNumber,
                        })),
                        sideboard: (deck.sideboardCards ?? []).map((c: any) => ({
                          name: c.name,
                          quantity: c.quantity ?? 1,
                          set: c.set,
                          collectorNumber: c.collectorNumber,
                        })),
                      },
                      'arena'
                    );
                    const blob = new Blob([res.content], { type: res.mimeType });
                    const a = document.createElement('a');
                    a.href = URL.createObjectURL(blob);
                    a.download = res.filename;
                    a.click();
                  }}
                >
                  MTG Arena Format (.txt)
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    const res = formatDeckExport(
                      {
                        name: deck.name,
                        mainboard: (deck.mainboardCards ?? []).map((c: any) => ({
                          name: c.name,
                          quantity: c.quantity ?? 1,
                          set: c.set,
                          collectorNumber: c.collectorNumber,
                        })),
                        sideboard: (deck.sideboardCards ?? []).map((c: any) => ({
                          name: c.name,
                          quantity: c.quantity ?? 1,
                          set: c.set,
                          collectorNumber: c.collectorNumber,
                        })),
                      },
                      'forge'
                    );
                    const blob = new Blob([res.content], { type: res.mimeType });
                    const a = document.createElement('a');
                    a.href = URL.createObjectURL(blob);
                    a.download = res.filename;
                    a.click();
                  }}
                >
                  Forge Deck (.dck)
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    const res = formatDeckExport(
                      {
                        name: deck.name,
                        mainboard: (deck.mainboardCards ?? []).map((c: any) => ({
                          name: c.name,
                          quantity: c.quantity ?? 1,
                          set: c.set,
                          collectorNumber: c.collectorNumber,
                        })),
                        sideboard: (deck.sideboardCards ?? []).map((c: any) => ({
                          name: c.name,
                          quantity: c.quantity ?? 1,
                          set: c.set,
                          collectorNumber: c.collectorNumber,
                        })),
                      },
                      'xmage'
                    );
                    const blob = new Blob([res.content], { type: res.mimeType });
                    const a = document.createElement('a');
                    a.href = URL.createObjectURL(blob);
                    a.download = res.filename;
                    a.click();
                  }}
                >
                  XMage Deck (.dck)
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    const res = formatDeckExport(
                      {
                        name: deck.name,
                        mainboard: (deck.mainboardCards ?? []).map((c: any) => ({
                          name: c.name,
                          quantity: c.quantity ?? 1,
                        })),
                        sideboard: (deck.sideboardCards ?? []).map((c: any) => ({
                          name: c.name,
                          quantity: c.quantity ?? 1,
                        })),
                      },
                      'mtgo'
                    );
                    const blob = new Blob([res.content], { type: res.mimeType });
                    const a = document.createElement('a');
                    a.href = URL.createObjectURL(blob);
                    a.download = res.filename;
                    a.click();
                  }}
                >
                  MTGO Format (.txt)
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    const res = formatDeckExport(
                      {
                        name: deck.name,
                        mainboard: (deck.mainboardCards ?? []).map((c: any) => ({
                          name: c.name,
                          quantity: c.quantity ?? 1,
                        })),
                        sideboard: (deck.sideboardCards ?? []).map((c: any) => ({
                          name: c.name,
                          quantity: c.quantity ?? 1,
                        })),
                      },
                      'cockatrice'
                    );
                    const blob = new Blob([res.content], { type: res.mimeType });
                    const a = document.createElement('a');
                    a.href = URL.createObjectURL(blob);
                    a.download = res.filename;
                    a.click();
                  }}
                >
                  Cockatrice Format (.txt)
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    const res = formatDeckExport(
                      {
                        name: deck.name,
                        mainboard: (deck.mainboardCards ?? []).map((c: any) => ({
                          name: c.name,
                          quantity: c.quantity ?? 1,
                        })),
                        sideboard: (deck.sideboardCards ?? []).map((c: any) => ({
                          name: c.name,
                          quantity: c.quantity ?? 1,
                        })),
                      },
                      'text'
                    );
                    const blob = new Blob([res.content], { type: res.mimeType });
                    const a = document.createElement('a');
                    a.href = URL.createObjectURL(blob);
                    a.download = res.filename;
                    a.click();
                  }}
                >
                  Card Names (.txt)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Score breakdown */}
        {deck.notes && (
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            {deck.notes as string}
          </p>
        )}
      </div>

      <Separator className="mb-6" />

      {/* ── Analytics ──────────────────────────────────────────────────── */}
      <DeckAnalytics cards={deck.mainboardCards} />

      {/* ── Controls ───────────────────────────────────────────────────── */}
      <div className="mb-5 flex flex-wrap items-center gap-3">
        {/* Group mode */}
        <div className="flex overflow-hidden rounded-md border">
          {GROUP_OPTS.map((opt) => (
            <button
              key={opt.mode}
              onClick={() => setGroupMode(opt.mode)}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors ${
                groupMode === opt.mode ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'
              }`}
            >
              {opt.icon}
              {opt.label}
            </button>
          ))}
        </div>

        <SortSelect
          sortBy={sortBy}
          sortDir={sortDir}
          onSortChange={setSortBy}
          onSortDirChange={setSortDir}
        />

        <CardDisplayControls
          cardSize={cardSize}
          viewMode={viewMode}
          onCardSizeChange={setCardSize}
          onViewModeChange={setViewMode}
        />

        {sideCount > 0 && (
          <Button
            size="sm"
            variant={showSide ? 'default' : 'outline'}
            onClick={() => setShowSide((p) => !p)}
            className="h-8 text-xs"
          >
            Sideboard ({sideCount})
          </Button>
        )}
        <Button size="sm" variant="outline" asChild className="ml-auto h-8 gap-1.5 text-xs">
          <Link href={`/decks/${deckId}/playtest`}>
            <Hand className="h-3.5 w-3.5" />
            Play Tester
          </Link>
        </Button>
      </div>

      {/* ── Mainboard ──────────────────────────────────────────────────── */}
      {mainGroups.map((group) => (
        <div key={group.label} className="mb-6">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {group.label}
          </p>
          <div className={`grid ${DECK_GRID_CLASSES[cardSize]}`}>
            {group.cards.map((card: any, idx: number) => (
              <div key={`${card.scryfallId}-${idx}`} className="relative">
                <MTGCard
                  name={card.name ?? 'Unknown'}
                  imageUrl={card.imageUrl ?? undefined}
                  manaCost={card.manaCost ?? undefined}
                  type={card.type ?? ''}
                  colors={card.colors ?? []}
                  rarity={card.rarity ?? 'common'}
                  oracleText={card.oracleText ?? undefined}
                  showDetails={cardSize === 'xl'}
                  viewMode={viewMode}
                />
                {(card.quantity ?? 1) > 1 && (
                  <Badge
                    className="absolute left-1 top-1 h-auto px-1 py-0 text-[10px]"
                    variant="secondary"
                  >
                    ×{card.quantity}
                  </Badge>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}

      {/* ── Sideboard ──────────────────────────────────────────────────── */}
      {showSide && sideCount > 0 && (
        <>
          <Separator className="my-6" />
          <h2 className="mb-4 text-lg font-semibold">Sideboard</h2>
          {sideGroups.map((group) => (
            <div key={group.label} className="mb-6">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {group.label}
              </p>
              <div className={`grid ${DECK_GRID_CLASSES[cardSize]}`}>
                {group.cards.map((card: any, idx: number) => (
                  <div key={`${card.scryfallId}-${idx}`} className="relative">
                    <MTGCard
                      name={card.name ?? 'Unknown'}
                      imageUrl={card.imageUrl ?? undefined}
                      manaCost={card.manaCost ?? undefined}
                      type={card.type ?? ''}
                      colors={card.colors ?? []}
                      rarity={card.rarity ?? 'common'}
                      oracleText={card.oracleText ?? undefined}
                      showDetails={false}
                      viewMode={viewMode}
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </>
      )}

      {/* ── Tokens ─────────────────────────────────────────────────────── */}
      {tokenCards.length > 0 && (
        <>
          <Separator className="my-6" />
          <h2 className="mb-4 text-lg font-semibold">Tokens</h2>
          <div className={`grid ${DECK_GRID_CLASSES[cardSize]}`}>
            {tokenCards.map((card: any, idx: number) => (
              <div key={`${card.scryfallId}-token-${idx}`} className="relative">
                <MTGCard
                  name={card.name ?? 'Unknown'}
                  imageUrl={card.imageUrl ?? undefined}
                  manaCost={card.manaCost ?? undefined}
                  type={card.type ?? ''}
                  colors={card.colors ?? []}
                  rarity={card.rarity ?? 'common'}
                  oracleText={card.oracleText ?? undefined}
                  showDetails={cardSize === 'xl'}
                  viewMode={viewMode}
                />
                {(card.quantity ?? 1) > 1 && (
                  <Badge
                    className="absolute left-1 top-1 h-auto px-1 py-0 text-[10px]"
                    variant="secondary"
                  >
                    ×{card.quantity}
                  </Badge>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {showReplacements && (
        <DeckReplacer
          deckId={deckId}
          deckName={deck.name}
          open={showReplacements}
          onClose={() => setShowReplacements(false)}
        />
      )}
    </div>
  );
}
