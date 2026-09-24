'use client';

import { useState } from 'react';
import { trpc } from '@/lib/trpc/client';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MessageSquare, TrendingUp, Clock, Eye, ExternalLink, Grid3X3, Users } from 'lucide-react';

function TopicSkeleton() {
  return (
    <div
      className="flex items-start gap-3 py-4"
      style={{ borderBottom: '1px solid var(--cr-border)' }}
    >
      <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-3 w-1/3" />
      </div>
      <Skeleton className="h-4 w-12 shrink-0" />
    </div>
  );
}

function TopicRow({
  topic,
  forumUrl,
}: {
  topic: {
    tid: number;
    title: string;
    slug: string;
    postcount: number;
    viewcount: number;
    timestamp: number;
    lastposttime: number;
    user: { username: string; picture?: string };
    teaser?: { content: string; user: { username: string; picture?: string } };
  };
  forumUrl: string;
}) {
  const topicUrl = `${forumUrl}/topic/${topic.slug}`;
  const timeAgo = formatTimeAgo(topic.lastposttime);

  return (
    <div
      className="group flex items-start gap-3 py-4"
      style={{ borderBottom: '1px solid var(--cr-border)' }}
    >
      <Avatar className="h-9 w-9 shrink-0">
        <AvatarImage
          src={topic.user.picture ? resolveAvatar(forumUrl, topic.user.picture) : undefined}
        />
        <AvatarFallback className="text-xs">
          {topic.user.username.charAt(0).toUpperCase()}
        </AvatarFallback>
      </Avatar>

      <div className="min-w-0 flex-1">
        <a
          href={topicUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="line-clamp-1 text-sm font-medium transition-colors"
          style={{ color: 'var(--cr-foreground)' }}
          onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.color = 'var(--cr-primary)')}
          onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.color = 'var(--cr-foreground)')}
        >
          {topic.title}
        </a>
        {topic.teaser && (
          <p className="mt-0.5 line-clamp-1 text-xs" style={{ color: 'var(--cr-foreground-muted)' }}>
            {stripHtml(topic.teaser.content)}
          </p>
        )}
        <div className="mt-1 flex items-center gap-3 text-xs" style={{ color: 'var(--cr-foreground-muted)' }}>
          <span>by {topic.user.username}</span>
          <span>{timeAgo}</span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-3 text-xs" style={{ color: 'var(--cr-foreground-muted)' }}>
        <span className="flex items-center gap-1">
          <MessageSquare className="h-3 w-3" />
          {topic.postcount}
        </span>
        <span className="flex items-center gap-1">
          <Eye className="h-3 w-3" />
          {topic.viewcount}
        </span>
        <a
          href={topicUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="opacity-0 transition-opacity group-hover:opacity-100"
          aria-label="Open in forum"
        >
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
}

function CategoryCard({
  category,
  forumUrl,
}: {
  category: {
    cid: number;
    name: string;
    slug: string;
    description: string;
    topicCount: number;
    postCount: number;
    bgColor: string;
    icon: string;
  };
  forumUrl: string;
}) {
  return (
    <a href={`${forumUrl}/category/${category.slug}`} target="_blank" rel="noopener noreferrer">
      <div
        className="h-full rounded-cr-lg border p-5 transition-[border-color,box-shadow] duration-200"
        style={{
          backgroundColor: 'var(--cr-surface)',
          borderColor: 'var(--cr-card-border)',
          boxShadow: 'var(--cr-card-shadow)',
        }}
      >
        <div
          className="mb-3 flex h-9 w-9 items-center justify-center rounded-cr-md text-lg text-white"
          style={{ backgroundColor: category.bgColor || 'var(--cr-primary)' }}
        >
          {category.icon ? (
            <i className={`fa fa-${category.icon}`} aria-hidden />
          ) : (
            <Grid3X3 className="h-4 w-4" />
          )}
        </div>
        <p className="line-clamp-1 text-sm font-medium" style={{ color: 'var(--cr-foreground)' }}>
          {category.name}
        </p>
        {category.description && (
          <p className="mt-1 line-clamp-2 text-xs" style={{ color: 'var(--cr-foreground-muted)' }}>
            {category.description}
          </p>
        )}
        <div className="mt-3 flex gap-3 text-xs" style={{ color: 'var(--cr-foreground-muted)' }}>
          <span>{category.topicCount} topics</span>
          <span>{category.postCount} posts</span>
        </div>
      </div>
    </a>
  );
}

// ---------------------------------------------------------------------------
// Utility helpers
// ---------------------------------------------------------------------------

function stripHtml(html: string) {
  return html.replace(/<[^>]*>/g, '').trim();
}

function resolveAvatar(base: string, picture: string) {
  if (picture.startsWith('http')) return picture;
  return `${base}${picture}`;
}

function formatTimeAgo(timestamp: number): string {
  // NodeBB timestamps are in milliseconds
  const ms = Date.now() - timestamp;
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString();
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function CommunityPage() {
  const forumUrl = process.env.NEXT_PUBLIC_NODEBB_URL ?? '';

  const [popularTerm, setPopularTerm] = useState<'daily' | 'weekly' | 'monthly'>('weekly');

  const { data: categories, isLoading: categoriesLoading } = trpc.nodebb.categories.useQuery();

  const { data: recentTopics, isLoading: recentLoading } = trpc.nodebb.recentTopics.useQuery({
    page: 1,
  });

  const { data: popularTopics, isLoading: popularLoading } = trpc.nodebb.popularTopics.useQuery({
    term: popularTerm,
  });

  return (
    <div className="min-h-screen" style={{ backgroundColor: 'var(--cr-background)' }}>
      {/* Page header */}
      <div className="border-b" style={{ backgroundColor: 'var(--cr-background-subtle)', borderColor: 'var(--cr-border)' }}>
        <div className="mx-auto max-w-[var(--cr-content-max-width)] px-[var(--cr-page-padding)] py-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div
                className="flex h-10 w-10 items-center justify-center rounded-cr-md"
                style={{ backgroundColor: 'var(--cr-primary-subtle)', color: 'var(--cr-primary)' }}
              >
                <Users className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-2xl font-bold leading-tight" style={{ color: 'var(--cr-foreground)' }}>
                  Community
                </h1>
                <p className="text-sm" style={{ color: 'var(--cr-foreground-muted)' }}>
                  Discuss cubes, share ideas, and connect with other players
                </p>
              </div>
            </div>
            {forumUrl && (
              <Button asChild variant="outline" size="sm">
                <a href={forumUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="mr-2 h-4 w-4" />
                  Open Forum
                </a>
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-[var(--cr-content-max-width)] px-[var(--cr-page-padding)] py-8 space-y-8">
        {/* Categories */}
        <section>
          <h2 className="mb-4 text-lg font-semibold" style={{ color: 'var(--cr-foreground)' }}>
            Categories
          </h2>
          {categoriesLoading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[...Array(6)].map((_, i) => (
                <Skeleton key={i} className="h-28" />
              ))}
            </div>
          ) : categories && categories.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((cat) => (
                <CategoryCard key={cat.cid} category={cat} forumUrl={forumUrl} />
              ))}
            </div>
          ) : (
            <div
              className="rounded-cr-lg border p-8 text-center text-sm"
              style={{ borderColor: 'var(--cr-border)', backgroundColor: 'var(--cr-surface)', color: 'var(--cr-foreground-muted)' }}
            >
              No categories found. Make sure <code>NODEBB_URL</code> and{' '}
              <code>NODEBB_API_TOKEN</code> are configured.
            </div>
          )}
        </section>

        {/* Topics feed */}
        <Tabs defaultValue="recent" className="space-y-4">
          <TabsList>
            <TabsTrigger value="recent">
              <Clock className="mr-2 h-4 w-4" />
              Recent
            </TabsTrigger>
            <TabsTrigger value="popular">
              <TrendingUp className="mr-2 h-4 w-4" />
              Popular
            </TabsTrigger>
          </TabsList>

          {/* Recent topics */}
          <TabsContent value="recent">
            <div
              className="rounded-cr-lg border"
              style={{ backgroundColor: 'var(--cr-surface)', borderColor: 'var(--cr-card-border)' }}
            >
              <div className="border-b px-5 py-4" style={{ borderColor: 'var(--cr-border)' }}>
                <h3 className="text-sm font-semibold" style={{ color: 'var(--cr-foreground)' }}>
                  Latest Topics
                </h3>
              </div>
              <div className="px-5">
                {recentLoading ? (
                  <div>
                    {[...Array(8)].map((_, i) => (
                      <TopicSkeleton key={i} />
                    ))}
                  </div>
                ) : recentTopics && recentTopics.length > 0 ? (
                  <div>
                    {recentTopics.map((topic) => (
                      <TopicRow key={topic.tid} topic={topic} forumUrl={forumUrl} />
                    ))}
                  </div>
                ) : (
                  <p className="py-8 text-center text-sm" style={{ color: 'var(--cr-foreground-muted)' }}>
                    No topics found.
                  </p>
                )}
              </div>
            </div>
          </TabsContent>

          {/* Popular topics */}
          <TabsContent value="popular">
            <div
              className="rounded-cr-lg border"
              style={{ backgroundColor: 'var(--cr-surface)', borderColor: 'var(--cr-card-border)' }}
            >
              <div className="flex flex-wrap items-center justify-between border-b px-5 py-4" style={{ borderColor: 'var(--cr-border)' }}>
                <h3 className="text-sm font-semibold" style={{ color: 'var(--cr-foreground)' }}>
                  Popular Topics
                </h3>
                <div className="flex items-center gap-1">
                  {(['daily', 'weekly', 'monthly'] as const).map((t) => (
                    <button
                      key={t}
                      className="rounded-cr-sm px-2.5 py-1 text-xs font-medium capitalize transition-colors"
                      style={{
                        backgroundColor: popularTerm === t ? 'var(--cr-primary-subtle)' : 'transparent',
                        color: popularTerm === t ? 'var(--cr-primary)' : 'var(--cr-foreground-muted)',
                      }}
                      onClick={() => setPopularTerm(t)}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              <div className="px-5">
                {popularLoading ? (
                  <div>
                    {[...Array(8)].map((_, i) => (
                      <TopicSkeleton key={i} />
                    ))}
                  </div>
                ) : popularTopics && popularTopics.length > 0 ? (
                  <div>
                    {popularTopics.map((topic) => (
                      <TopicRow key={topic.tid} topic={topic} forumUrl={forumUrl} />
                    ))}
                  </div>
                ) : (
                  <p className="py-8 text-center text-sm" style={{ color: 'var(--cr-foreground-muted)' }}>
                    No popular topics found.
                  </p>
                )}
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
