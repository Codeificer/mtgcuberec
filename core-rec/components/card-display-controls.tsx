'use client';

import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { CardViewToggle, type ViewMode } from '@/components/mtg-card';
import { Grid2X2, Grid3X3, StretchHorizontal, LayoutGrid, ArrowUp, ArrowDown } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

// ---------------------------------------------------------------------------
// Types + constants shared across card-display pages
// ---------------------------------------------------------------------------
export type CardSize = 'sm' | 'md' | 'lg' | 'xl';

// ── Grid column layouts ────────────────────────────────────────────────────

/** Default grid layout used by cube/draft-pack views (denser, xl breakpoint). */
export const GRID_CLASSES: Record<CardSize, string> = {
  sm: 'grid-cols-6 sm:grid-cols-8 md:grid-cols-10 lg:grid-cols-12 xl:grid-cols-16 gap-1',
  md: 'grid-cols-3 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9 xl:grid-cols-11 gap-2',
  lg: 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3',
  xl: 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4',
};

/** Grid layout for draft-pack context (xl breakpoint, slightly tighter mid-sizes). */
export const PACK_GRID_CLASSES: Record<CardSize, string> = {
  sm: 'grid-cols-6 sm:grid-cols-8 md:grid-cols-10 lg:grid-cols-12 xl:grid-cols-16 gap-1',
  md: 'grid-cols-3 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9 xl:grid-cols-12 gap-2',
  lg: 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3',
  xl: 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4',
};

/** Grid layout for draft-pool context (wider columns, no xl breakpoint needed). */
export const POOL_GRID_CLASSES: Record<CardSize, string> = {
  sm: 'grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 xl:grid-cols-12 gap-1',
  md: 'grid-cols-2 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-3',
  lg: 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3',
  xl: 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4',
};

/** Grid layout for deck view (no xl breakpoint, slightly different column counts). */
export const DECK_GRID_CLASSES: Record<CardSize, string> = {
  sm: 'grid-cols-6 sm:grid-cols-8 md:grid-cols-10 lg:grid-cols-12 gap-1',
  md: 'grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-2',
  lg: 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3',
  xl: 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4',
};

/** Grid layout for draft-deck builder (same column count as default, with xl breakpoint). */
export const DRAFT_DECK_GRID_CLASSES: Record<CardSize, string> = {
  sm: 'grid-cols-6 sm:grid-cols-8 md:grid-cols-10 lg:grid-cols-12 xl:grid-cols-16 gap-1',
  md: 'grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 xl:grid-cols-12 gap-2',
  lg: 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3',
  xl: 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4',
};

// ── Card art thumbnail sizes (Tailwind width / height classes) ─────────────

/** Tailwind w/h classes for card art thumbnails, keyed by CardSize. */
export const CARD_IMG_SIZES: Record<CardSize, { w: string; h: string }> = {
  sm: { w: 'w-10',  h: 'h-[56px]'  },
  md: { w: 'w-16',  h: 'h-[90px]'  },
  lg: { w: 'w-20',  h: 'h-[112px]' },
  xl: { w: 'w-28',  h: 'h-[157px]' },
};

// ── Hover-preview portal dimensions ───────────────────────────────────────

/** Width (px) of the floating card-image hover-preview portal. */
export const CARD_PREVIEW_W = 244;
/** Height (px) of the floating card-image hover-preview portal (maintains 5:7 aspect). */
export const CARD_PREVIEW_H = Math.round(CARD_PREVIEW_W * 1.4);

// ── Image cropper dimensions ───────────────────────────────────────────────

/** Output canvas size for the cube cover-image cropper (16:9, stored at 2× for retina). */
export const CROP_OUTPUT_W = 960;
/** @see CROP_OUTPUT_W */
export const CROP_OUTPUT_H = 540;

/** On-screen frame size for the cube cover-image cropper (same 16:9 ratio). */
export const CROP_FRAME_W = 480;
/** @see CROP_FRAME_W */
export const CROP_FRAME_H = 270;

// ── Timeline card sizes (pixel widths for draft-results timeline view) ─────

/** Pixel widths used by the draft-results timeline for picked and burned card thumbnails. */
export const TIMELINE_CARD_SIZES: Record<CardSize, { pickedW: number; burnedW: number }> = {
  sm: { pickedW: 56,  burnedW: 40  },
  md: { pickedW: 88,  burnedW: 64  },
  lg: { pickedW: 130, burnedW: 94  },
  xl: { pickedW: 180, burnedW: 130 },
};

const SIZE_OPTS: { size: CardSize; icon: React.ReactNode; label: string }[] = [
  { size: 'sm', icon: <Grid3X3 className="h-3.5 w-3.5" />,          label: 'Small' },
  { size: 'md', icon: <Grid2X2 className="h-3.5 w-3.5" />,          label: 'Medium' },
  { size: 'lg', icon: <StretchHorizontal className="h-3.5 w-3.5" />, label: 'Large' },
  { size: 'xl', icon: <LayoutGrid className="h-3.5 w-3.5" />,        label: 'Extra Large' },
];

// ---------------------------------------------------------------------------
// Sort
// ---------------------------------------------------------------------------

export type SortBy =
  | 'cmc'
  | 'rarity'
  | 'color'
  | 'name'
  | 'type';

export type SortDir = 'asc' | 'desc';

export const SORT_OPTIONS: { value: SortBy; label: string }[] = [
  { value: 'cmc',    label: 'Mana Cost' },
  { value: 'color',  label: 'Color' },
  { value: 'rarity', label: 'Rarity' },
  { value: 'type',   label: 'Type' },
  { value: 'name',   label: 'Name' },
];

const RARITY_ORDER: Record<string, number> = {
  mythic: 0, rare: 1, uncommon: 2, common: 3,
};

// Color order: W U B R G multicolor colorless
const COLOR_ORDER: Record<string, number> = {
  W: 0, U: 1, B: 2, R: 3, G: 4,
};

function colorSortKey(colors: string[]): number {
  if (!colors || colors.length === 0) return 7; // colorless last
  if (colors.length > 1) return 6;              // multicolor second-to-last
  return COLOR_ORDER[colors[0]!] ?? 5;
}

type SortableCard = {
  name: string;
  cmc?: number | null;
  colors?: string[];
  colorIdentity?: string[];
  rarity?: string | null;
  type?: string | null;
};

/**
 * Returns a sorted copy of the array. Does not mutate the original.
 * Secondary sort is always CMC → Name for a consistent, readable order.
 */
export function sortCards<T extends SortableCard>(cards: T[], sortBy: SortBy, dir: SortDir = 'asc'): T[] {
  const flip = dir === 'desc' ? -1 : 1;
  return [...cards].sort((a, b) => {
    let primary = 0;

    switch (sortBy) {
      case 'cmc':
        primary = (a.cmc ?? 0) - (b.cmc ?? 0);
        break;
      case 'rarity':
        primary =
          (RARITY_ORDER[a.rarity?.toLowerCase() ?? ''] ?? 4) -
          (RARITY_ORDER[b.rarity?.toLowerCase() ?? ''] ?? 4);
        break;
      case 'color':
        primary = colorSortKey(a.colors ?? a.colorIdentity ?? []) -
                  colorSortKey(b.colors ?? b.colorIdentity ?? []);
        break;
      case 'type':
        primary = (a.type ?? '').localeCompare(b.type ?? '');
        break;
      case 'name':
        return flip * (a.name ?? '').localeCompare(b.name ?? '');
    }

    // Tie-break: CMC then name (tie-break is never flipped — keeps groups stable)
    if (primary !== 0) return flip * primary;
    const cmcDiff = (a.cmc ?? 0) - (b.cmc ?? 0);
    if (cmcDiff !== 0) return cmcDiff;
    return (a.name ?? '').localeCompare(b.name ?? '');
  });
}

// ---------------------------------------------------------------------------
// SortSelect — standalone dropdown + direction toggle for use in toolbar
// ---------------------------------------------------------------------------
export function SortSelect({
  sortBy,
  onSortChange,
  sortDir = 'asc',
  onSortDirChange,
}: {
  sortBy: SortBy;
  onSortChange: (s: SortBy) => void;
  sortDir?: SortDir;
  onSortDirChange?: (d: SortDir) => void;
}) {
  const DirIcon = sortDir === 'asc' ? ArrowUp : ArrowDown;
  return (
    <div className="flex items-center gap-1">
      <span className="text-sm text-muted-foreground">Sort:</span>
      <Select value={sortBy} onValueChange={(v) => onSortChange(v as SortBy)}>
        <SelectTrigger className="h-7 text-xs w-32">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {SORT_OPTIONS.map(o => (
            <SelectItem key={o.value} value={o.value} className="text-xs">
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {onSortDirChange && (
        <Button
          size="icon"
          variant="outline"
          className="h-7 w-7"
          title={sortDir === 'asc' ? 'Low to high — click for high to low' : 'High to low — click for low to high'}
          onClick={() => onSortDirChange(sortDir === 'asc' ? 'desc' : 'asc')}
        >
          <DirIcon className="h-3.5 w-3.5" />
        </Button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// CardDisplayControls
//
// Renders a toolbar row with:
//   [children]  |  Size: [sm][md][lg][xl]  |  [Image | Text]
//
// `children` is an optional left slot for group-by buttons or other controls.
// ---------------------------------------------------------------------------
export function CardDisplayControls({
  cardSize,
  onCardSizeChange,
  viewMode,
  onViewModeChange,
  children,
}: {
  cardSize: CardSize;
  onCardSizeChange: (size: CardSize) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {children && (
        <>
          {children}
          <Separator orientation="vertical" className="h-5 mx-1" />
        </>
      )}

      <span className="text-sm text-muted-foreground mr-1">Size:</span>
      {SIZE_OPTS.map(s => (
        <Button
          key={s.size}
          size="sm"
          variant={cardSize === s.size ? 'default' : 'outline'}
          className="h-7 gap-1.5 text-xs"
          onClick={() => onCardSizeChange(s.size)}
          title={s.label}
        >
          {s.icon}
          <span className="sr-only">{s.label}</span>
        </Button>
      ))}

      <Separator orientation="vertical" className="h-5 mx-1" />

      <CardViewToggle mode={viewMode} onChange={onViewModeChange} />
    </div>
  );
}
