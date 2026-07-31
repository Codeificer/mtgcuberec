/**
 * POST /api/learn/articles
 * Create a new draft article in Strapi.
 */
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/server/auth';
import { createArticle, type ArticleCategory } from '@/lib/strapi';

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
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

  if (!body.title || !body.content || !body.category) {
    return NextResponse.json(
      { error: 'title, content, and category are required' },
      { status: 400 }
    );
  }

  try {
    const article = await createArticle({
      title: body.title,
      summary: body.summary,
      category: body.category as ArticleCategory,
      content: body.content,
      author: session.user.name ?? 'Anonymous',
      authorId: session.user.id,
      coverImageId: body.coverImageId,
    });

    return NextResponse.json({ documentId: article.documentId, slug: article.slug });
  } catch (err) {
    console.error('[learn/articles POST]', err);
    return NextResponse.json(
      { error: 'Failed to create article. Is Strapi running?' },
      { status: 502 }
    );
  }
}
