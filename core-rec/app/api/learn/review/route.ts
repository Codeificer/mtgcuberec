/**
 * POST /api/learn/review
 *
 * Submits a Strapi article for AI quality review.
 * - Verifies the caller is authenticated and owns the article
 * - Calls OpenAI GPT-4o to score quality and relevance
 * - On approval:  sets reviewStatus=approved and publishes via Strapi
 * - On rejection: sets reviewStatus=rejected and returns feedback
 *
 * Body: { documentId: string }
 * Response: { approved, score, feedback }
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/server/auth';
import { getArticleById, setReviewResult } from '@/lib/strapi';
import { reviewArticle } from '@/lib/article-review';

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: { documentId?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { documentId } = body;
  if (!documentId) {
    return NextResponse.json({ error: 'documentId is required' }, { status: 400 });
  }

  // Fetch article and verify ownership
  const article = await getArticleById(documentId);
  if (!article) {
    return NextResponse.json({ error: 'Article not found' }, { status: 404 });
  }

  if (article.authorId !== session.user.id) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  if (article.reviewStatus === 'approved') {
    return NextResponse.json({ error: 'Article is already published.' }, { status: 400 });
  }

  // Short-circuit when review is disabled
  if (process.env.LEARN_REVIEW_ENABLED === 'false') {
    try {
      await setReviewResult(
        documentId,
        'approved',
        'Review service is disabled — article auto-approved.'
      );
    } catch (err) {
      console.error('[learn/review] Strapi update error:', err);
      return NextResponse.json({ error: 'Failed to publish article.' }, { status: 502 });
    }
    return NextResponse.json({
      approved: true,
      score: 100,
      feedback: 'Article published. (AI review is currently disabled.)',
    });
  }

  // Run AI review
  let verdict;
  try {
    verdict = await reviewArticle(article.title, article.content, article.category);
  } catch (err) {
    console.error('[learn/review] OpenAI error:', err);
    return NextResponse.json(
      { error: 'Review service unavailable. Please try again later.' },
      { status: 503 }
    );
  }

  // Persist result to Strapi (and publish if approved)
  try {
    await setReviewResult(documentId, verdict.approved ? 'approved' : 'rejected', verdict.feedback);
  } catch (err) {
    console.error('[learn/review] Strapi update error:', err);
    return NextResponse.json(
      { error: 'Failed to save review result. Please try again.' },
      { status: 502 }
    );
  }

  return NextResponse.json({
    approved: verdict.approved,
    score: verdict.score,
    feedback: verdict.feedback,
  });
}
