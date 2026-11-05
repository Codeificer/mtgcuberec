/**
 * POST /api/feature-request/chat
 *
 * Given the conversation so far (messages array), asks OpenAI to:
 *  - Understand the user's feature request
 *  - Ask ONE targeted follow-up question to deepen understanding
 *  - Eventually signal that enough context has been gathered
 *
 * Body:   { messages: Array<{ role: 'user' | 'assistant', content: string }> }
 * Response: { reply: string, done: boolean }
 *
 * Falls back gracefully if OPENAI_API_KEY is not set.
 */

import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import OpenAI from 'openai';

const SYSTEM_PROMPT = `You are a product analyst for CubeRec — an MTG (Magic: The Gathering) cube-drafting recommendation platform.

Your job is to deeply understand feature requests from users so the development team can build exactly what they need.

RULES:
1. Ask ONE clear, focused follow-up question at a time. Never ask multiple questions in a single reply.
2. Each question should dig deeper into WHO, WHAT, WHY, or HOW for the feature.
3. After 3–5 exchanges (once you have a clear picture), end the conversation by:
   - Summarising what you've learned about the feature request
   - Setting "done": true in your response
4. Be warm, concise, and MTG-cube-savvy in tone.
5. You MUST respond ONLY with valid JSON in this exact shape:
   { "reply": "string", "done": false }
   or when finished:
   { "reply": "Here's what I've gathered: ...", "done": true }

Good follow-up angles to explore (pick the most relevant):
- WHO benefits from this feature (cube owner, drafter, spectator)?
- WHAT problem does it solve today without the feature?
- HOW would success look — what's the ideal outcome?
- WHERE in the app would this live?
- HOW OFTEN would they use it?`;

export async function POST(req: NextRequest) {
  try {
    const { messages } = await req.json();

    if (!Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json({ error: 'messages array is required.' }, { status: 400 });
    }

    const apiKey = process.env.OPENAI_API_KEY;

    if (!apiKey) {
      // Fallback: generate a simple canned follow-up so the UX still works
      const count = messages.filter((m: any) => m.role === 'assistant').length;
      const fallbacks = [
        '{ "reply": "Thanks! Who would benefit most from this feature — cube owners, drafters, or both?", "done": false }',
        '{ "reply": "Got it! What problem does this solve that you can\'t currently do in the app?", "done": false }',
        '{ "reply": "Helpful context. Where in CubeRec would you expect to find this feature?", "done": false }',
        `{ "reply": "Thanks for all the detail — I have a clear picture now. I'll pass this along to the team!", "done": true }`,
      ];
      const idx = Math.min(count, fallbacks.length - 1);
      const raw = fallbacks[idx] as string;
      return NextResponse.json(JSON.parse(raw));
    }

    const client = new OpenAI({ apiKey: apiKey as string });

    const completion = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      temperature: 0.4,
      max_tokens: 300,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        ...messages.map((m: any) => ({ role: m.role, content: m.content })),
      ],
    });

    const raw = completion.choices[0]?.message?.content ?? '{}';

    let parsed: { reply?: string; done?: boolean };
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = { reply: 'Thanks for sharing! Could you tell me more about who would benefit most from this feature?', done: false };
    }

    return NextResponse.json({
      reply: parsed.reply ?? '',
      done: parsed.done ?? false,
    });
  } catch (err) {
    console.error('Feature request chat error:', err);
    return NextResponse.json({ error: 'Failed to generate follow-up. Please try again.' }, { status: 500 });
  }
}
