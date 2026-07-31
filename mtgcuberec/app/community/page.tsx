'use client';

import { useState } from 'react';
import { trpc } from '@/lib/trpc/client';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MessageSquare, TrendingUp, Clock, Eye, ExternalLink, Grid3X3 } from 'lucide-react';

function TopicSkeleton() {
  return (
    <div className="flex items-start gap-3 border-b py-4 last:border-0">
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
    <div className="group flex items-start gap-3 border-b py-4 last:border-0">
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
          className="line-clamp-1 text-sm font-medium transition-colors hover:text-primary"
        >
          {topic.title}
        </a>
        {topic.teaser && (
          <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
            {stripHtml(topic.teaser.content)}
          </p>
        )}
        <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
          <span>by {topic.user.username}</span>
          <span>{timeAgo}</span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-3 text-xs text-muted-foreground">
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
      <Card className="h-full transition-shadow hover:shadow-md">
        <CardContent className="pb-4 pt-5">
          <div
            className="mb-3 flex h-9 w-9 items-center justify-center rounded-md text-lg text-white"
            style={{ backgroundColor: category.bgColor || '#3b82d4' }}
          >
            {category.icon ? (
              <i className={`fa fa-${category.icon}`} aria-hidden />
            ) : (
              <Grid3X3 className="h-4 w-4" />
            )}
          </div>
          <p className="line-clamp-1 text-sm font-medium">{category.name}</p>
          {category.description && (
            <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
              {category.description}
            </p>
          )}
          <div className="mt-3 flex gap-3 text-xs text-muted-foreground">
            <span>{category.topicCount} topics</span>
            <span>{category.postCount} posts</span>
          </div>
        </CardContent>
      </Card>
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
    <div className="container py-8">
      <div className="mb-8 flex items-start justify-between">
        <div>
          <h1 className="mb-2 text-3xl font-bold">Community</h1>
          <p className="text-muted-foreground">
            Discuss cubes, share ideas, and connect with other players
          </p>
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

      {/* Categories */}
      <section className="mb-8">
        <h2 className="mb-4 text-lg font-semibold">Categories</h2>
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
          <Card>
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              No categories found. Make sure <code>NODEBB_URL</code> and{' '}
              <code>NODEBB_API_TOKEN</code> are configured.
            </CardContent>
          </Card>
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
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Latest Topics</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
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
                <p className="py-8 text-center text-sm text-muted-foreground">No topics found.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Popular topics */}
        <TabsContent value="popular">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-base">Popular Topics</CardTitle>
              <div className="flex items-center gap-1">
                {(['daily', 'weekly', 'monthly'] as const).map((t) => (
                  <Button
                    key={t}
                    variant={popularTerm === t ? 'secondary' : 'ghost'}
                    size="sm"
                    className="h-7 px-2 text-xs capitalize"
                    onClick={() => setPopularTerm(t)}
                  >
                    {t}
                  </Button>
                ))}
              </div>
            </CardHeader>
            <CardContent className="pt-0">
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
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No popular topics found.
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
