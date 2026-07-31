'use client';

import { useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Search, Layers, User, ExternalLink } from 'lucide-react';
import { CubeGrid } from '@/components/cube-grid';

function SearchPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get('q') || '';
  const [query, setQuery] = useState(initialQuery);

  const { data: cards, isLoading: cardsLoading } = trpc.cards.search.useQuery(
    { query, page: 1, pageSize: 20 },
    { enabled: query.length > 0 }
  );

  // Small query just to get the cube count for the tab label
  const { data: cubeTotal } = trpc.cubes.search.useQuery(
    { query, page: 1, pageSize: 1, sortBy: 'updatedAt', sortOrder: 'desc' },
    { enabled: query.length > 0 }
  );

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (query.trim()) router.push(`/search?q=${encodeURIComponent(query)}`);
  }

  return (
    <div className="container py-8">
      <div className="mb-8">
        <h1 className="mb-4 text-3xl font-bold">Search</h1>
        <form onSubmit={handleSearch} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search cubes, cards, users..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <Button type="submit">Search</Button>
        </form>
      </div>

      {query.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Search className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
            <p className="text-muted-foreground">
              Enter a search term to find cubes, cards, and users
            </p>
          </CardContent>
        </Card>
      ) : (
        <Tabs defaultValue="cubes" className="space-y-6">
          <TabsList>
            <TabsTrigger value="cubes">
              <Layers className="mr-2 h-4 w-4" />
              Cubes ({cubeTotal?.total ?? 0})
            </TabsTrigger>
            <TabsTrigger value="cards">
              <ExternalLink className="mr-2 h-4 w-4" />
              Cards ({cards?.total ?? 0})
            </TabsTrigger>
            <TabsTrigger value="users">
              <User className="mr-2 h-4 w-4" />
              Users
            </TabsTrigger>
          </TabsList>

          {/* Cubes tab — CubeGrid pre-seeded with the search query */}
          <TabsContent value="cubes">
            <CubeGrid
              key={query}
              defaultSearch={query}
              showSearch
              showFilters
              showViewToggle
              emptyMessage="No cubes found for this search."
            />
          </TabsContent>

          {/* Cards tab */}
          <TabsContent value="cards">
            {cardsLoading ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {[...Array(6)].map((_, i) => (
                  <Skeleton key={i} className="h-48" />
                ))}
              </div>
            ) : cards && cards.items.length > 0 ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {cards.items.map((card: any) => (
                  <Card key={card.id} className="transition-shadow hover:shadow-lg">
                    <CardHeader>
                      <CardTitle className="line-clamp-1 text-lg">{card.name}</CardTitle>
                      <CardDescription className="line-clamp-1">{card.type}</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Mana Cost:</span>
                        <span>{card.manaCost || 'N/A'}</span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Set:</span>
                        <span>{card.set?.toUpperCase()}</span>
                      </div>
                      <Button asChild variant="outline" size="sm" className="w-full">
                        <a
                          href={`https://scryfall.com/card/${card.set}/${card.collectorNumber}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <ExternalLink className="mr-2 h-4 w-4" />
                          View on Scryfall
                        </a>
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <Card>
                <CardContent className="py-12 text-center">
                  <p className="text-muted-foreground">No cards found</p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Users tab */}
          <TabsContent value="users">
            <Card>
              <CardContent className="py-12 text-center">
                <User className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
                <p className="mb-2 text-muted-foreground">User search coming soon</p>
                <p className="text-sm text-muted-foreground">
                  This will allow you to search for other cube designers
                </p>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}

export default function GlobalSearchPage() {
  return (
    <Suspense>
      <SearchPageInner />
    </Suspense>
  );
}
