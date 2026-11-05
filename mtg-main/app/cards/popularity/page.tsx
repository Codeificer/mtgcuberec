'use client';

import { useState } from 'react';
import Link from 'next/link';
import { trpc } from '@/lib/trpc/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { TrendingUp, ChevronLeft, ChevronRight } from 'lucide-react';
import { CubeCardFilter, type CubeCardFilters, emptyFilters } from '@/components/cube-card-filter';
import { MTGCard } from '@/components/mtg-card';

function parseNum(v: string): number | undefined {
  return v !== '' && /^\d+(\.\d+)?$/.test(v) ? parseFloat(v) : undefined;
}

export default function PopularCardsPage() {
  const [filters, setFilters] = useState<CubeCardFilters>(emptyFilters());
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const queryInput = {
    page,
    pageSize,
    query:        filters.query       || undefined,
    colors:       filters.colors.length      ? filters.colors      : undefined,
    exactColors:  filters.exactColors        || undefined,
    supertypes:   filters.supertypes.length  ? filters.supertypes  : undefined,
    types:        filters.types.length       ? filters.types       : undefined,
    subtypes:     filters.subtypes.length    ? filters.subtypes    : undefined,
    rarities:     filters.rarities.length    ? filters.rarities    : undefined,
    sets:         filters.sets.length        ? filters.sets        : undefined,
    cmcMin:       parseNum(filters.cmcMin),
    cmcMax:       parseNum(filters.cmcMax),
    powerMin:     parseNum(filters.powerMin),
    powerMax:     parseNum(filters.powerMax),
    toughnessMin: parseNum(filters.toughnessMin),
    toughnessMax: parseNum(filters.toughnessMax),
    oracleText:   filters.oracleText   || undefined,
    keywords:     filters.keywords.length    ? filters.keywords    : undefined,
  };

  const { data, isLoading } = trpc.cards.getPopularCards.useQuery(queryInput);

  const totalPages = data?.totalPages ?? 1;

  function handleFilterChange(next: CubeCardFilters) {
    setFilters(next);
    setPage(1);
  }

  return (
    <div className="container py-8">
      <div className="mb-6">
        <div className="mb-2 flex items-center gap-2">
          <TrendingUp className="h-7 w-7 text-primary" />
          <h1 className="text-3xl font-bold">Most Popular Cards</h1>
        </div>
        <p className="text-muted-foreground">
          Cards ranked by how many cubes they appear in across the entire CubeRec library.
        </p>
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
            <TrendingUp className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
            <p className="text-muted-foreground">
              No card data yet. Add cards to cubes to see popularity rankings.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {data.items.map((card, idx) => {
              const rank = (page - 1) * pageSize + idx + 1;
              return (
                <div key={card.scryfallId} className="relative">
                  {/* Rank badge */}
                  <span className="absolute -left-1.5 -top-1.5 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground shadow">
                    {rank}
                  </span>
                  <Link href={`/cards/${card.scryfallId}`} className="rounded-lg">
                    <MTGCard
                      name={card.name}
                      imageUrl={(card as any).imageUrl}
                      previewImageUrl={(card as any).previewImageUrl}
                      manaCost={(card as any).manaCost}
                      type={(card as any).type}
                      colors={(card as any).colors}
                      rarity={(card as any).rarity}
                      power={(card as any).power}
                      toughness={(card as any).toughness}
                      oracleText={(card as any).oracleText}
                      showHoverPreview
                    />
                  </Link>
                  {/* Cube count badge */}
                  <div className="mt-1 text-center text-xs text-muted-foreground">
                    {card.cubeCount} {card.cubeCount === 1 ? 'cube' : 'cubes'}
                  </div>
                </div>
              );
            })}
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
