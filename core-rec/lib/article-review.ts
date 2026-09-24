/**
 * OpenAI article quality review
 *
 * Uses GPT-4o to evaluate whether a submitted Learn article is:
 *  1. High quality (well written, clear, informative)
 *  2. Relevant to MTG cube drafting
 *  3. Not spam, promotional, or off-topic
 *
 * Returns a structured verdict with a score and actionable feedback.
 *
 * Falls back gracefully if OPENAI_API_KEY is not set — auto-approves
 * with a note so the site works without the key configured.
 */

import OpenAI from 'openai';

export interface ReviewVerdict {
  /** true = approved for publication */
  approved: boolean;
  /** 0–100 quality score */
  score: number;
  /** One-paragraph human-readable summary shown to the author */
  feedback: string;
  /** Internal reasoning (logged, not shown to user) */
  reasoning: string;
}

const SYSTEM_PROMPT = `You are a content editor for MTG Cube Rec, a platform dedicated to Magic: The Gathering cube draft design and strategy.

Your job is to review user-submitted articles for the Learn section and decide whether they should be published.

Evaluate the article on these criteria:
1. RELEVANCE: Is it about MTG cube drafting, cube design, card evaluation, archetype strategy, or the MTG cube community? Articles about unrelated topics should be rejected.
2. QUALITY: Is it well-written, informative, and substantive? Thin content, listicles with no explanation, or obvious filler should be scored lower.
3. AUTHENTICITY: Is this original content or spam? Reject promotional content, affiliate link dumps, or AI-generated fluff with no real insight.
4. ACCURACY: Does the content appear factually correct about MTG rules and concepts? Flag obvious errors.

Respond with a JSON object exactly matching this schema:
{
  "approved": boolean,
  "score": number (0-100),
  "feedback": "A 2-3 sentence message to show the author explaining the decision in a constructive tone.",
  "reasoning": "Internal 1-2 sentence reasoning for the decision."
}

Approve if score >= 65. Be fair but maintain quality standards.`;

export async function reviewArticle(
  title: string,
  content: string,
  category: string
): Promise<ReviewVerdict> {
  // Graceful fallback when no API key is configured
  if (!process.env.OPENAI_API_KEY) {
    console.warn('[article-review] OPENAI_API_KEY not set — auto-approving article');
    return {
      approved: true,
      score: 75,
      feedback:
        'Article approved. (AI review is not configured — set OPENAI_API_KEY to enable quality review.)',
      reasoning: 'No API key configured; falling back to auto-approve.',
    };
  }

  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

  // Truncate very long articles to keep token usage reasonable
  const MAX_CHARS = 6000;
  const truncated =
    content.length > MAX_CHARS
      ? content.slice(0, MAX_CHARS) + '\n\n[... article truncated for review ...]'
      : content;

  const userMessage = `Category: ${category}\nTitle: ${title}\n\nContent:\n${truncated}`;

  const completion = await client.chat.completions.create({
    model: 'gpt-4o',
    temperature: 0.2,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: userMessage },
    ],
  });

  const raw = completion.choices[0]?.message?.content ?? '{}';

  let parsed: Partial<ReviewVerdict>;
  try {
    parsed = JSON.parse(raw);
  } catch {
    console.error('[article-review] Failed to parse OpenAI response:', raw);
    // Fail open — don't block the author due to a parsing glitch
    return {
      approved: true,
      score: 70,
      feedback: 'Your article has been approved.',
      reasoning: 'JSON parse error in review response; defaulting to approval.',
    };
  }

  const score = Number(parsed.score ?? 70);
  const approved = score >= 65;

  return {
    approved,
    score,
    feedback:
      parsed.feedback ??
      (approved
        ? 'Great article! It has been approved and will appear in the Learn section.'
        : 'Your article needs some improvements before it can be published. Please review the feedback and resubmit.'),
    reasoning: parsed.reasoning ?? '',
  };
}
