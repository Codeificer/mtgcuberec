'use client';

/**
 * CubeCardBoard — full card-grid component with filters, sort, size, view-mode,
 * categories, multi-select, and per-card hover actions.
 *
 * Extracted from app/cubes/[id]/page.tsx so it can be reused in other contexts
 * (e.g. the strategy A/B-test page).
 *
 * When `onCardClick` is provided every card in the grid becomes clickable and
 * fires that callback — the per-card hover-action overlay is hidden. This lets
 * the A/B-test page use the full board as a card-picker.
 */

import { useState, useMemo, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { MTGCard } from '@/components/mtg-card';
import { MarkdownContent } from '@/components/markdown-editor';
import {
  CubeCardFilter, emptyFilters, applyFilters, countActiveFilters,
  type CubeCardFilters,
} from '@/components/cube-card-filter';
import {
  CardDisplayControls, SortSelect, GRID_CLASSES, sortCards,
  type CardSize, type SortBy, type SortDir,
} from '@/components/card-display-controls';
import type { ViewMode } from '@/components/mtg-card';
import { Check, ChevronDown, ChevronRight, X } from 'lucide-react';

// ── Curve-view helpers ─────────────────────────────────────────────────────────

const TYPE_ORDER = [
  'Creature',
  'Instant',
  'Sorcery',
  'Enchantment',
  'Artifact',
  'Planeswalker',
  'Land',
  'Other',
] as const;

type TypeBucket = (typeof TYPE_ORDER)[number];

function getTypeBucket(type: string | null | undefined): TypeBucket {
  if (!type) return 'Other';
  const t = type.toLowerCase();
  if (t.includes('creature')) return 'Creature';
  if (t.includes('instant')) return 'Instant';
  if (t.includes('sorcery')) return 'Sorcery';
  if (t.includes('enchantment')) return 'Enchantment';
  if (t.includes('artifact')) return 'Artifact';
  if (t.includes('planeswalker')) return 'Planeswalker';
  if (t.includes('land')) return 'Land';
  return 'Other';
}

/** Build a map of { typeBucket → { cmc → card[] } } from a card array. */
function buildCurveBuckets(cards: any[]) {
  const result = new Map<TypeBucket, Map<number, any[]>>();
  for (const bucket of TYPE_ORDER) result.set(bucket, new Map());

  for (const card of cards) {
    const bucket = getTypeBucket(card.type);
    const cmc = typeof card.cmc === 'number' ? Math.round(card.cmc) : 0;
    const cmcMap = result.get(bucket)!;
    if (!cmcMap.has(cmc)) cmcMap.set(cmc, []);
    cmcMap.get(cmc)!.push(card);
  }
  return result;
}

/** Collect the sorted list of all CMC values across all buckets. */
function allCmcValues(buckets: Map<TypeBucket, Map<number, any[]>>): number[] {
  const cmcSet = new Set<number>();
  for (const cmcMap of buckets.values()) {
    for (const cmc of cmcMap.keys()) cmcSet.add(cmc);
  }
  return [...cmcSet].sort((a, b) => a - b);
}

// ── CurveTextView ──────────────────────────────────────────────────────────────

/** A single hoverable card-name pill used in the CurveTextView table cells. */
function CurveNamePill({ card }: { card: any }) {
  const [hovered, setHovered] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);

  const handleEnter = useCallback(() => {
    if (ref.current) setRect(ref.current.getBoundingClientRect());
    setHovered(true);
  }, []);
  const handleLeave = useCallback(() => {
    setHovered(false);
    setRect(null);
  }, []);

  return (
    <>
      <span
        ref={ref}
        onMouseEnter={handleEnter}
        onMouseLeave={handleLeave}
        className="block cursor-default truncate rounded px-1 py-0.5 text-left text-[11px] leading-tight text-foreground hover:bg-primary/10 hover:text-primary"
        title={card.name}
      >
        {card.name}
      </span>
      {hovered && rect && typeof window !== 'undefined' && (
        <HoverPreviewPortal card={card} anchorRect={rect} />
      )}
    </>
  );
}

function CurveTextView({ cards }: { cards: any[] }) {
  const buckets = useMemo(() => buildCurveBuckets(cards), [cards]);
  const cmcCols = useMemo(() => allCmcValues(buckets), [buckets]);

  const activeBuckets = TYPE_ORDER.filter(b => {
    const m = buckets.get(b)!;
    return [...m.values()].some(arr => arr.length > 0);
  });

  if (activeBuckets.length === 0) return null;

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr>
            <th className="sticky left-0 z-10 w-28 min-w-[7rem] bg-background py-2 pr-3 text-left text-xs font-semibold text-muted-foreground">
              Type
            </th>
            {cmcCols.map(cmc => (
              <th key={cmc} className="min-w-[6rem] px-1 py-2 text-left text-xs font-semibold text-muted-foreground">
                {cmc === 0 ? '0' : cmc >= 7 ? '7+' : String(cmc)}
              </th>
            ))}
            <th className="px-2 py-2 text-right text-xs font-semibold text-muted-foreground">
              Total
            </th>
          </tr>
        </thead>
        <tbody>
          {activeBuckets.map((bucket, i) => {
            const cmcMap = buckets.get(bucket)!;
            const total = [...cmcMap.values()].reduce((s, a) => s + a.length, 0);
            return (
              <tr key={bucket} className={i % 2 === 0 ? 'bg-muted/30' : ''}>
                <td className="sticky left-0 z-10 bg-inherit py-1.5 pr-3 text-xs font-medium">
                  {bucket}
                </td>
                {cmcCols.map(cmc => {
                  const cellCards: any[] = cmcMap.get(cmc) ?? [];
                  return (
                    <td key={cmc} className="px-1 py-1 align-top">
                      {cellCards.length > 0 ? (
                        <div className="flex flex-col gap-0.5">
                          {cellCards.map((card: any) => (
                            <CurveNamePill key={card.id ?? card.scryfallId} card={card} />
                          ))}
                        </div>
                      ) : (
                        <span className="text-[11px] text-muted-foreground/30">—</span>
                      )}
                    </td>
                  );
                })}
                <td className="px-2 py-1.5 text-right text-xs font-semibold tabular-nums">
                  {total}
                </td>
              </tr>
            );
          })}
          {/* Totals row */}
          <tr className="border-t">
            <td className="sticky left-0 z-10 bg-background py-1.5 pr-3 text-xs font-bold">
              Total
            </td>
            {cmcCols.map(cmc => {
              const total = activeBuckets.reduce((s, b) => s + (buckets.get(b)!.get(cmc)?.length ?? 0), 0);
              return (
                <td key={cmc} className="px-1 py-1.5 text-left text-xs font-bold tabular-nums">
                  {total || '—'}
                </td>
              );
            })}
            <td className="px-2 py-1.5 text-right text-xs font-bold tabular-nums">
              {cards.length}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

// ── CurveCardsView ─────────────────────────────────────────────────────────────

/** A stacked column of cards for a single CMC within a type row. */
function CmcCardStack({ cards }: { cards: any[] }) {
  const CARD_W = 56; // px — width of each stacked card thumbnail
  const OVERLAP = 18; // px — each card peeks this many px below the previous
  const stackH = cards.length > 0 ? CARD_W * 1.4 + (cards.length - 1) * OVERLAP : 0;

  return (
    <div className="flex flex-col items-center gap-0">
      <div
        className="relative"
        style={{ width: CARD_W, height: stackH || CARD_W * 1.4 }}
      >
        {cards.length === 0 ? (
          <div
            className="absolute inset-0 flex items-center justify-center rounded border border-dashed border-muted-foreground/20"
            style={{ width: CARD_W, height: CARD_W * 1.4 }}
          />
        ) : (
          cards.map((card, idx) => (
            <CurveCardTile key={card.id ?? card.scryfallId} card={card} idx={idx} cardW={CARD_W} overlap={OVERLAP} />
          ))
        )}
      </div>
    </div>
  );
}

function CurveCardTile({
  card,
  idx,
  cardW,
  overlap,
}: {
  card: any;
  idx: number;
  cardW: number;
  overlap: number;
}) {
  const [hovered, setHovered] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);

  const handleEnter = useCallback(() => {
    if (ref.current) setRect(ref.current.getBoundingClientRect());
    setHovered(true);
  }, []);
  const handleLeave = useCallback(() => {
    setHovered(false);
    setRect(null);
  }, []);

  const cardH = Math.round(cardW * 1.4);
  const displayUrl = card.previewImageUrl ?? card.imageUrl ?? null;

  return (
    <>
      <div
        ref={ref}
        onMouseEnter={handleEnter}
        onMouseLeave={handleLeave}
        className="absolute left-0 cursor-pointer overflow-hidden rounded shadow transition-transform hover:z-50 hover:-translate-y-1"
        style={{
          top: idx * overlap,
          width: cardW,
          height: cardH,
          zIndex: idx + 1,
        }}
        title={card.name}
      >
        {displayUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={displayUrl}
            alt={card.name}
            className="h-full w-full object-cover"
            draggable={false}
          />
        ) : (
          <div className="flex h-full w-full items-end justify-center bg-muted pb-1">
            <span className="line-clamp-2 px-0.5 text-center text-[8px] font-medium leading-tight text-muted-foreground">
              {card.name}
            </span>
          </div>
        )}
        {/* Name label at bottom of card */}
        <div className="absolute bottom-0 left-0 right-0 bg-black/60 px-0.5 py-0.5 text-center">
          <span className="line-clamp-1 text-[7px] font-medium leading-tight text-white">
            {card.name}
          </span>
        </div>
      </div>

      {/* Hover preview portal */}
      {hovered && rect && (typeof window !== 'undefined') && (
        <HoverPreviewPortal card={card} anchorRect={rect} />
      )}
    </>
  );
}

function HoverPreviewPortal({ card, anchorRect }: { card: any; anchorRect: DOMRect }) {
  const PREVIEW_W = 200;
  const PREVIEW_H = Math.round(PREVIEW_W * 1.4);
  const GUTTER = 8;

  const vw = window.innerWidth;
  const vh = window.innerHeight;

  let left = anchorRect.right + GUTTER;
  if (left + PREVIEW_W > vw - 8) left = anchorRect.left - PREVIEW_W - GUTTER;
  let top = anchorRect.top + anchorRect.height / 2 - PREVIEW_H / 2;
  top = Math.max(8, Math.min(top, vh - PREVIEW_H - 8));

  const imageUrl = card.imageUrl ?? card.previewImageUrl ?? null;

  return createPortal(
    <div
      className="pointer-events-none fixed z-[9999] overflow-hidden rounded-xl border border-white/10 shadow-2xl"
      style={{ top, left, width: PREVIEW_W }}
    >
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageUrl} alt={card.name} className="h-full w-full object-cover" style={{ height: PREVIEW_H }} />
      ) : (
        <div className="flex flex-col gap-1 bg-gray-900 p-3" style={{ height: PREVIEW_H }}>
          <p className="text-[13px] font-semibold text-white">{card.name}</p>
          {card.manaCost && <p className="font-mono text-[11px] text-gray-300">{card.manaCost}</p>}
          {card.type && <p className="text-[11px] text-gray-400">{card.type}</p>}
          {card.oracleText && <p className="mt-1 text-[10px] leading-snug text-gray-300">{card.oracleText}</p>}
        </div>
      )}
      <div className="space-y-0.5 bg-gray-900/95 px-3 py-2">
        <p className="text-[13px] font-semibold leading-snug text-white">{card.name}</p>
        {card.manaCost && <p className="font-mono text-[11px] leading-tight text-gray-300">{card.manaCost}</p>}
        {card.type && <p className="text-[11px] leading-tight text-gray-400">{card.type}</p>}
      </div>
    </div>,
    document.body
  );
}

function CurveCardsView({ cards }: { cards: any[] }) {
  const buckets = useMemo(() => buildCurveBuckets(cards), [cards]);
  const cmcCols = useMemo(() => allCmcValues(buckets), [buckets]);

  const activeBuckets = TYPE_ORDER.filter(b => {
    const m = buckets.get(b)!;
    return [...m.values()].some(arr => arr.length > 0);
  });

  if (activeBuckets.length === 0) return null;

  return (
    <div className="overflow-x-auto">
      <div className="min-w-max space-y-6">
        {/* Column headers (CMC values) */}
        <div className="flex gap-2">
          <div className="w-28 shrink-0" />
          {cmcCols.map(cmc => (
            <div key={cmc} className="w-16 shrink-0 text-center text-xs font-semibold text-muted-foreground">
              {cmc === 0 ? '0' : cmc >= 7 ? '7+' : String(cmc)}
            </div>
          ))}
        </div>

        {activeBuckets.map(bucket => {
          const cmcMap = buckets.get(bucket)!;
          const total = [...cmcMap.values()].reduce((s, a) => s + a.length, 0);
          return (
            <div key={bucket} className="flex gap-2 items-start">
              {/* Row label */}
              <div className="w-28 shrink-0 pt-1">
                <span className="text-xs font-semibold">{bucket}</span>
                <span className="ml-1 text-[10px] text-muted-foreground">({total})</span>
              </div>
              {/* CMC stacks */}
              {cmcCols.map(cmc => {
                const stackCards = cmcMap.get(cmc) ?? [];
                return (
                  <div key={cmc} className="w-16 shrink-0">
                    <CmcCardStack cards={stackCards} />
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Types ─────────────────────────────────────────────────────────────────────

export interface CubeCardAction {
  icon: React.ReactNode;
  label: string;
  onClick: (card: any) => void;
  disabled?: boolean;
  variant?: 'default' | 'destructive' | 'secondary';
}

export interface CubeMassAction {
  icon: React.ReactNode;
  label: string;
  onClick: (cards: any[]) => void;
  disabled?: boolean;
  variant?: 'default' | 'destructive' | 'secondary' | 'outline';
  confirm?: string;
}

export interface CubeCardBoardProps {
  /** All cards to display (already filtered by board type) */
  cards: any[];
  isLoading?: boolean;
  /** Board label shown in the header e.g. "Cards" */
  label: string;
  /** Primary action button for the header (e.g. "Add Cards") */
  headerAction?: React.ReactNode;
  /** Additional header buttons (e.g. Export, TCGPlayer) */
  headerExtras?: React.ReactNode;
  /** Per-card overlay actions rendered on hover */
  cardActions?: (card: any) => CubeCardAction[];
  /** Mass actions shown in the floating bar when cards are selected */
  massActions?: CubeMassAction[];
  /** Card categories for grouping (cards tab only) */
  categories?: any[];
  categoryActions?: React.ReactNode;
  /** Whether owner controls are active */
  isOwner?: boolean;
  /** Empty state message */
  emptyMessage?: string;
  /** Empty state action button */
  emptyAction?: React.ReactNode;
  /**
   * When provided, every card becomes clickable and fires this callback.
   * The hover-action overlay is suppressed — use this to turn the board into a
   * card-picker (e.g. the strategy A/B-test page).
   */
  onCardClick?: (card: any) => void;
  /** Card that is currently selected (highlighted ring). Used with onCardClick. */
  selectedCard?: any | null;
}

// ── Component ─────────────────────────────────────────────────────────────────

export function CubeCardBoard({
  cards,
  isLoading,
  label,
  headerAction,
  headerExtras,
  cardActions,
  massActions,
  categories,
  categoryActions,
  isOwner,
  emptyMessage,
  emptyAction,
  onCardClick,
  selectedCard,
}: CubeCardBoardProps) {
  const [filters, setFilters] = useState<CubeCardFilters>(emptyFilters());
  const [viewMode, setViewMode] = useState<ViewMode>('image');
  const [cardSize, setCardSize] = useState<CardSize>('lg');
  const [sortBy, setSortBy] = useState<SortBy>('cmc');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [collapsedCategories, setCollapsedCategories] = useState<Set<string>>(new Set());

  // ── Multi-select (disabled when onCardClick is set — the board is a picker) ──
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const selectMode = selectedIds.size > 0;

  const toggleSelect = useCallback((card: any) => {
    const key = card.id ?? card.scryfallId;
    setSelectedIds(prev => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  }, []);

  const exitSelectMode = useCallback(() => setSelectedIds(new Set()), []);

  const selectedCards = useMemo(() => {
    if (selectedIds.size === 0) return [];
    return cards.filter(c => selectedIds.has(c.id ?? c.scryfallId));
  }, [cards, selectedIds]);

  const filtered = useMemo(() => applyFilters(cards, filters), [cards, filters]);
  const sorted   = useMemo(() => sortCards(filtered, sortBy, sortDir), [filtered, sortBy, sortDir]);

  const activeFilters = countActiveFilters(filters);

  const toggleCollapse = useCallback((key: string) =>
    setCollapsedCategories(prev => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    }), []);

  const catBuckets = useMemo(() => {
    if (!categories?.length) return null;
    const buckets = new Map<string | null, any[]>();
    buckets.set(null, []);
    for (const cat of categories) buckets.set(cat.id, []);
    for (const card of sorted) {
      const ids: string[] = card.categoryIds ?? [];
      if (ids.length === 0) {
        buckets.get(null)!.push(card);
      } else {
        for (const catId of ids) {
          if (!buckets.has(catId)) buckets.set(catId, []);
          buckets.get(catId)!.push(card);
        }
      }
    }
    return buckets;
  }, [categories, sorted]);

  const renderGrid = (group: any[]) => (
    <div className={`grid ${GRID_CLASSES[cardSize]}`}>
      {group.map((card: any) => {
        const key        = card.id ?? card.scryfallId;
        const isSelected = onCardClick
          ? selectedCard?.scryfallId === card.scryfallId
          : selectedIds.has(key);
        const hasMassActions = !onCardClick && !!(massActions?.length);
        const actions    = isSelected ? [] : (onCardClick ? [] : (cardActions?.(card) ?? []));

        return (
          <div
            key={key}
            id={`card-${card.scryfallId}`}
            className={`relative group scroll-mt-24 ${isSelected ? 'select-none' : ''} ${onCardClick ? 'cursor-pointer' : ''}`}
            onClick={onCardClick ? () => onCardClick(card) : undefined}
          >
            <div className={isSelected ? 'ring-2 ring-primary ring-offset-2 rounded-[inherit]' : ''}>
              <MTGCard
                name={card.name}
                imageUrl={card.imageUrl || undefined}
                previewImageUrl={card.previewImageUrl ?? card.cardData?.previewImageUrl ?? undefined}
                manaCost={card.manaCost || undefined}
                type={card.type || undefined}
                colors={card.colors}
                rarity={card.rarity || undefined}
                power={card.power ?? card.cardData?.power ?? undefined}
                toughness={card.toughness ?? card.cardData?.toughness ?? undefined}
                loyalty={card.loyalty ?? card.cardData?.loyalty ?? undefined}
                oracleText={card.oracleText || card.cardData?.oracleText || undefined}
                set={card.set || card.cardData?.set || undefined}
                collectorNumber={card.collectorNumber || card.cardData?.collectorNumber || undefined}
                showDetails={cardSize === 'xl' || cardSize === 'lg'}
                viewMode={viewMode}
              />
            </div>

            {/* Hover action overlay — only when NOT in picker mode */}
            {!onCardClick && !isSelected && actions.length > 0 && (
              <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-end gap-1.5 pb-3 rounded-[inherit] overflow-hidden pointer-events-none group-hover:pointer-events-auto">
                {actions.map((action, i) => (
                  <Button
                    key={i}
                    size="sm"
                    variant={action.variant ?? 'secondary'}
                    className="h-7 text-xs"
                    disabled={action.disabled}
                    onClick={(e) => { e.stopPropagation(); action.onClick(card); }}
                  >
                    {action.icon}
                    {action.label}
                  </Button>
                ))}
              </div>
            )}

            {/* Picker-mode: hover highlight ring */}
            {onCardClick && !isSelected && (
              <div className="absolute inset-0 rounded-[inherit] ring-2 ring-primary/60 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
            )}

            {/* Multi-select circle — only in normal (non-picker) mode */}
            {hasMassActions && (
              <button
                type="button"
                aria-label={isSelected ? 'Deselect card' : 'Select card'}
                onClick={(e) => { e.stopPropagation(); toggleSelect(card); }}
                className={`
                  absolute top-1.5 right-1.5 z-10 h-5 w-5 rounded-full border-2 transition-all
                  flex items-center justify-center
                  ${isSelected
                    ? 'bg-primary border-primary text-primary-foreground opacity-100'
                    : 'bg-black/30 border-white/80 opacity-0 group-hover:opacity-100'}
                `}
              >
                {isSelected && <Check className="h-3 w-3" />}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );

  if (isLoading) {
    return (
      <div>
        <div className="h-8 w-48 bg-muted rounded mb-4 animate-pulse" />
        <div className={`grid ${GRID_CLASSES[cardSize]}`}>
          {[...Array(12)].map((_, i) => (
            <Skeleton key={i} className="aspect-[5/7]" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={onCardClick ? undefined : 'pb-20'}>
      {/* ── Header ── */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 className="text-2xl font-bold">
          {label}
          <span className="ml-2 text-lg font-normal text-muted-foreground">({cards.length})</span>
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          {headerExtras}
          {headerAction}
        </div>
      </div>

      {/* ── Filter + display controls ── */}
      <div className="mb-4 space-y-3">
        <CubeCardFilter
          filters={filters}
          onChange={setFilters}
          filteredCount={filtered.length}
          totalCount={cards.length}
        />
        <CardDisplayControls
          cardSize={cardSize}
          onCardSizeChange={setCardSize}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
        >
          <SortSelect
            sortBy={sortBy}
            onSortChange={setSortBy}
            sortDir={sortDir}
            onSortDirChange={setSortDir}
          />
        </CardDisplayControls>
      </div>

      {categoryActions}

      {/* ── Curve views — bypass normal grid entirely ── */}
      {viewMode === 'curve-text' && (
        sorted.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center space-y-4">
              <p className="text-muted-foreground">{emptyMessage ?? 'No cards.'}</p>
              {emptyAction}
            </CardContent>
          </Card>
        ) : (
          <CurveTextView cards={sorted} />
        )
      )}

      {viewMode === 'curve-cards' && (
        sorted.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center space-y-4">
              <p className="text-muted-foreground">{emptyMessage ?? 'No cards.'}</p>
              {emptyAction}
            </CardContent>
          </Card>
        ) : (
          <CurveCardsView cards={sorted} />
        )
      )}

      {/* ── Card grid (image / text modes only) ── */}
      {(viewMode === 'image' || viewMode === 'text') && (sorted.length === 0 ? (
        activeFilters > 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-muted-foreground">No cards match the active filters.</p>
              <Button variant="outline" className="mt-4" onClick={() => setFilters(emptyFilters())}>
                Clear filters
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="py-12 text-center space-y-4">
              <p className="text-muted-foreground">{emptyMessage ?? 'No cards.'}</p>
              {emptyAction}
            </CardContent>
          </Card>
        )
      ) : catBuckets ? (
        <div className="space-y-8">
          {(categories ?? []).map((cat: any) => {
            const group     = catBuckets.get(cat.id) ?? [];
            if (group.length === 0 && !isOwner) return null;
            const collapsed = collapsedCategories.has(cat.id);
            return (
              <div key={cat.id}>
                <button
                  className="flex items-center gap-2 mb-3 text-left group/hdr min-w-0"
                  onClick={() => toggleCollapse(cat.id)}
                >
                  {collapsed
                    ? <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                    : <ChevronDown  className="h-4 w-4 text-muted-foreground shrink-0" />}
                  <h3 className="text-lg font-semibold truncate">{cat.name}</h3>
                  <Badge variant="secondary" className="text-xs shrink-0">{group.length}</Badge>
                </button>
                {cat.description && !collapsed && (
                  <div className="mb-3">
                    <MarkdownContent value={cat.description} />
                  </div>
                )}
                {!collapsed && renderGrid(group)}
              </div>
            );
          })}
          {(() => {
            const uncategorized = catBuckets.get(null) ?? [];
            if (uncategorized.length === 0 && (categories?.length ?? 0) > 0) return null;
            const groupLabel = (categories?.length ?? 0) > 0 ? 'Uncategorized' : 'All Cards';
            const collapsed  = collapsedCategories.has('__uncategorized__');
            return (
              <div>
                {(categories?.length ?? 0) > 0 && (
                  <button
                    className="flex items-center gap-2 mb-3 text-left min-w-0"
                    onClick={() => toggleCollapse('__uncategorized__')}
                  >
                    {collapsed
                      ? <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                      : <ChevronDown  className="h-4 w-4 text-muted-foreground shrink-0" />}
                    <h3 className="text-lg font-semibold text-muted-foreground">{groupLabel}</h3>
                    <Badge variant="outline" className="text-xs shrink-0">{uncategorized.length}</Badge>
                  </button>
                )}
                {!collapsed && renderGrid(uncategorized)}
              </div>
            );
          })()}
        </div>
      ) : (
        renderGrid(sorted)
      ))}

      {/* ── Floating mass-action bar ── */}
      {!onCardClick && selectMode && massActions && selectedIds.size > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-xl border bg-background shadow-lg px-4 py-2.5 flex-wrap max-w-[90vw]">
          <span className="text-sm font-medium shrink-0 pr-1 border-r mr-1">
            {selectedIds.size} selected
          </span>
          {massActions.map((action, i) => (
            <Button
              key={i}
              size="sm"
              variant={action.variant ?? 'outline'}
              disabled={action.disabled}
              className="h-8 text-xs gap-1.5"
              onClick={() => {
                if (action.confirm && !confirm(action.confirm.replace('{n}', String(selectedIds.size)))) return;
                action.onClick(selectedCards);
                exitSelectMode();
              }}
            >
              {action.icon}
              {action.label}
            </Button>
          ))}
          <Button size="sm" variant="ghost" className="h-8 text-xs ml-1" onClick={exitSelectMode}>
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}
    </div>
  );
}
