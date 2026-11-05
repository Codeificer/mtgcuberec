/**
 * POST /api/feature-request/submit
 *
 * Receives the completed feature request conversation and emails the team.
 *
 * Body: {
 *   summary:   string   — AI-generated summary of the feature request
 *   messages:  Array<{ role, content }>  — full conversation transcript
 *   name?:     string
 *   email?:    string
 * }
 */

import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import nodemailer from 'nodemailer';
import { featureRequestInputSchema, firstFeedbackValidationMessage } from '@repo/feedback';
import { db } from '@/lib/db';
import { authOptions } from '@/server/auth';

export async function POST(req: NextRequest) {
  try {
    const parsed = featureRequestInputSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: firstFeedbackValidationMessage(parsed.error) },
        { status: 400 }
      );
    }
    const { summary, messages, sourceSite } = parsed.data;
    const session = await getServerSession(authOptions);
    const sessionUser = session?.user as
      { name?: string | null; email?: string | null } | undefined;
    const name = parsed.data.name ?? sessionUser?.name ?? undefined;
    const email = parsed.data.email ?? sessionUser?.email ?? undefined;

    const emailServer = process.env.EMAIL_SERVER;
    const emailFrom = process.env.EMAIL_FROM ?? 'noreply@cuberec.app';
    const emailTo = process.env.CONTACT_EMAIL ?? emailFrom;

    const transcriptHtml = messages
      .map(
        (m: { role: string; content: string }) => `
        <tr>
          <td style="padding:8px 12px;vertical-align:top;color:#888;font-size:13px;white-space:nowrap;width:90px">
            ${m.role === 'user' ? 'User' : 'AI'}
          </td>
          <td style="padding:8px 12px;font-size:14px;line-height:1.5;border-left:1px solid #e5e7eb">
            ${m.content.replace(/\n/g, '<br/>')}
          </td>
        </tr>`
      )
      .join('');

    const htmlBody = `
      <div style="font-family:sans-serif;max-width:680px;margin:0 auto;padding:24px">
        <h2 style="margin-bottom:4px">💡 Feature Request</h2>
        <p style="color:#666;font-size:13px;margin-bottom:24px">Submitted via ${sourceSite === 'TCGREC' ? 'TCGRec' : 'MTGCubeRec'}</p>

        ${
          name || email
            ? `<h3 style="margin:0 0 8px;font-size:15px">From</h3>
               <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:24px">
                 ${name ? `<tr><td style="padding:4px 0;color:#888;width:80px">Name</td><td style="padding:4px 0">${name}</td></tr>` : ''}
                 ${email ? `<tr><td style="padding:4px 0;color:#888">Email</td><td style="padding:4px 0"><a href="mailto:${email}" style="color:#3b82d4">${email}</a></td></tr>` : ''}
               </table>`
            : ''
        }

        <h3 style="margin:0 0 8px;font-size:15px">Summary</h3>
        <p style="font-size:14px;line-height:1.6;background:#f7f8fa;padding:12px;border-radius:4px;white-space:pre-wrap;margin-bottom:24px">${summary}</p>

        <h3 style="margin:0 0 8px;font-size:15px">Full conversation</h3>
        <table style="width:100%;border-collapse:collapse;font-size:14px;border:1px solid #e5e7eb;border-radius:4px">
          ${transcriptHtml}
        </table>
      </div>
    `;

    const textBody = [
      '=== FEATURE REQUEST ===',
      name ? `From:    ${name}` : '',
      email ? `Email:   ${email}` : '',
      '',
      '--- Summary ---',
      summary,
      '',
      '--- Transcript ---',
      ...messages.map(
        (m: { role: string; content: string }) => `[${m.role.toUpperCase()}] ${m.content}`
      ),
    ]
      .filter((l) => l !== undefined)
      .join('\n');

    // Persist to database
    const featureRequest = await db.featureRequest.create({
      data: {
        summary,
        messages,
        sourceSite,
        requesterName: name?.trim() || null,
        requesterEmail: email?.trim() || null,
      },
    });

    if (!emailServer) {
      console.log('\n=== FEATURE REQUEST SUBMISSION ===');
      console.log(textBody);
      console.log('==================================\n');
      return NextResponse.json({ success: true, id: featureRequest.id });
    }

    const transporter = nodemailer.createTransport(emailServer);
    await transporter.sendMail({
      from: emailFrom,
      to: emailTo,
      replyTo: email ? `${name ?? 'User'} <${email}>` : emailFrom,
      subject: `[Feature Request] ${summary.slice(0, 80)}`,
      text: textBody,
      html: htmlBody,
    });

    return NextResponse.json({ success: true, id: featureRequest.id });
  } catch (err) {
    console.error('Feature request submit error:', err);
    return NextResponse.json(
      { error: 'Failed to submit request. Please try again.' },
      { status: 500 }
    );
  }
}
