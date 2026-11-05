import Link from 'next/link';
import Image from 'next/image';
import { getPublishedArticles, type ArticleCategory } from '@/lib/strapi';
import { getSlotAds } from '@/lib/get-slot-ads';
import { AdSlot } from '@/components/ad-slot';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { BookOpen, Clock, PenLine } from 'lucide-react';

const CATEGORY_LABELS: Record<ArticleCategory, string> = {
  basics: 'Basics',
  strategy: 'Strategy',
  deckbuilding: 'Deckbuilding',
  community: 'Community',
  other: 'Other',
};

const CATEGORY_COLORS: Record<ArticleCategory, string> = {
  basics: 'bg-blue-100 text-blue-800',
  strategy: 'bg-purple-100 text-purple-800',
  deckbuilding: 'bg-green-100 text-green-800',
  community: 'bg-orange-100 text-orange-800',
  other: 'bg-gray-100 text-gray-800',
};

interface SearchParams {
  category?: string;
  page?: string;
}

export default async function LearnPage({ searchParams }: { searchParams: SearchParams }) {
  const category = searchParams.category as ArticleCategory | undefined;
  const page = Number(searchParams.page ?? 1);

  let articles: Awaited<ReturnType<typeof getPublishedArticles>>['articles'] = [];
  let pageCount = 1;
  let strapiError = false;

  const [learnSidebarAds] = await Promise.all([
    getSlotAds('learn_sidebar'),
    getPublishedArticles({ page, pageSize: 12, category })
      .then((r) => { articles = r.articles; pageCount = r.pageCount; })
      .catch(() => { strapiError = true; }),
  ]);

  return (
    <div className="container max-w-5xl py-10">
      {/* Header */}
      <div className="mb-8 flex items-start justify-between">
        <div>
          <h1 className="mb-2 flex items-center gap-3 text-4xl font-bold">
            <BookOpen className="h-8 w-8" />
            Learn
          </h1>
          <p className="text-muted-foreground">
            Community-written articles on cube design, strategy, and deckbuilding.
          </p>
        </div>
        <Button asChild>
          <Link href="/learn/new">
            <PenLine className="mr-2 h-4 w-4" />
            Write Article
          </Link>
        </Button>
      </div>

      {/* Learn sidebar / banner ad slot */}
      <AdSlot
        slotKey="learn_sidebar"
        initialAds={learnSidebarAds}
        className="mb-8"
        adClassName="overflow-hidden rounded-lg"
      />

      {/* Category filter */}
      <div className="mb-8 flex flex-wrap gap-2">
        <Link href="/learn">
          <Badge variant={!category ? 'default' : 'outline'} className="cursor-pointer">
            All
          </Badge>
        </Link>
        {(Object.keys(CATEGORY_LABELS) as ArticleCategory[]).map((cat) => (
          <Link key={cat} href={`/learn?category=${cat}`}>
            <Badge variant={category === cat ? 'default' : 'outline'} className="cursor-pointer">
              {CATEGORY_LABELS[cat]}
            </Badge>
          </Link>
        ))}
      </div>

      {/* Strapi unreachable */}
      {strapiError && (
        <Card className="mb-6 border-yellow-200 bg-yellow-50">
          <CardContent className="pb-4 pt-4">
            <p className="text-sm text-yellow-800">
              The Learn section is temporarily unavailable. Please check back shortly.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Article grid */}
      {!strapiError && articles.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <BookOpen className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
            <p className="mb-4 text-muted-foreground">
              {category
                ? `No articles in ${CATEGORY_LABELS[category as ArticleCategory] ?? category} yet.`
                : 'No articles published yet. Be the first to contribute!'}
            </p>
            <Button asChild size="sm">
              <Link href="/learn/new">Write the first article</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {articles.map((article) => (
            <Link key={article.id} href={`/learn/${article.slug}`} className="group">
              <Card className="flex h-full flex-col transition-shadow hover:shadow-md">
                {article.coverImage && (
                  <div className="relative h-40 w-full overflow-hidden rounded-t-lg">
                    <Image
                      src={article.coverImage.formats?.small?.url ?? article.coverImage.url}
                      alt={article.coverImage.alternativeText ?? article.title}
                      fill
                      sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
                      className="object-cover"
                    />
                  </div>
                )}
                <CardHeader className="pb-2">
                  <div className="mb-1 flex items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        CATEGORY_COLORS[article.category] ?? CATEGORY_COLORS.other
                      }`}
                    >
                      {CATEGORY_LABELS[article.category] ?? article.category}
                    </span>
                  </div>
                  <CardTitle className="line-clamp-2 text-base transition-colors group-hover:text-primary">
                    {article.title}
                  </CardTitle>
                  <CardDescription className="line-clamp-2">
                    {article.summary ?? ''}
                  </CardDescription>
                </CardHeader>
                <CardContent className="mt-auto pt-0">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>by {article.author}</span>
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {new Date(article.publishedAt ?? article.createdAt).toLocaleDateString(
                        'en-US',
                        { month: 'short', day: 'numeric', year: 'numeric' }
                      )}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}

      {/* Pagination */}
      {pageCount > 1 && (
        <div className="mt-10 flex justify-center gap-2">
          {Array.from({ length: pageCount }, (_, i) => i + 1).map((p) => (
            <Link key={p} href={`/learn?page=${p}${category ? `&category=${category}` : ''}`}>
              <Button variant={p === page ? 'default' : 'outline'} size="sm">
                {p}
              </Button>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export const dynamic = 'force-dynamic';
