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

import { useState, useMemo, useCallback } from 'react';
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
                oracleText={card.oracleText || undefined}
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

      {/* ── Card grid ── */}
      {sorted.length === 0 ? (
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
      )}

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
