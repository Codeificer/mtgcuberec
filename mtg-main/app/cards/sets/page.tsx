'use client';

import { useState } from 'react';
import Link from 'next/link';
import { trpc } from '@/lib/trpc/client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Layers3,
  Search,
  Sparkles,
} from 'lucide-react';

const PAGE_SIZE = 18;

export function getPageNumbers(page: number, totalPages: number): number[] {
  const visibleCount = Math.min(5, totalPages);
  let start = Math.max(1, page - 2);
  const end = Math.min(totalPages, start + visibleCount - 1);
  start = Math.max(1, end - visibleCount + 1);
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

function formatSetType(setType: string | null) {
  if (!setType) return 'Magic set';
  return setType.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatReleaseDate(value: string | null) {
  if (!value) return 'Release date unavailable';
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(value));
}

export default function SetsListPage() {
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(1);
  const { data, isLoading, isFetching } = trpc.cards.getSets.useQuery({
    page,
    pageSize: PAGE_SIZE,
    query: filter || undefined,
  });

  const totalPages = data?.totalPages ?? 1;
  const pageNumbers = getPageNumbers(page, totalPages);

  function updateFilter(value: string) {
    setFilter(value);
    setPage(1);
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-primary/[0.08] via-background to-background">
      <section className="relative overflow-hidden border-b">
        <div className="pointer-events-none absolute inset-0 opacity-50 [background-image:radial-gradient(circle_at_top_left,hsl(var(--primary)/0.28),transparent_42%),radial-gradient(circle_at_80%_20%,hsl(var(--accent)/0.18),transparent_32%)]" />
        <div className="container relative py-12 sm:py-16">
          <div className="max-w-3xl">
            <Badge variant="secondary" className="mb-4 gap-1.5 px-3 py-1">
              <Sparkles className="h-3.5 w-3.5" />
              Explore Magic history
            </Badge>
            <div className="flex items-start gap-4">
              <div className="hidden h-14 w-14 shrink-0 items-center justify-center rounded-2xl border bg-background/80 shadow-sm backdrop-blur sm:flex">
                <Layers3 className="h-7 w-7 text-primary" />
              </div>
              <div>
                <h1 className="text-4xl font-black tracking-tight sm:text-5xl">Browse card sets</h1>
                <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                  Travel through Magic&apos;s releases, meet each set&apos;s most-played card, and
                  jump straight into its full card gallery.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative w-full max-w-xl">
              <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                aria-label="Search sets"
                placeholder="Search by set name or code…"
                value={filter}
                onChange={(event) => updateFilter(event.target.value)}
                className="h-12 rounded-xl border-border/70 bg-background/90 pl-11 pr-4 shadow-sm backdrop-blur"
              />
            </div>
            <div className="flex h-12 items-center rounded-xl border bg-background/75 px-4 text-sm text-muted-foreground shadow-sm backdrop-blur">
              <span className="font-semibold text-foreground">{data?.total ?? '—'}</span>
              <span className="ml-1.5">sets in the archive</span>
            </div>
          </div>
        </div>
      </section>

      <div className="container py-8 sm:py-10">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-primary">Most recent first</p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight">
              {filter ? `Results for “${filter}”` : 'All sets'}
            </h2>
          </div>
          {data && data.total > 0 && (
            <p className="hidden text-sm text-muted-foreground sm:block">
              Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, data.total)} of{' '}
              {data.total}
            </p>
          )}
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 9 }, (_, index) => (
              <Skeleton key={index} className="h-72 rounded-2xl" />
            ))}
          </div>
        ) : !data || data.items.length === 0 ? (
          <Card className="border-dashed bg-muted/20">
            <CardContent className="py-16 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-muted">
                <Layers3 className="h-7 w-7 text-muted-foreground" />
              </div>
              <h2 className="text-lg font-semibold">No sets found</h2>
              <p className="mt-1 text-muted-foreground">
                {filter
                  ? `Nothing matches “${filter}”. Try a set code or a broader name.`
                  : 'The card archive does not contain any sets yet.'}
              </p>
            </CardContent>
          </Card>
        ) : (
          <>
            <div
              className={`grid grid-cols-1 gap-5 transition-opacity md:grid-cols-2 xl:grid-cols-3 ${
                isFetching ? 'opacity-60' : 'opacity-100'
              }`}
              aria-busy={isFetching}
            >
              {data.items.map((set) => {
                const imageUrl = set.topCard?.previewImageUrl ?? set.topCard?.imageUrl;
                return (
                  <article
                    key={set.code}
                    className="group relative isolate min-h-72 overflow-hidden rounded-2xl border bg-zinc-950 text-white shadow-sm transition duration-300 hover:-translate-y-1 hover:border-primary/50 hover:shadow-xl"
                  >
                    {imageUrl ? (
                      // Scryfall and third-party card hosts reject Next's image proxy.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={imageUrl}
                        alt=""
                        className="absolute inset-0 -z-20 h-full w-full scale-105 object-cover object-[center_22%] opacity-70 transition duration-500 group-hover:scale-110 group-hover:opacity-80"
                      />
                    ) : (
                      <div className="absolute inset-0 -z-20 bg-gradient-to-br from-primary/50 via-zinc-900 to-zinc-950" />
                    )}
                    <div className="absolute inset-0 -z-10 bg-gradient-to-b from-black/30 via-black/55 to-black/95" />

                    <div className="flex min-h-72 flex-col p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/20 bg-white/90 p-2 shadow-lg backdrop-blur">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={set.symbolUrl}
                            alt=""
                            className="h-full w-full object-contain brightness-0"
                          />
                        </div>
                        <div className="flex flex-wrap justify-end gap-2">
                          {set.digital && (
                            <Badge className="border-white/20 bg-black/45 text-white backdrop-blur">
                              Digital
                            </Badge>
                          )}
                          <Badge className="border-white/20 bg-black/45 font-mono uppercase text-white backdrop-blur">
                            {set.code}
                          </Badge>
                        </div>
                      </div>

                      <div className="mt-auto pt-10">
                        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/65">
                          {formatSetType(set.setType)}
                        </p>
                        <h3 className="mt-1 text-2xl font-bold leading-tight drop-shadow">
                          {set.name}
                        </h3>
                        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/75">
                          <span className="flex items-center gap-1.5">
                            <CalendarDays className="h-3.5 w-3.5" />
                            {formatReleaseDate(set.releasedAt)}
                          </span>
                          <span>{set.cardCount.toLocaleString()} cards</span>
                        </div>
                        {set.topCard && (
                          <p className="mt-3 truncate text-sm text-white/85">
                            <span className="text-white/55">Featured:</span> {set.topCard.name}
                            {set.topCard.cubeCount > 0 && (
                              <span className="text-white/55">
                                {' '}
                                · {set.topCard.cubeCount.toLocaleString()} cubes
                              </span>
                            )}
                          </p>
                        )}

                        <div className="mt-5 flex gap-2">
                          <Button asChild size="sm" className="flex-1 shadow-sm">
                            <Link
                              href={`/search?q=${encodeURIComponent(`s:${set.code}`)}&tab=cards`}
                            >
                              <Search className="mr-1.5 h-3.5 w-3.5" />
                              Browse cards
                            </Link>
                          </Button>
                          {set.topCard && (
                            <Button
                              asChild
                              size="sm"
                              variant="secondary"
                              className="bg-white/90 text-zinc-900 hover:bg-white"
                            >
                              <Link href={`/cards/${set.topCard.scryfallId}`}>Top card</Link>
                            </Button>
                          )}
                          <Button
                            asChild
                            size="icon"
                            variant="secondary"
                            className="h-8 w-8 shrink-0 bg-white/90 text-zinc-900 hover:bg-white"
                          >
                            <a
                              href={`https://scryfall.com/sets/${set.code}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`View ${set.name} on Scryfall`}
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          </Button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {totalPages > 1 && (
              <nav
                className="mt-10 flex flex-col items-center justify-between gap-4 border-t pt-6 sm:flex-row"
                aria-label="Sets pagination"
              >
                <p className="text-sm text-muted-foreground">
                  Page <span className="font-medium text-foreground">{page}</span> of {totalPages}
                </p>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                    disabled={page === 1 || isFetching}
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="h-4 w-4 sm:mr-1" />
                    <span className="hidden sm:inline">Previous</span>
                  </Button>
                  {pageNumbers.map((pageNumber) => (
                    <Button
                      key={pageNumber}
                      variant={pageNumber === page ? 'default' : 'outline'}
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => setPage(pageNumber)}
                      disabled={isFetching}
                      aria-label={`Page ${pageNumber}`}
                      aria-current={pageNumber === page ? 'page' : undefined}
                    >
                      {pageNumber}
                    </Button>
                  ))}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                    disabled={page >= totalPages || isFetching}
                    aria-label="Next page"
                  >
                    <span className="hidden sm:inline">Next</span>
                    <ChevronRight className="h-4 w-4 sm:ml-1" />
                  </Button>
                </div>
              </nav>
            )}
          </>
        )}
      </div>
    </div>
  );
}
