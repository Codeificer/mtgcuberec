'use client';

import { useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Search, Layers, User, ExternalLink, Swords, MessageSquare } from 'lucide-react';
import { CubeGrid } from '@/components/cube-grid';
import { MTGCard } from '@/components/mtg-card';
import { UserAvatar } from '@/components/user-avatar';
import Link from 'next/link';

// ── User result card ────────────────────────────────────────────────────────

function UserResultCard({ user }: { user: any }) {
  return (
    <Link href={`/profile/${user.slug ?? user.id}`}>
      <div
        className="rounded-cr-lg border p-4 transition-[border-color] duration-200 flex items-center gap-4"
        style={{
          backgroundColor: 'var(--cr-surface)',
          borderColor: 'var(--cr-card-border)',
          boxShadow: 'var(--cr-card-shadow)',
        }}
        onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.borderColor = 'var(--cr-card-hover-border)')}
        onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.borderColor = 'var(--cr-card-border)')}
      >
        <UserAvatar
          user={{ id: user.id, name: user.name, image: user.image, slug: user.slug }}
          size="lg"
          linkToProfile={false}
        />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold" style={{ color: 'var(--cr-foreground)' }}>{user.name}</p>
          {user.slug && (
            <p className="truncate text-xs" style={{ color: 'var(--cr-foreground-muted)' }}>@{user.slug}</p>
          )}
          {user.bio && (
            <p className="mt-1 line-clamp-1 text-sm" style={{ color: 'var(--cr-foreground-muted)' }}>{user.bio}</p>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className="flex items-center gap-1 text-xs" style={{ color: 'var(--cr-foreground-muted)' }}>
            <Layers className="h-3 w-3" /> {user._count?.cubes ?? 0} cubes
          </span>
          <span className="flex items-center gap-1 text-xs" style={{ color: 'var(--cr-foreground-muted)' }}>
            <Swords className="h-3 w-3" /> {user._count?.draftSessions ?? 0} drafts
          </span>
        </div>
      </div>
    </Link>
  );
}

// ── Community tab — recent topics filtered client-side ──────────────────────

function CommunityResults({ query }: { query: string }) {
  const { data, isLoading } = trpc.nodebb.recentTopics.useQuery({ page: 1 });

  const forumUrl: string = (data as any)?.forumUrl ?? '';
  const allTopics: any[] = (data as any)?.topics ?? [];
  const q = query.toLowerCase();
  const topics = allTopics.filter(
    (t: any) =>
      t.title?.toLowerCase().includes(q) ||
      t.teaser?.content?.toLowerCase().includes(q) ||
      t.user?.username?.toLowerCase().includes(q)
  );

  if (isLoading)
    return (
      <div className="space-y-3">
        {[...Array(3)].map((_, i) => (
          <Skeleton key={i} className="h-20" />
        ))}
      </div>
    );

  if (!topics.length)
    return (
      <div
        className="rounded-cr-lg border p-12 text-center"
        style={{ borderColor: 'var(--cr-border)', backgroundColor: 'var(--cr-surface)' }}
      >
        <MessageSquare className="mx-auto mb-4 h-12 w-12" style={{ color: 'var(--cr-foreground-muted)' }} />
        <p style={{ color: 'var(--cr-foreground-muted)' }}>
          No recent community discussions match &quot;{query}&quot;
        </p>
        {forumUrl && (
          <Button asChild variant="outline" className="mt-4">
            <a href={forumUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="mr-2 h-4 w-4" />
              Browse the forum
            </a>
          </Button>
        )}
      </div>
    );

  return (
    <div className="space-y-3">
      {topics.map((topic: any) => (
        <div
          key={topic.tid}
          className="rounded-cr-lg border p-4"
          style={{ backgroundColor: 'var(--cr-surface)', borderColor: 'var(--cr-card-border)' }}
        >
          <div className="flex items-start gap-3">
            <MessageSquare className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--cr-foreground-muted)' }} />
            <div className="flex-1">
              <a
                href={`${forumUrl}/topic/${topic.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium hover:underline"
                style={{ color: 'var(--cr-foreground)' }}
              >
                {topic.title}
              </a>
              <div className="mt-1 flex items-center gap-3 text-xs" style={{ color: 'var(--cr-foreground-muted)' }}>
                <span>by {topic.user?.username}</span>
                <span>{topic.postcount} replies</span>
                <span>{topic.viewcount} views</span>
              </div>
            </div>
            <ExternalLink className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--cr-foreground-muted)' }} />
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Main ────────────────────────────────────────────────────────────────────

function SearchPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get('q') || '';
  const initialTab = searchParams.get('tab') || 'cubes';

  const [query, setQuery] = useState(initialQuery);
  const [activeTab, setActiveTab] = useState(initialTab);

  // Counts for tab labels
  const { data: cubeTotal } = trpc.cubes.search.useQuery(
    { query, page: 1, pageSize: 1, sortBy: 'updatedAt', sortOrder: 'desc' },
    { enabled: query.length > 0 }
  );
  const { data: cards } = trpc.cards.search.useQuery(
    { query, page: 1, pageSize: 20 },
    { enabled: query.length > 0 }
  );
  const { data: usersData, isLoading: usersLoading } = trpc.users.search.useQuery(
    { query, page: 1, pageSize: 24 },
    { enabled: query.length > 0 }
  );

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (query.trim()) router.push(`/search?q=${encodeURIComponent(query)}&tab=${activeTab}`);
  }

  return (
    <div
      className="min-h-screen"
      style={{ backgroundColor: 'var(--cr-background)' }}
    >
      {/* Page header */}
      <div
        className="border-b"
        style={{ backgroundColor: 'var(--cr-background-subtle)', borderColor: 'var(--cr-border)' }}
      >
        <div className="mx-auto max-w-[var(--cr-content-max-width)] px-[var(--cr-page-padding)] py-8">
          <h1 className="mb-4 text-2xl font-bold" style={{ color: 'var(--cr-foreground)' }}>
            Search
          </h1>
          <form onSubmit={handleSearch} className="flex gap-2">
            <div className="relative flex-1">
              <Search
                className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: 'var(--cr-foreground-muted)' }}
              />
              <Input
                type="search"
                placeholder="Search cubes, users, community…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <Button type="submit">Search</Button>
          </form>
        </div>
      </div>

      <div className="mx-auto max-w-[var(--cr-content-max-width)] px-[var(--cr-page-padding)] py-8">
      {query.length === 0 ? (
        <div
          className="rounded-cr-lg border p-12 text-center"
          style={{ borderColor: 'var(--cr-border)', backgroundColor: 'var(--cr-surface)' }}
        >
          <Search className="mx-auto mb-4 h-12 w-12" style={{ color: 'var(--cr-foreground-muted)' }} />
          <p style={{ color: 'var(--cr-foreground-muted)' }}>
            Enter a search term to find cubes, users, cards, and community discussions
          </p>
        </div>
      ) : (
        <Tabs
          value={activeTab}
          onValueChange={(t) => {
            setActiveTab(t);
            router.replace(`/search?q=${encodeURIComponent(query)}&tab=${t}`);
          }}
          className="space-y-6"
        >
          <TabsList className="flex-wrap">
            <TabsTrigger value="cubes">
              <Layers className="mr-2 h-4 w-4" />
              Cubes
              {cubeTotal?.total != null && (
                <Badge variant="secondary" className="ml-2 text-xs">
                  {cubeTotal.total}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="users">
              <User className="mr-2 h-4 w-4" />
              Users
              {usersData?.total != null && (
                <Badge variant="secondary" className="ml-2 text-xs">
                  {usersData.total}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="cards">
              <ExternalLink className="mr-2 h-4 w-4" />
              Cards
              {cards?.total != null && (
                <Badge variant="secondary" className="ml-2 text-xs">
                  {cards.total}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="community">
              <MessageSquare className="mr-2 h-4 w-4" />
              Community
            </TabsTrigger>
          </TabsList>

          {/* Cubes tab */}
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

          {/* Users tab */}
          <TabsContent value="users">
            {usersLoading ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {[...Array(6)].map((_, i) => (
                  <Skeleton key={i} className="h-20" />
                ))}
              </div>
            ) : usersData && usersData.items.length > 0 ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {usersData.items.map((user: any) => (
                  <UserResultCard key={user.id} user={user} />
                ))}
              </div>
            ) : (
              <div
                className="rounded-cr-lg border p-12 text-center"
                style={{ borderColor: 'var(--cr-border)', backgroundColor: 'var(--cr-surface)' }}
              >
                <User className="mx-auto mb-4 h-12 w-12" style={{ color: 'var(--cr-foreground-muted)' }} />
                <p style={{ color: 'var(--cr-foreground-muted)' }}>No users found for &quot;{query}&quot;</p>
                <Button asChild variant="outline" className="mt-4">
                  <Link href="/users">Browse all members</Link>
                </Button>
              </div>
            )}
          </TabsContent>

          {/* Cards tab */}
          <TabsContent value="cards">
            {!cards ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                {[...Array(12)].map((_, i) => (
                  <Skeleton key={i} className="aspect-[5/7] w-full rounded-lg" />
                ))}
              </div>
            ) : cards.items.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                {cards.items.map((card: any) => (
                  <a
                    key={card.scryfallId ?? card.id}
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
            ) : (
              <div
                className="rounded-cr-lg border p-12 text-center"
                style={{ borderColor: 'var(--cr-border)', backgroundColor: 'var(--cr-surface)' }}
              >
                <p style={{ color: 'var(--cr-foreground-muted)' }}>No cards found for &quot;{query}&quot;</p>
              </div>
            )}
          </TabsContent>

          {/* Community tab */}
          <TabsContent value="community">
            <CommunityResults query={query} />
          </TabsContent>
        </Tabs>
      )}
      </div>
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
