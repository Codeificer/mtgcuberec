'use client';

import { useState } from 'react';
import { trpc } from '@/lib/trpc/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { BarChart2, ChevronLeft, ChevronRight, ArrowUpDown } from 'lucide-react';
import { CubeCardFilter, CubeCardFilters, emptyFilters } from '@/components/cube-card-filter';
import { MTGCard } from '@/components/mtg-card';

const SORT_OPTIONS = [
  { value: 'cmc',       label: 'Mana Value (CMC)' },
  { value: 'power',     label: 'Power' },
  { value: 'toughness', label: 'Toughness' },
  { value: 'rarity',    label: 'Rarity' },
] as const;

function parseNum(v: string): number | undefined {
  return v !== '' && /^\d+(\.\d+)?$/.test(v) ? parseFloat(v) : undefined;
}

export default function CardsByStatsPage() {
  const [sortBy, setSortBy]       = useState<'cmc' | 'power' | 'toughness' | 'rarity'>('cmc');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [filters, setFilters]     = useState<CubeCardFilters>(emptyFilters());
  const [page, setPage]           = useState(1);
  const pageSize = 20;

  // Bridge CubeCardFilters → getCardsByStats input
  const queryInput = {
    sortBy,
    sortOrder,
    page,
    pageSize,
    query:          filters.query     || undefined,
    colors:         filters.colors.length    ? filters.colors    : undefined,
    exactColors:    filters.exactColors      || undefined,
    supertypes:     filters.supertypes.length ? filters.supertypes : undefined,
    types:          filters.types.length     ? filters.types     : undefined,
    subtypes:       filters.subtypes.length  ? filters.subtypes  : undefined,
    rarities:       filters.rarities.length  ? filters.rarities  : undefined,
    sets:           filters.sets.length      ? filters.sets      : undefined,
    cmcMin:         parseNum(filters.cmcMin),
    cmcMax:         parseNum(filters.cmcMax),
    powerMin:       parseNum(filters.powerMin),
    powerMax:       parseNum(filters.powerMax),
    toughnessMin:   parseNum(filters.toughnessMin),
    toughnessMax:   parseNum(filters.toughnessMax),
    oracleText:     filters.oracleText || undefined,
    keywords:       filters.keywords.length  ? filters.keywords  : undefined,
  };

  const { data, isLoading } = trpc.cards.getCardsByStats.useQuery(queryInput);

  const totalPages = data?.totalPages ?? 1;

  function handleFilterChange(next: CubeCardFilters) {
    setFilters(next);
    setPage(1);
  }

  return (
    <div className="container py-8">
      <div className="mb-6">
        <div className="mb-2 flex items-center gap-2">
          <BarChart2 className="h-7 w-7 text-primary" />
          <h1 className="text-3xl font-bold">Cards by Stats</h1>
        </div>
        <p className="text-muted-foreground">
          Browse cards sorted by mana value, power, toughness, or rarity.
        </p>
      </div>

      {/* Sort controls */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Select
          value={sortBy}
          onValueChange={(v) => { setSortBy(v as typeof sortBy); setPage(1); }}
        >
          <SelectTrigger className="w-52">
            <ArrowUpDown className="mr-2 h-4 w-4" />
            <SelectValue placeholder="Sort by" />
          </SelectTrigger>
          <SelectContent>
            {SORT_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={sortOrder}
          onValueChange={(v) => { setSortOrder(v as 'asc' | 'desc'); setPage(1); }}
        >
          <SelectTrigger className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="desc">Highest first</SelectItem>
            <SelectItem value="asc">Lowest first</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Filter panel */}
      <div className="mb-6">
        <CubeCardFilter
          filters={filters}
          onChange={handleFilterChange}
          filteredCount={data?.total ?? 0}
          totalCount={data?.total ?? 0}
        />
      </div>

      {/* Results */}
      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {[...Array(pageSize)].map((_, i) => (
            <Skeleton key={i} className="aspect-[5/7] w-full rounded-lg" />
          ))}
        </div>
      ) : !data || data.items.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <BarChart2 className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
            <p className="text-muted-foreground">No cards match your current filters.</p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {data.items.map((card: any) => (
              <a
                key={card.scryfallId}
                href={`https://scryfall.com/card/${card.set}/${card.collectorNumber}`}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg"
              >
                <MTGCard
                  name={card.name}
                  imageUrl={card.imageUrl}
                  previewImageUrl={card.previewImageUrl}
                  manaCost={card.manaCost}
                  type={card.type}
                  colors={card.colors}
                  rarity={card.rarity}
                  power={card.power}
                  toughness={card.toughness}
                  oracleText={card.oracleText}
                  showHoverPreview
                />
              </a>
            ))}
          </div>

          {/* Pagination */}
          <div className="mt-8 flex items-center justify-center gap-4">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </Button>
            <span className="text-sm text-muted-foreground">
              Page {page} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
