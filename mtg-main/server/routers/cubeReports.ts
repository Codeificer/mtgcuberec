import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import { createTRPCRouter, protectedProcedure, adminProcedure } from '@/server/trpc';
import { cache, cacheKeys } from '@/lib/redis';
import { sendEmail } from '@/lib/plunk';

// ─── AI report assessment ─────────────────────────────────────────────────────

/**
 * Uses OpenAI Chat Completions to decide whether a cube report is valid.
 * Returns { verdict: 'valid'|'invalid', confidence: 0-1, reason: string }.
 * Falls back gracefully when OPENAI_API_KEY is absent.
 */
async function assessReportWithAI(params: {
  cubeName: string;
  cubeDescription: string | null;
  reportReason: string;
}): Promise<{ verdict: 'valid' | 'invalid'; confidence: number; reason: string }> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    // No AI key — treat as potentially valid so a human reviews it
    return { verdict: 'valid', confidence: 0.5, reason: 'AI assessment unavailable; flagged for manual review.' };
  }

  const systemPrompt = `You are a content moderation assistant for an MTG (Magic: The Gathering) cube-building website.
Your job is to determine whether a user's report about a cube is valid — i.e., whether the cube genuinely violates site policies such as: hate speech, offensive names/descriptions, illegal content, sexual content, violent threats, spam, or scam links.

Legitimate MTG cube names and descriptions may include fantasy violence, dark themes, and mature-but-appropriate card names — these are NOT violations.

Respond with a JSON object with exactly these keys:
- verdict: "valid" or "invalid"
- confidence: a number from 0 to 1
- reason: a concise one-sentence explanation`;

  const userMessage = `Cube name: "${params.cubeName}"
Cube description: "${params.cubeDescription ?? '(none)'}"
Report reason: "${params.reportReason}"`;

  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage },
        ],
        temperature: 0,
        response_format: { type: 'json_object' },
      }),
    });

    if (!res.ok) {
      console.error('[cubeReports] OpenAI error', res.status);
      return { verdict: 'valid', confidence: 0.5, reason: 'AI assessment failed; flagged for manual review.' };
    }

    const data = await res.json() as { choices: { message: { content: string } }[] };
    const content = data.choices[0]?.message?.content ?? '{}';
    const parsed = JSON.parse(content) as { verdict?: string; confidence?: number; reason?: string };

    return {
      verdict: parsed.verdict === 'invalid' ? 'invalid' : 'valid',
      confidence: typeof parsed.confidence === 'number' ? Math.max(0, Math.min(1, parsed.confidence)) : 0.5,
      reason: typeof parsed.reason === 'string' ? parsed.reason : 'No reason provided.',
    };
  } catch (err) {
    console.error('[cubeReports] AI assessment error', err);
    return { verdict: 'valid', confidence: 0.5, reason: 'AI assessment failed; flagged for manual review.' };
  }
}

// ─── Router ───────────────────────────────────────────────────────────────────

export const cubeReportsRouter = createTRPCRouter({

  /**
   * Submit a report for a cube.
   * - Prevents the cube owner from reporting their own cube.
   * - Prevents duplicate reports from the same user.
   * - Runs AI assessment; auto-hides cube when verdict is 'valid' with confidence >= 0.85.
   * - Sends admin notification email.
   */
  submit: protectedProcedure
    .input(z.object({
      cubeId: z.string(),
      reason: z.string().min(10, 'Please provide at least 10 characters.').max(1000),
    }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      const cube = await ctx.db.cube.findUnique({
        where: { id: input.cubeId },
        select: { id: true, name: true, description: true, ownerId: true, moderationHidden: true, slug: true },
      });
      if (!cube) throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found.' });
      if (cube.ownerId === userId) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'You cannot report your own cube.' });
      }

      // Prevent duplicate reports
      const existing = await ctx.db.cubeReport.findFirst({
        where: { cubeId: input.cubeId, reporterId: userId },
        select: { id: true },
      });
      if (existing) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'You have already reported this cube.' });
      }

      // Run AI assessment
      const ai = await assessReportWithAI({
        cubeName: cube.name,
        cubeDescription: cube.description,
        reportReason: input.reason,
      });

      // Auto-hide if AI is highly confident the complaint is valid
      const shouldAutoHide = ai.verdict === 'valid' && ai.confidence >= 0.85 && !cube.moderationHidden;

      const report = await ctx.db.cubeReport.create({
        data: {
          cubeId: cube.id,
          reporterId: userId,
          reason: input.reason,
          aiVerdict: ai.verdict,
          aiConfidence: ai.confidence,
          aiReason: ai.reason,
          autoHidden: shouldAutoHide,
        },
      });

      if (shouldAutoHide) {
        await ctx.db.cube.update({
          where: { id: cube.id },
          data: { moderationHidden: true, moderationHiddenAt: new Date() },
        });
        await cache.del(cacheKeys.cube(cube.id));
      }

      // Email admins (fire-and-forget)
      const adminEmail = process.env.ADMIN_EMAIL;
      if (adminEmail) {
        const cubeHref = `/cubes/${cube.slug ?? cube.id}`;
        sendEmail({
          to: adminEmail,
          subject: `[Cube Report] "${cube.name}" has been reported`,
          body: `
<p>A cube has been reported by a user.</p>
<ul>
  <li><strong>Cube:</strong> <a href="${cubeHref}">${cube.name}</a></li>
  <li><strong>Reason:</strong> ${input.reason}</li>
  <li><strong>AI verdict:</strong> ${ai.verdict} (${Math.round(ai.confidence * 100)}% confidence)</li>
  <li><strong>AI reason:</strong> ${ai.reason}</li>
  <li><strong>Auto-hidden:</strong> ${shouldAutoHide ? 'Yes' : 'No'}</li>
</ul>
<p>Review at <a href="/admin?tab=cube-reports">/admin → Cube Reports</a>.</p>
          `.trim(),
        }).catch(() => {/* ignore email errors */});
      }

      return { reportId: report.id, autoHidden: shouldAutoHide, aiVerdict: ai.verdict };
    }),

  // ── Admin procedures ────────────────────────────────────────────────────────

  /** List all cube reports, newest first. */
  list: adminProcedure
    .input(z.object({ status: z.enum(['pending', 'actioned', 'dismissed', 'all']).default('pending') }))
    .query(async ({ ctx, input }) => {
      return ctx.db.cubeReport.findMany({
        where: input.status === 'all' ? undefined : { status: input.status },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true, reason: true, status: true, aiVerdict: true, aiConfidence: true,
          aiReason: true, autoHidden: true, createdAt: true, resolvedAt: true,
          cube: { select: { id: true, name: true, slug: true, moderationHidden: true, owner: { select: { id: true, name: true } } } },
          reporter: { select: { id: true, name: true, email: true } },
        },
      });
    }),

  /**
   * Resolve a report: dismiss it or action it.
   * 'actioned' = report is valid, cube stays hidden (or is hidden now).
   * 'dismissed' = report is invalid, cube is restored if it was auto-hidden.
   */
  resolve: adminProcedure
    .input(z.object({
      reportId: z.string(),
      resolution: z.enum(['actioned', 'dismissed']),
    }))
    .mutation(async ({ ctx, input }) => {
      const report = await ctx.db.cubeReport.findUnique({
        where: { id: input.reportId },
        select: { id: true, cubeId: true, autoHidden: true, cube: { select: { id: true } } },
      });
      if (!report) throw new TRPCError({ code: 'NOT_FOUND', message: 'Report not found.' });

      await ctx.db.cubeReport.update({
        where: { id: input.reportId },
        data: { status: input.resolution, resolvedAt: new Date() },
      });

      // If dismissing a report that caused auto-hide, restore the cube
      if (input.resolution === 'dismissed' && report.autoHidden) {
        await ctx.db.cube.update({
          where: { id: report.cubeId },
          data: { moderationHidden: false, moderationHiddenAt: null },
        });
        await cache.del(cacheKeys.cube(report.cubeId));
      }

      // If actioning and cube isn't already hidden, hide it now
      if (input.resolution === 'actioned') {
        await ctx.db.cube.update({
          where: { id: report.cubeId },
          data: { moderationHidden: true, moderationHiddenAt: new Date() },
        });
        await cache.del(cacheKeys.cube(report.cubeId));
      }

      return { ok: true };
    }),

  /** Restore a cube that was hidden due to a report (admin override). */
  restoreCube: adminProcedure
    .input(z.object({ cubeId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.cube.update({
        where: { id: input.cubeId },
        data: { moderationHidden: false, moderationHiddenAt: null },
      });
      await cache.del(cacheKeys.cube(input.cubeId));
      return { ok: true };
    }),
});
