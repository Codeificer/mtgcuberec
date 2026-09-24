/**
 * GET  /api/learn/articles/[slug]  — fetch a single article by slug (includes draft)
 * PUT  /api/learn/articles/[slug]  — update article content (owner only)
 */
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/server/auth';
import { getArticleBySlug, updateArticle, type ArticleCategory } from '@/lib/strapi';

export async function GET(_req: NextRequest, { params }: { params: { slug: string } }) {
  try {
    const article = await getArticleBySlug(params.slug);
    if (!article) {
      return NextResponse.json({ error: 'Article not found' }, { status: 404 });
    }
    return NextResponse.json({ article });
  } catch (err) {
    console.error('[learn/articles GET]', err);
    return NextResponse.json({ error: 'Failed to fetch article' }, { status: 502 });
  }
}

export async function PUT(req: NextRequest, { params }: { params: { slug: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Fetch to check ownership
  const existing = await getArticleBySlug(params.slug);
  if (!existing) {
    return NextResponse.json({ error: 'Article not found' }, { status: 404 });
  }
  if (existing.authorId !== session.user.id) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  let body: {
    title?: string;
    summary?: string;
    category?: string;
    content?: string;
    coverImageId?: number;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  try {
    const updated = await updateArticle(existing.documentId, {
      title: body.title,
      summary: body.summary,
      category: body.category as ArticleCategory | undefined,
      content: body.content,
      coverImageId: body.coverImageId,
    });
    return NextResponse.json({ article: updated });
  } catch (err) {
    console.error('[learn/articles PUT]', err);
    return NextResponse.json({ error: 'Failed to update article' }, { status: 502 });
  }
}
