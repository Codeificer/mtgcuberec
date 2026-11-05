import { notFound } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/server/auth';
import { getArticleBySlug } from '@/lib/strapi';
import { MarkdownContent } from '@/components/markdown-editor';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ArrowLeft, Pencil, Clock, User } from 'lucide-react';

const CATEGORY_LABELS: Record<string, string> = {
  basics: 'Basics',
  strategy: 'Strategy',
  deckbuilding: 'Deckbuilding',
  community: 'Community',
  other: 'Other',
};

export default async function ArticlePage({ params }: { params: { slug: string } }) {
  const [article, session] = await Promise.all([
    getArticleBySlug(params.slug),
    getServerSession(authOptions),
  ]);

  if (!article) notFound();

  const isOwner = session?.user?.id === article.authorId;

  return (
    <div className="container max-w-3xl py-10">
      {/* Back link */}
      <Link
        href="/learn"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Learn
      </Link>

      {/* Cover image */}
      {article.coverImage && (
        <div className="relative mb-8 h-72 w-full overflow-hidden rounded-xl">
          <Image
            src={article.coverImage.formats?.medium?.url ?? article.coverImage.url}
            alt={article.coverImage.alternativeText ?? article.title}
            fill
            sizes="(min-width: 768px) 768px, 100vw"
            className="object-cover"
            priority
          />
        </div>
      )}

      {/* Meta */}
      <div className="mb-6">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Badge variant="secondary">{CATEGORY_LABELS[article.category] ?? article.category}</Badge>
        </div>
        <h1 className="mb-4 text-4xl font-bold leading-tight">{article.title}</h1>
        {article.summary && <p className="mb-4 text-lg text-muted-foreground">{article.summary}</p>}
        <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <User className="h-4 w-4" />
            {article.author}
          </span>
          <span className="flex items-center gap-1.5">
            <Clock className="h-4 w-4" />
            {new Date(article.publishedAt ?? article.createdAt).toLocaleDateString('en-US', {
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })}
          </span>
          {isOwner && (
            <Button asChild variant="outline" size="sm" className="ml-auto">
              <Link href={`/learn/${params.slug}/edit`}>
                <Pencil className="mr-1.5 h-3.5 w-3.5" />
                Edit article
              </Link>
            </Button>
          )}
        </div>
      </div>

      <Separator className="mb-8" />

      {/* Article body */}
      <MarkdownContent value={article.content} className="text-base leading-relaxed" />
    </div>
  );
}

export const dynamic = 'force-dynamic';
