'use client';

import { useState } from 'react';
import { trpc } from '@/lib/trpc/client';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Layers, Search, ExternalLink } from 'lucide-react';
import Link from 'next/link';

export default function SetsListPage() {
  const [filter, setFilter] = useState('');
  const { data: sets, isLoading } = trpc.cards.getSets.useQuery();

  const filtered = sets
    ? sets.filter(
        (s) =>
          s.name.toLowerCase().includes(filter.toLowerCase()) ||
          s.code.toLowerCase().includes(filter.toLowerCase())
      )
    : [];

  return (
    <div className="container py-8">
      <div className="mb-6">
        <div className="mb-2 flex items-center gap-2">
          <Layers className="h-7 w-7 text-primary" />
          <h1 className="text-3xl font-bold">Sets</h1>
        </div>
        <p className="text-muted-foreground">
          All Magic: The Gathering sets in the card database, most recent first.
        </p>
      </div>

      {/* Search filter */}
      <div className="relative mb-6 max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Filter sets…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="pl-9"
        />
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {[...Array(24)].map((_, i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Layers className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
            <p className="text-muted-foreground">
              {filter ? `No sets match "${filter}"` : 'No sets found in the database yet.'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <p className="mb-4 text-sm text-muted-foreground">
            {filtered.length} set{filtered.length !== 1 ? 's' : ''}
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {filtered.map((set) => (
              <Card
                key={set.code}
                className="group transition-colors hover:border-primary/50"
              >
                <CardContent className="flex items-center justify-between gap-3 py-4">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{set.name}</p>
                    <Badge variant="outline" className="mt-1 font-mono text-xs uppercase">
                      {set.code}
                    </Badge>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Link
                      href={`/search?q=${encodeURIComponent(`s:${set.code}`)}&tab=cards`}
                      className="flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-primary"
                      title={`Search cards in ${set.name}`}
                    >
                      <Search className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Cards</span>
                    </Link>
                    <a
                      href={`https://scryfall.com/sets/${set.code}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-primary"
                      title="View on Scryfall"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Scryfall</span>
                    </a>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
