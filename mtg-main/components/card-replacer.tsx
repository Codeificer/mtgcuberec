'use client';

/**
 * CardReplacer — replacement-recommender modal.
 *
 * Shows replacement suggestions for a single cube card using pluggable
 * "replacement strategies" (see lib/strategies/replacement-strategies/).
 * Also includes a full card-search tab for manual replacement selection.
 *
 * Usage:
 *   <CardReplacer
 *     cubeId={cubeId}
 *     cubeCardId={card.id}       // CubeCard.id of the card being replaced
 *     card={card}                // must have scryfallId, name, imageUrl, etc.
 *     isOwner={isOwner}
 *     cubeLists={cubeLists}      // for "Add to version list" option
 *     existingCardScryfallIds={existingIds}
 *     open={open}
 *     onClose={() => setOpen(false)}
 *     onReplaceApplied={() => { /* refresh cards *\/ }}
 *   />
 */

import { useState } from 'react';
import { trpc } from '@/lib/trpc/client';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import {
  ArrowUp,
  ArrowDown,
  DollarSign,
  Palette,
  Sparkles,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Grid3X3,
  Grid2X2,
  StretchHorizontal,
  LayoutGrid,
  LayoutList,
  ThumbsUp,
  ThumbsDown,
  Check,
  CheckCircle2,
  RefreshCw,
  BookMarked,
  Send,
  Plus,
  Lock,
  Globe,
  X,
} from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { type CardSize } from '@/components/card-display-controls';
import { CardSearch } from '@/components/card-search';

// ── Types ─────────────────────────────────────────────────────────────────────

export interface ReplacerCard {
  scryfallId: string;
  name: string;
  imageUrl?: string | null;
  manaCost?: string | null;
  cmc?: number;
  colors?: string[];
  colorIdentity?: string[];
  type?: string;
  oracleText?: string | null;
  rarity?: string;
  set?: string;
  /** USD price string from CardCache/Scryfall, e.g. "12.50" */
  prices?: { usd?: string | null } | null;
  /** Full Scryfall card data attached by the cube cards query */
  cardData?: { prices?: { usd?: string | null } | null } | null;
}

interface CardReplacerProps {
  cubeId: string;
  /** CubeCard.id of the card being replaced (required for Apply action) */
  cubeCardId?: string;
  card: ReplacerCard;
  open: boolean;
  onClose: () => void;
  /** True when the current session user owns the cube */
  isOwner?: boolean;
  /** Existing cube lists for "Add to version list" owner action */
  cubeLists?: { id: string; name: string; visibility: string }[];
  /** Set of scryfallIds already in the cube (used to exclude in search tab) */
  existingCardScryfallIds?: Set<string>;
  /** Called after a replacement is successfully applied (owner only) */
  onReplaceApplied?: () => void;
}

// ── Strategy metadata (mirrors the registry — no server round-trip needed) ────

export const STRATEGY_META: Record<
  string,
  { label: string; description: string; icon: React.ReactNode; color: string }
> = {
  'upgrade-v1': {
    label: 'Strictly Better',
    description: 'Same role, higher power level.',
    icon: <ArrowUp className="h-3.5 w-3.5" />,
    color:
      'border-amber-400 bg-amber-50 text-amber-900 dark:bg-amber-900/20 dark:text-amber-200 dark:border-amber-700',
  },
  'budget-v1': {
    label: 'Cheaper Option',
    description: 'Cheaper printings of the same card first, then similar cards at a lower price.',
    icon: <DollarSign className="h-3.5 w-3.5" />,
    color:
      'border-green-400 bg-green-50 text-green-900 dark:bg-green-900/20 dark:text-green-200 dark:border-green-700',
  },
  'budget-v3': {
    label: 'Cheaper Option v3',
    description:
      'Cheaper cards with matching mana value, card type, and subtype, including alternate printings.',
    icon: <DollarSign className="h-3.5 w-3.5" />,
    color:
      'border-emerald-400 bg-emerald-50 text-emerald-900 dark:bg-emerald-900/20 dark:text-emerald-200 dark:border-emerald-700',
  },
  'recolor-v1': {
    label: 'Different Color',
    description:
      'Same card type and CMC in a different colour — e.g. a 4-mana blue Planeswalker → 4-mana white Planeswalker.',
    icon: <Palette className="h-3.5 w-3.5" />,
    color:
      'border-blue-400 bg-blue-50 text-blue-900 dark:bg-blue-900/20 dark:text-blue-200 dark:border-blue-700',
  },
  'synergy-v1': {
    label: 'Cube Synergy',
    description: "Fits the rest of the cube's themes.",
    icon: <Sparkles className="h-3.5 w-3.5" />,
    color:
      'border-purple-400 bg-purple-50 text-purple-900 dark:bg-purple-900/20 dark:text-purple-200 dark:border-purple-700',
  },
};

export const STRATEGY_KEYS = Object.keys(STRATEGY_META) as (keyof typeof STRATEGY_META)[];

// ── Mana cost renderer ────────────────────────────────────────────────────────

const PIP_BG: Record<string, string> = {
  W: 'bg-amber-100 border-amber-300 text-amber-800',
  U: 'bg-blue-200 border-blue-400 text-blue-900',
  B: 'bg-gray-800 border-gray-600 text-white',
  R: 'bg-red-500 border-red-700 text-white',
  G: 'bg-green-600 border-green-800 text-white',
  C: 'bg-gray-200 border-gray-400 text-gray-700',
};

function ManaCost({ cost }: { cost?: string | null }) {
  if (!cost) return null;
  const tokens = cost.match(/\{[^}]+\}/g) ?? [];
  return (
    <span className="inline-flex items-center gap-0.5">
      {tokens.map((tok, i) => {
        const sym = tok.slice(1, -1);
        const bg = PIP_BG[sym] ?? 'bg-gray-200 border-gray-400 text-gray-700';
        return (
          <span
            key={i}
            className={`inline-flex h-4 w-4 items-center justify-center rounded-full border text-[9px] font-bold leading-none ${bg}`}
          >
            {sym}
          </span>
        );
      })}
    </span>
  );
}

// ── Rarity colours ────────────────────────────────────────────────────────────

const RARITY_COLOR: Record<string, string> = {
  common: 'text-gray-400',
  uncommon: 'text-slate-400',
  rare: 'text-yellow-500',
  mythic: 'text-orange-500',
};

// ── Card size config ──────────────────────────────────────────────────────────

const RESULT_SIZE_OPTS: { size: CardSize; icon: React.ReactNode; label: string }[] = [
  { size: 'sm', icon: <Grid3X3 className="h-3.5 w-3.5" />, label: 'Small' },
  { size: 'md', icon: <Grid2X2 className="h-3.5 w-3.5" />, label: 'Medium' },
  { size: 'lg', icon: <StretchHorizontal className="h-3.5 w-3.5" />, label: 'Large' },
  { size: 'xl', icon: <LayoutGrid className="h-3.5 w-3.5" />, label: 'Extra Large' },
];

type ViewMode = 'list' | 'image';

// w / h (px) for the card art thumbnail at each size
const RESULT_IMG: Record<CardSize, { w: string; h: string }> = {
  sm: { w: 'w-10', h: 'h-[56px]' },
  md: { w: 'w-16', h: 'h-[90px]' },
  lg: { w: 'w-20', h: 'h-[112px]' },
  xl: { w: 'w-56', h: 'h-[314px]' },
};

// ── Sort system ───────────────────────────────────────────────────────────────

type SortKey = 'score' | 'name' | 'cmc' | 'price' | 'rarity' | 'color';
type SortDir = 'asc' | 'desc';

interface SortOption {
  key: SortKey;
  label: string;
  /** Default direction when this sort is first selected */
  defaultDir: SortDir;
}

/** All available sort options */
const ALL_SORT_OPTIONS: SortOption[] = [
  { key: 'score', label: 'Relevance', defaultDir: 'desc' },
  { key: 'name', label: 'Name', defaultDir: 'asc' },
  { key: 'cmc', label: 'Mana Value', defaultDir: 'asc' },
  { key: 'price', label: 'Price', defaultDir: 'asc' },
  { key: 'rarity', label: 'Rarity', defaultDir: 'desc' },
  { key: 'color', label: 'Color', defaultDir: 'asc' },
];

/**
 * Which sort options are shown for each strategy.
 * 'score' is always first and means "strategy order" (the default).
 */
const STRATEGY_SORT_KEYS: Record<string, SortKey[]> = {
  'upgrade-v1': ['score', 'name', 'cmc', 'rarity', 'price'],
  'budget-v1': ['score', 'price', 'name', 'cmc', 'rarity'],
  'budget-v3': ['score', 'price', 'name', 'cmc', 'rarity'],
  'recolor-v1': ['score', 'color', 'cmc', 'name', 'rarity', 'price'],
  'synergy-v1': ['score', 'name', 'cmc', 'rarity', 'price', 'color'],
};

const RARITY_RANK: Record<string, number> = {
  mythic: 4,
  rare: 3,
  uncommon: 2,
  common: 1,
};

const COLOR_ORDER: Record<string, number> = {
  W: 0,
  U: 1,
  B: 2,
  R: 3,
  G: 4,
};

function colorSortKey(colors: string[]): number {
  if (!colors?.length) return 7; // colourless last
  if (colors.length > 1) return 6; // multi
  return COLOR_ORDER[colors[0]!] ?? 5;
}

function parsePrice(c: any): number {
  const v = c.prices?.usd;
  if (!v) return Infinity;
  const n = parseFloat(v);
  return isNaN(n) ? Infinity : n;
}

function sortResults(cards: any[], key: SortKey, dir: SortDir): any[] {
  const flip = dir === 'desc' ? -1 : 1;
  return [...cards].sort((a, b) => {
    let diff = 0;
    switch (key) {
      case 'score':
        return 0; // preserve strategy order
      case 'name':
        diff = (a.name ?? '').localeCompare(b.name ?? '');
        break;
      case 'cmc':
        diff = (a.cmc ?? 0) - (b.cmc ?? 0);
        break;
      case 'price':
        diff = parsePrice(a) - parsePrice(b);
        break;
      case 'rarity':
        diff = (RARITY_RANK[a.rarity] ?? 0) - (RARITY_RANK[b.rarity] ?? 0);
        break;
      case 'color':
        diff = colorSortKey(a.colors ?? []) - colorSortKey(b.colors ?? []);
        break;
    }
    return flip * diff;
  });
}

// ── Result card ───────────────────────────────────────────────────────────────

export type Verdict = 'good' | 'bad' | null;

export function VerdictButtons({
  verdict,
  onVerdict,
  size = 'sm',
}: {
  verdict: Verdict;
  onVerdict: (v: Verdict) => void;
  size?: 'sm' | 'xs';
}) {
  const h = size === 'xs' ? 'h-5 w-5' : 'h-6 w-6';
  const icon = size === 'xs' ? 'h-3 w-3' : 'h-3.5 w-3.5';
  return (
    <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        title="Good result"
        onClick={() => onVerdict(verdict === 'good' ? null : 'good')}
        className={cn(
          `flex items-center justify-center ${h} rounded border transition-colors`,
          verdict === 'good'
            ? 'border-green-500 bg-green-500 text-white'
            : 'border-border bg-background text-muted-foreground hover:border-green-500 hover:text-green-600'
        )}
      >
        <ThumbsUp className={icon} />
      </button>
      <button
        type="button"
        title="Bad result"
        onClick={() => onVerdict(verdict === 'bad' ? null : 'bad')}
        className={cn(
          `flex items-center justify-center ${h} rounded border transition-colors`,
          verdict === 'bad'
            ? 'border-red-500 bg-red-500 text-white'
            : 'border-border bg-background text-muted-foreground hover:border-red-500 hover:text-red-600'
        )}
      >
        <ThumbsDown className={icon} />
      </button>
    </div>
  );
}

export function ResultCard({
  card,
  rank,
  cardSize,
  viewMode,
  verdict,
  onVerdict,
  selected,
  onSelect,
}: {
  card: any;
  rank?: number;
  cardSize: CardSize;
  viewMode: ViewMode;
  verdict?: Verdict;
  onVerdict?: (v: Verdict) => void;
  selected: boolean;
  onSelect: (card: any) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const price = (card.prices as any)?.usd;
  const img = RESULT_IMG[cardSize];

  // ── Image view: full card art ──────────────────────────────────────────────
  if (viewMode === 'image') {
    return (
      <div
        className={cn(
          'group relative cursor-pointer overflow-hidden rounded-lg border-2 transition-colors',
          verdict === 'good'
            ? 'border-green-500'
            : verdict === 'bad'
              ? 'border-red-500'
              : selected
                ? 'border-primary'
                : 'border-transparent hover:border-primary/50'
        )}
        onClick={() => onSelect(card)}
        title={card.name}
      >
        <div
          className={cn(
            'aspect-[5/7] bg-muted',
            verdict === 'good'
              ? 'ring-2 ring-green-500/30'
              : verdict === 'bad'
                ? 'ring-2 ring-red-500/30'
                : ''
          )}
        >
          {card.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={card.imageUrl}
              alt={card.name}
              className="h-full w-full object-cover"
              loading="lazy"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center px-1 text-center text-[10px] leading-tight text-muted-foreground">
              {card.name}
            </div>
          )}
        </div>
        {selected && !verdict && (
          <div className="absolute inset-0 flex items-end justify-start bg-primary/20 pb-2 pl-2">
            <CheckCircle2 className="h-5 w-5 text-primary drop-shadow" />
          </div>
        )}
        {rank !== undefined && (
          <div className="absolute left-1 top-1 rounded bg-black/60 px-1 font-mono text-[10px] font-bold leading-4 text-white">
            #{rank}
          </div>
        )}
        {/* Verdict buttons — top-right, always visible when verdict set, hover otherwise */}
        {onVerdict && (
          <div
            className={cn(
              'absolute right-1 top-1 transition-opacity',
              verdict ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
            )}
          >
            <VerdictButtons verdict={verdict ?? null} onVerdict={onVerdict} size="xs" />
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-1.5 pb-1 pt-4">
          <p className="truncate text-[10px] font-semibold leading-tight text-white">{card.name}</p>
          {price && <p className="text-[9px] tabular-nums text-white/80">${price}</p>}
        </div>
      </div>
    );
  }

  // ── List view: text row ────────────────────────────────────────────────────
  return (
    <div
      className={cn(
        'group flex cursor-pointer gap-4 rounded-lg border bg-card p-4 transition-colors',
        verdict === 'good'
          ? 'border-green-500 bg-green-500/5'
          : verdict === 'bad'
            ? 'border-red-500 bg-red-500/5'
            : selected
              ? 'border-primary bg-primary/5 ring-2 ring-primary/30'
              : 'border-border hover:border-primary/40'
      )}
      onClick={() => onSelect(card)}
    >
      {/* Art thumbnail */}
      <div
        className={`${img.w} ${img.h} relative shrink-0 overflow-hidden rounded border border-border bg-muted`}
      >
        {card.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={card.imageUrl}
            alt={card.name}
            className="h-full w-full object-cover object-top"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center px-1 text-center text-[10px] leading-tight text-muted-foreground">
            {card.name.slice(0, 3)}
          </div>
        )}
        {selected && !verdict && (
          <div className="absolute inset-0 flex items-center justify-center bg-primary/20">
            <CheckCircle2 className="h-5 w-5 text-primary drop-shadow" />
          </div>
        )}
        {verdict === 'good' && (
          <div className="absolute inset-0 flex items-center justify-center bg-green-500/20">
            <ThumbsUp className="h-4 w-4 text-green-600 drop-shadow" />
          </div>
        )}
        {verdict === 'bad' && (
          <div className="absolute inset-0 flex items-center justify-center bg-red-500/20">
            <ThumbsDown className="h-4 w-4 text-red-600 drop-shadow" />
          </div>
        )}
      </div>

      {/* Info */}
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-start justify-between gap-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {rank !== undefined && (
              <span className="w-5 shrink-0 text-right font-mono text-xs tabular-nums text-muted-foreground">
                #{rank}
              </span>
            )}
            <span className="text-base font-semibold leading-tight">{card.name}</span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {/* Verdict buttons — visible on hover or when set */}
            {onVerdict && (
              <div
                className={cn(
                  'transition-opacity',
                  verdict ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                )}
              >
                <VerdictButtons verdict={verdict ?? null} onVerdict={onVerdict} />
              </div>
            )}
            {price && (
              <span className="text-sm font-medium tabular-nums text-muted-foreground">
                ${price}
              </span>
            )}
            <a
              href={`https://scryfall.com/search?q=!"${encodeURIComponent(card.name)}"&unique=prints`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-foreground transition-colors hover:text-foreground"
              title="View on Scryfall"
              onClick={(e) => e.stopPropagation()}
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ManaCost cost={card.manaCost} />
          {card.cmc !== undefined && card.cmc !== null && (
            <span className="text-xs text-muted-foreground">CMC {card.cmc}</span>
          )}
          {card.rarity && (
            <span
              className={`text-xs font-medium capitalize ${RARITY_COLOR[card.rarity] ?? 'text-muted-foreground'}`}
            >
              {card.rarity}
            </span>
          )}
          {card.set && (
            <span className="font-mono text-xs uppercase text-muted-foreground">{card.set}</span>
          )}
        </div>

        {card.type && <p className="text-xs text-muted-foreground">{card.type}</p>}

        {/* Oracle text — expandable */}
        {card.oracleText && (
          <div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setExpanded((x) => !x);
              }}
              className="mt-0.5 flex items-center gap-0.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
              {expanded ? 'Hide text' : 'Show text'}
            </button>
            {expanded && (
              <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-muted-foreground">
                {card.oracleText}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Target card summary bar ───────────────────────────────────────────────────

function TargetBar({ card }: { card: ReplacerCard }) {
  const rawPrice = card.cardData?.prices?.usd ?? card.prices?.usd ?? null;
  const targetPrice = rawPrice ? parseFloat(rawPrice) : null;
  const priceDisplay =
    targetPrice !== null && !isNaN(targetPrice) ? `$${targetPrice.toFixed(2)}` : null;

  return (
    <div className="flex gap-4 rounded-lg border border-border bg-muted/60 p-4">
      {/* Card image */}
      <div className="h-[134px] w-24 shrink-0 overflow-hidden rounded border border-border bg-background shadow-sm">
        {card.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={card.imageUrl}
            alt={card.name}
            className="h-full w-full object-cover object-top"
          />
        ) : (
          <div className="h-full w-full bg-muted" />
        )}
      </div>

      {/* Details */}
      <div className="flex min-w-0 flex-col justify-center gap-1.5">
        {/* Name + price on one line */}
        <div className="flex items-start justify-between gap-3">
          <p className="text-base font-bold leading-tight">{card.name}</p>
          {priceDisplay && (
            <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
              {priceDisplay}
            </span>
          )}
        </div>

        {card.type && <p className="text-xs text-muted-foreground">{card.type}</p>}

        <div className="flex flex-wrap items-center gap-2">
          <ManaCost cost={card.manaCost} />
          {card.cmc !== undefined && card.cmc !== null && (
            <span className="text-xs text-muted-foreground">CMC {card.cmc}</span>
          )}
          {card.rarity && (
            <span
              className={`text-xs font-medium capitalize ${RARITY_COLOR[card.rarity] ?? 'text-muted-foreground'}`}
            >
              {card.rarity}
            </span>
          )}
          {card.set && (
            <span className="font-mono text-xs uppercase text-muted-foreground">{card.set}</span>
          )}
        </div>

        {card.colors && card.colors.length > 0 && (
          <div className="flex items-center gap-1">
            <span className="text-xs text-muted-foreground">Colors:</span>
            <span className="inline-flex items-center gap-0.5">
              {card.colors.map((c, i) => {
                const bg = PIP_BG[c] ?? 'bg-gray-200 border-gray-400 text-gray-700';
                return (
                  <span
                    key={i}
                    className={`inline-flex h-4 w-4 items-center justify-center rounded-full border text-[9px] font-bold leading-none ${bg}`}
                  >
                    {c}
                  </span>
                );
              })}
            </span>
          </div>
        )}

        {card.oracleText && (
          <p className="line-clamp-3 whitespace-pre-line text-xs leading-relaxed text-muted-foreground">
            {card.oracleText}
          </p>
        )}
      </div>
    </div>
  );
}

// ── Action panel ─────────────────────────────────────────────────────────────

function ActionPanel({
  selected,
  onDeselect,
  isOwner,
  cubeId,
  cubeCardId,
  cubeLists,
  onReplaceApplied,
  onClose,
}: {
  selected: any;
  onDeselect: () => void;
  isOwner: boolean;
  cubeId: string;
  cubeCardId?: string;
  cubeLists?: { id: string; name: string; visibility: string }[];
  onReplaceApplied?: () => void;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const utils = trpc.useUtils();

  // Owner: apply replacement immediately
  const applyReplacement = trpc.cubes.applyReplacement.useMutation({
    onSuccess: () => {
      utils.cubes.getCards.invalidate({ id: cubeId });
      utils.cubes.getById.invalidate({ id: cubeId });
      toast({ title: `${selected.name} added to cube` });
      onReplaceApplied?.();
      onClose();
    },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  // Owner: add replacement to maybeboard
  const addToMaybeboard = trpc.cubes.addToMaybeboard.useMutation({
    onSuccess: () => {
      utils.cubes.getMaybeboard.invalidate({ cubeId });
      toast({ title: `${selected.name} added to maybeboard` });
      onDeselect();
    },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  // Owner: add to a specific version list
  const addCardToList = trpc.cubeLists.addCardToList.useMutation({
    onSuccess: () => {
      utils.cubeLists.getLists.invalidate({ cubeId });
      toast({ title: `${selected.name} added to list` });
      onDeselect();
    },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  // Owner: create a new list and add the card to it
  const createList = trpc.cubeLists.createList.useMutation({
    onSuccess: (newList) => {
      addCardToList.mutate({ listId: newList.id, cubeId, scryfallId: selected.scryfallId });
      utils.cubeLists.getLists.invalidate({ cubeId });
    },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  // Visitor: suggest to owner (adds to maybeboard)
  const suggestReplacement = trpc.cubes.suggestReplacement.useMutation({
    onSuccess: () => {
      toast({
        title: 'Suggestion sent',
        description: `${selected.name} was added to the cube's maybeboard.`,
      });
      onDeselect();
    },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const [listAction, setListAction] = useState<'existing' | 'new' | null>(null);
  const [targetListId, setTargetListId] = useState('');
  const [newListName, setNewListName] = useState('');
  const [newListVisibility, setNewListVisibility] = useState<'PUBLIC' | 'PRIVATE'>('PUBLIC');
  const [suggestNote, setSuggestNote] = useState('');
  const [showSuggestNote, setShowSuggestNote] = useState(false);

  const isBusy =
    applyReplacement.isLoading ||
    addToMaybeboard.isLoading ||
    addCardToList.isLoading ||
    createList.isLoading ||
    suggestReplacement.isLoading;

  function handleAddToList() {
    if (listAction === 'existing' && targetListId) {
      addCardToList.mutate({ listId: targetListId, cubeId, scryfallId: selected.scryfallId });
    } else if (listAction === 'new' && newListName.trim()) {
      createList.mutate({
        cubeId,
        name: newListName.trim(),
        visibility: newListVisibility,
      });
    }
  }

  return (
    <div className="shrink-0 space-y-3 border-t border-border bg-muted/30 px-5 py-3">
      {/* Selected card banner */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Check className="h-4 w-4 shrink-0 text-primary" />
          <span className="truncate text-sm font-medium">
            Selected: <span className="font-bold">{selected.name}</span>
          </span>
        </div>
        <button
          type="button"
          onClick={onDeselect}
          className="shrink-0 text-muted-foreground transition-colors hover:text-foreground"
          title="Deselect"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Owner actions */}
      {isOwner ? (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {/* Apply immediately */}
            <Button
              size="sm"
              disabled={!cubeCardId || isBusy}
              onClick={() => {
                if (cubeCardId) {
                  applyReplacement.mutate({
                    cubeId,
                    cubeCardId,
                    newScryfallId: selected.scryfallId,
                  });
                }
              }}
            >
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              {applyReplacement.isLoading ? 'Applying…' : 'Apply Now'}
            </Button>

            {/* Add to maybeboard */}
            <Button
              size="sm"
              variant="outline"
              disabled={isBusy}
              onClick={() => addToMaybeboard.mutate({ cubeId, scryfallId: selected.scryfallId })}
            >
              <BookMarked className="mr-1.5 h-3.5 w-3.5" />
              {addToMaybeboard.isLoading ? 'Adding…' : 'Add to Maybeboard'}
            </Button>

            {/* Add to list */}
            <Button
              size="sm"
              variant="outline"
              disabled={isBusy}
              onClick={() =>
                setListAction((a) =>
                  a === null ? ((cubeLists?.length ?? 0) > 0 ? 'existing' : 'new') : null
                )
              }
            >
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              Add to List
            </Button>
          </div>

          {/* List sub-panel */}
          {listAction !== null && (
            <div className="space-y-2 rounded-lg border border-border bg-background p-3">
              {/* Existing vs New tabs */}
              {(cubeLists?.length ?? 0) > 0 && (
                <div className="mb-1 flex gap-1">
                  <button
                    type="button"
                    onClick={() => setListAction('existing')}
                    className={cn(
                      'rounded border px-2 py-1 text-xs transition-colors',
                      listAction === 'existing'
                        ? 'border-foreground bg-foreground text-background'
                        : 'border-border text-muted-foreground hover:text-foreground'
                    )}
                  >
                    Existing list
                  </button>
                  <button
                    type="button"
                    onClick={() => setListAction('new')}
                    className={cn(
                      'rounded border px-2 py-1 text-xs transition-colors',
                      listAction === 'new'
                        ? 'border-foreground bg-foreground text-background'
                        : 'border-border text-muted-foreground hover:text-foreground'
                    )}
                  >
                    New list
                  </button>
                </div>
              )}

              {listAction === 'existing' && (cubeLists?.length ?? 0) > 0 && (
                <div className="flex items-center gap-2">
                  <Select value={targetListId} onValueChange={setTargetListId}>
                    <SelectTrigger className="h-8 flex-1 text-xs">
                      <SelectValue placeholder="Choose a list…" />
                    </SelectTrigger>
                    <SelectContent>
                      {cubeLists!.map((l) => (
                        <SelectItem key={l.id} value={l.id} className="text-xs">
                          <span className="flex items-center gap-1.5">
                            {l.visibility === 'PRIVATE' ? (
                              <Lock className="h-3 w-3 text-muted-foreground" />
                            ) : (
                              <Globe className="h-3 w-3 text-muted-foreground" />
                            )}
                            {l.name}
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    size="sm"
                    className="h-8 shrink-0 text-xs"
                    disabled={!targetListId || isBusy}
                    onClick={handleAddToList}
                  >
                    Add
                  </Button>
                </div>
              )}

              {listAction === 'new' && (
                <div className="space-y-2">
                  <input
                    type="text"
                    placeholder="List name…"
                    value={newListName}
                    onChange={(e) => setNewListName(e.target.value)}
                    className="h-8 w-full rounded border border-input bg-background px-3 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                  <div className="flex items-center gap-2">
                    <Select
                      value={newListVisibility}
                      onValueChange={(v) => setNewListVisibility(v as 'PUBLIC' | 'PRIVATE')}
                    >
                      <SelectTrigger className="h-8 w-36 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="PUBLIC" className="text-xs">
                          <span className="flex items-center gap-1.5">
                            <Globe className="h-3 w-3" />
                            Public
                          </span>
                        </SelectItem>
                        <SelectItem value="PRIVATE" className="text-xs">
                          <span className="flex items-center gap-1.5">
                            <Lock className="h-3 w-3" />
                            Private
                          </span>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    <Button
                      size="sm"
                      className="h-8 text-xs"
                      disabled={!newListName.trim() || isBusy}
                      onClick={handleAddToList}
                    >
                      {createList.isLoading ? 'Creating…' : 'Create & Add'}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        /* Visitor: suggest to owner */
        <div className="space-y-2">
          {!showSuggestNote ? (
            <Button size="sm" disabled={isBusy} onClick={() => setShowSuggestNote(true)}>
              <Send className="mr-1.5 h-3.5 w-3.5" />
              Suggest to Owner
            </Button>
          ) : (
            <div className="space-y-2">
              <Textarea
                placeholder="Optional note for the owner… (e.g. why this is a good fit)"
                value={suggestNote}
                onChange={(e) => setSuggestNote(e.target.value)}
                className="min-h-[60px] resize-none text-xs"
                maxLength={500}
              />
              <div className="flex gap-2">
                <Button
                  size="sm"
                  disabled={isBusy}
                  onClick={() =>
                    suggestReplacement.mutate({
                      cubeId,
                      scryfallId: selected.scryfallId,
                      reason: suggestNote.trim() || undefined,
                    })
                  }
                >
                  <Send className="mr-1.5 h-3.5 w-3.5" />
                  {suggestReplacement.isLoading ? 'Sending…' : 'Send Suggestion'}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setShowSuggestNote(false);
                    setSuggestNote('');
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
          <p className="text-[10px] text-muted-foreground">
            Suggestions are added to the cube's maybeboard for the owner to review.
          </p>
        </div>
      )}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

// ── Suggestions panel (embeddable, no Dialog) ─────────────────────────────────
//
// Used both inside CardReplacer (as the "AI Suggestions" tab body) and on the
// A/B test page (one column per strategy version with forcedStrategy set).
//
// When `forcedStrategy` is provided the strategy picker chips are hidden and
// the strategy is locked to that key — perfect for side-by-side comparison.

export interface ReplacerSuggestionsPanelProps {
  cubeId: string;
  scryfallId: string;
  /** When set, locks the strategy and hides the picker UI */
  forcedStrategy?: string;
  /** Called whenever the user clicks a result card */
  onSelect?: (card: any) => void;
  /** The currently selected card (for highlight ring) */
  selected?: any | null;
  /** External verdict map: scryfallId → 'good' | 'bad' | null. When provided, verdict buttons are shown. */
  verdicts?: Record<string, Verdict>;
  /** Called when the user marks a card good/bad. */
  onVerdictChange?: (scryfallId: string, verdict: Verdict) => void;
  className?: string;
  // ── Lifted display state (used by AB comparison table so all columns share one toolbar) ──
  externalSortKey?: SortKey;
  externalSortDir?: SortDir;
  externalCardSize?: CardSize;
  externalViewMode?: ViewMode;
}

export function ReplacerSuggestionsPanel({
  cubeId,
  scryfallId,
  forcedStrategy,
  onSelect,
  selected,
  verdicts,
  onVerdictChange,
  className,
  externalSortKey,
  externalSortDir,
  externalCardSize,
  externalViewMode,
}: ReplacerSuggestionsPanelProps) {
  const [strategy, setStrategy] = useState<string>(forcedStrategy ?? 'upgrade-v1');
  const [cardSize, setCardSize] = useState<CardSize>('md');
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [sortKey, setSortKey] = useState<SortKey>('score');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  // When external display state is provided, use it instead of local state
  const activeCardSize = externalCardSize ?? cardSize;
  const activeViewMode = externalViewMode ?? viewMode;
  const activeSortKey = externalSortKey ?? sortKey;
  const activeSortDir = externalSortDir ?? sortDir;

  const { data, isLoading, isFetching } = trpc.cubes.getReplacements.useQuery(
    { cubeId, scryfallId, strategy: forcedStrategy ?? strategy, limit: 12 },
    { keepPreviousData: true }
  );

  const rawReplacements = data?.replacements ?? [];
  const busy = isLoading || isFetching;

  const activeStrategy = forcedStrategy ?? strategy;

  const sortOptions = (
    STRATEGY_SORT_KEYS[activeStrategy] ?? ['score', 'name', 'cmc', 'price', 'rarity']
  )
    .map((k) => ALL_SORT_OPTIONS.find((o) => o.key === k)!)
    .filter(Boolean);

  function handleStrategyChange(key: string) {
    if (forcedStrategy) return;
    setStrategy(key);
    setSortKey('score');
    setSortDir('desc');
  }

  const replacements = sortResults(rawReplacements, activeSortKey, activeSortDir);

  function handleSortChange(key: SortKey) {
    if (externalSortKey !== undefined) return; // controlled externally
    if (key === sortKey) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      const opt = ALL_SORT_OPTIONS.find((o) => o.key === key);
      setSortKey(key);
      setSortDir(opt?.defaultDir ?? 'asc');
    }
  }

  return (
    <div className={cn('flex min-h-0 flex-col', className)}>
      {/* Strategy chips — hidden when strategy is forced */}
      {!forcedStrategy && (
        <div className="shrink-0 px-5 pb-3 pt-3">
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Replacement Strategy
          </p>
          <div className="flex flex-wrap gap-2">
            {STRATEGY_KEYS.map((key) => {
              const meta = STRATEGY_META[key]!;
              const active = activeStrategy === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleStrategyChange(key)}
                  className={cn(
                    'flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all',
                    active
                      ? meta.color + ' shadow-sm'
                      : 'border-border bg-background text-muted-foreground hover:border-foreground/40 hover:text-foreground'
                  )}
                >
                  {meta.icon}
                  <span>{meta.label}</span>
                </button>
              );
            })}
          </div>
          {activeStrategy && STRATEGY_META[activeStrategy] && (
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              {STRATEGY_META[activeStrategy]!.description}
              {data && !busy && (
                <span className="ml-1">
                  — scored from {data.totalCandidates.toLocaleString()} candidates.
                </span>
              )}
            </p>
          )}
        </div>
      )}

      {/* Description line when strategy is forced */}
      {forcedStrategy && STRATEGY_META[forcedStrategy] && (
        <div className="shrink-0 px-5 pb-2 pt-3">
          <p className="text-[11px] text-muted-foreground">
            {STRATEGY_META[forcedStrategy]!.description}
            {data && !busy && (
              <span className="ml-1">— {data.totalCandidates.toLocaleString()} candidates.</span>
            )}
          </p>
        </div>
      )}

      {/* Divider + results toolbar — hidden when all display state is externally controlled */}
      {externalSortKey === undefined && (
        <>
          <div className="mx-5 shrink-0 border-t border-border" />
          <div className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1.5 px-5 py-2">
            <span className="mr-auto text-xs text-muted-foreground">
              {!busy && replacements.length > 0 ? `${replacements.length} results` : ''}
            </span>

            {/* Sort */}
            <div className="flex items-center gap-1">
              <Select value={activeSortKey} onValueChange={(v) => handleSortChange(v as SortKey)}>
                <SelectTrigger className="h-7 w-[120px] gap-1 border-border px-2 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {sortOptions.map((opt) => (
                    <SelectItem key={opt.key} value={opt.key} className="text-xs">
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <button
                type="button"
                title={activeSortDir === 'asc' ? 'Ascending' : 'Descending'}
                onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
                className="flex h-7 w-7 items-center justify-center rounded border border-border bg-background text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground"
              >
                {activeSortDir === 'asc' ? (
                  <ArrowUp className="h-3.5 w-3.5" />
                ) : (
                  <ArrowDown className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            {/* View mode */}
            <div className="flex items-center gap-1">
              {(
                [
                  {
                    mode: 'list' as ViewMode,
                    icon: <LayoutList className="h-3.5 w-3.5" />,
                    label: 'List view',
                  },
                  {
                    mode: 'image' as ViewMode,
                    icon: <LayoutGrid className="h-3.5 w-3.5" />,
                    label: 'Image view',
                  },
                ] as const
              ).map(({ mode, icon, label }) => (
                <button
                  key={mode}
                  type="button"
                  title={label}
                  onClick={() => setViewMode(mode)}
                  className={cn(
                    'flex h-7 w-7 items-center justify-center rounded border text-xs transition-colors',
                    activeViewMode === mode
                      ? 'border-foreground bg-foreground text-background'
                      : 'border-border bg-background text-muted-foreground hover:border-foreground/40 hover:text-foreground'
                  )}
                >
                  {icon}
                </button>
              ))}
            </div>

            {/* Size buttons */}
            {activeViewMode === 'list' && (
              <div className="flex items-center gap-1">
                {RESULT_SIZE_OPTS.map((s) => (
                  <button
                    key={s.size}
                    type="button"
                    title={s.label}
                    onClick={() => setCardSize(s.size)}
                    className={cn(
                      'flex h-7 w-7 items-center justify-center rounded border text-xs transition-colors',
                      activeCardSize === s.size
                        ? 'border-foreground bg-foreground text-background'
                        : 'border-border bg-background text-muted-foreground hover:border-foreground/40 hover:text-foreground'
                    )}
                  >
                    {s.icon}
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* Results */}
      <div
        className={cn(
          'min-h-0 flex-1 overflow-y-auto px-5 pb-4',
          activeViewMode === 'image'
            ? 'grid grid-cols-3 content-start gap-2 sm:grid-cols-4'
            : 'space-y-2'
        )}
      >
        {busy ? (
          activeViewMode === 'image' ? (
            Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="aspect-[5/7] rounded-lg" />
            ))
          ) : (
            Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex gap-4 rounded-lg border border-border p-4">
                <Skeleton
                  className={`${RESULT_IMG[activeCardSize].w} ${RESULT_IMG[activeCardSize].h} shrink-0 rounded`}
                />
                <div className="flex-1 space-y-2 py-2">
                  <Skeleton className="h-5 w-48" />
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-3 w-36" />
                  <Skeleton className="h-3 w-full" />
                </div>
              </div>
            ))
          )
        ) : replacements.length === 0 ? (
          <div className={activeViewMode === 'image' ? 'col-span-full' : ''}>
            <Card>
              <CardContent className="py-12 text-center text-sm text-muted-foreground">
                No replacements found for this strategy.
                <br />
                <span className="mt-1 block text-xs">
                  Try a different strategy or use the Search tab to find a card manually.
                </span>
              </CardContent>
            </Card>
          </div>
        ) : (
          replacements.map((rep: any, i: number) => (
            <ResultCard
              key={rep.scryfallId}
              card={rep}
              rank={i + 1}
              cardSize={activeCardSize}
              viewMode={activeViewMode}
              verdict={verdicts?.[rep.scryfallId] ?? null}
              onVerdict={onVerdictChange ? (v) => onVerdictChange(rep.scryfallId, v) : undefined}
              selected={selected?.scryfallId === rep.scryfallId}
              onSelect={(c) => onSelect?.(c)}
            />
          ))
        )}
      </div>
    </div>
  );
}

// Export display-state types so the AB test page can use them
export type { SortKey, SortDir, ViewMode };
export { ALL_SORT_OPTIONS, RESULT_SIZE_OPTS, sortResults, RESULT_IMG };

// ── CardReplacer modal ─────────────────────────────────────────────────────────

export function CardReplacer({
  cubeId,
  cubeCardId,
  card,
  open,
  onClose,
  isOwner = false,
  cubeLists,
  existingCardScryfallIds,
  onReplaceApplied,
}: CardReplacerProps) {
  const [selectedReplacement, setSelectedReplacement] = useState<any | null>(null);
  const [activeTab, setActiveTab] = useState<'suggestions' | 'search'>('suggestions');

  function handleSelectCard(c: any) {
    setSelectedReplacement((prev: any) => (prev?.scryfallId === c.scryfallId ? null : c));
  }

  const searchExclude = existingCardScryfallIds ?? new Set<string>();

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) {
          setSelectedReplacement(null);
          onClose();
        }
      }}
    >
      <DialogContent className="flex max-h-[90vh] max-w-3xl flex-col gap-0 overflow-hidden p-0">
        {/* Header */}
        <DialogHeader className="shrink-0 px-5 pb-3 pt-5">
          <DialogTitle className="text-lg">Find a Replacement</DialogTitle>
          <DialogDescription>
            {isOwner
              ? 'Select a replacement card, then apply it immediately, add it to your maybeboard, or save it to a list.'
              : 'Select a replacement card to suggest it to the cube owner.'}
          </DialogDescription>
        </DialogHeader>

        {/* Target card */}
        <div className="shrink-0 px-5 pb-3">
          <TargetBar card={card} />
        </div>

        {/* Tabs: Suggestions / Search */}
        <Tabs
          value={activeTab}
          onValueChange={(v) => {
            setActiveTab(v as typeof activeTab);
            setSelectedReplacement(null);
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="shrink-0 px-5 pb-0">
            <TabsList className="h-8">
              <TabsTrigger value="suggestions" className="h-7 text-xs">
                AI Suggestions
              </TabsTrigger>
              <TabsTrigger value="search" className="h-7 text-xs">
                Search Cards
              </TabsTrigger>
            </TabsList>
          </div>

          {/* ── Suggestions tab ── */}
          <TabsContent value="suggestions" className="mt-0 flex min-h-0 flex-1 flex-col">
            <ReplacerSuggestionsPanel
              cubeId={cubeId}
              scryfallId={card.scryfallId}
              onSelect={handleSelectCard}
              selected={selectedReplacement}
              className="min-h-0 flex-1"
            />
          </TabsContent>

          {/* ── Search tab ── */}
          <TabsContent
            value="search"
            className="mt-0 min-h-0 flex-1 overflow-y-auto px-5 pb-4 pt-3"
          >
            <CardSearch
              onCardSelect={handleSelectCard}
              selectedCards={
                selectedReplacement ? new Set([selectedReplacement.scryfallId]) : new Set()
              }
              excludeCards={searchExclude}
            />
          </TabsContent>
        </Tabs>

        {/* Action panel — shown whenever a card is selected */}
        {selectedReplacement && (
          <ActionPanel
            selected={selectedReplacement}
            onDeselect={() => setSelectedReplacement(null)}
            isOwner={isOwner}
            cubeId={cubeId}
            cubeCardId={cubeCardId}
            cubeLists={cubeLists}
            onReplaceApplied={onReplaceApplied}
            onClose={onClose}
          />
        )}

        {/* Footer */}
        {!selectedReplacement && (
          <div className="flex shrink-0 items-center justify-between border-t border-border px-5 py-3">
            <p className="text-[11px] text-muted-foreground">
              {activeTab === 'suggestions' ? (
                <>
                  Powered by replacement strategies — add your own in{' '}
                  <code className="rounded bg-muted px-1 text-[10px]">
                    lib/strategies/replacement-strategies/
                  </code>
                </>
              ) : (
                'Select a card from the search results to use it as a replacement.'
              )}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-2 py-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              Close
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
