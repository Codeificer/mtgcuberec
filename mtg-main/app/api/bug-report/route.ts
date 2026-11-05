import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import nodemailer from 'nodemailer';
import { bugReportInputSchema, firstFeedbackValidationMessage } from '@repo/feedback';
import { authOptions } from '@/server/auth';
import { db } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const parsed = bugReportInputSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: firstFeedbackValidationMessage(parsed.error) },
        { status: 400 }
      );
    }
    const {
      title,
      description,
      sourceSite,
      sessionSnapshot,
      url,
      pathname,
      contactMethod,
      contactEmail,
      contactPhone,
    } = parsed.data;

    // Resolve auth from server session — ignore anything sent in the body
    const session = await getServerSession(authOptions);
    const user = (session?.user as any) ?? null;

    // ── Persist to database ────────────────────────────────────────────────────
    const report = await db.bugReport.create({
      data: {
        title: String(title).trim(),
        description: String(description).trim(),
        sourceSite,
        reporterUserId: user?.id ?? null,
        reporterName: user?.name ?? null,
        reporterEmail: user?.email ?? null,
        url: url ?? null,
        pathname: pathname ?? null,
        sessionSnapshot: (sessionSnapshot ?? undefined) as any,
        contactMethod: contactMethod ?? null,
        contactEmail: contactEmail ?? null,
        contactPhone: contactPhone ?? null,
      },
    });

    // ── Send email notification ────────────────────────────────────────────────
    const emailServer = process.env.EMAIL_SERVER;
    const emailFrom = process.env.EMAIL_FROM ?? 'noreply@cuberec.app';
    const emailTo = process.env.CONTACT_EMAIL ?? emailFrom;

    const sessionHtml = sessionSnapshot
      ? `
        <h3 style="margin:24px 0 8px;font-size:15px">Session info</h3>
        <table style="width:100%;border-collapse:collapse;font-size:13px">
          <tr>
            <td style="padding:4px 0;color:#888;width:120px">Session ID</td>
            <td style="padding:4px 0;font-family:monospace">${sessionSnapshot.sessionId ?? '—'}</td>
          </tr>
          <tr>
            <td style="padding:4px 0;color:#888">Session start</td>
            <td style="padding:4px 0">${sessionSnapshot.startedAt ?? '—'}</td>
          </tr>
          <tr>
            <td style="padding:4px 0;color:#888">Viewport</td>
            <td style="padding:4px 0">${sessionSnapshot.viewport ?? '—'}</td>
          </tr>
          <tr>
            <td style="padding:4px 0;color:#888">Locale</td>
            <td style="padding:4px 0">${sessionSnapshot.locale ?? '—'}</td>
          </tr>
          <tr>
            <td style="padding:4px 0;color:#888">Timezone</td>
            <td style="padding:4px 0">${sessionSnapshot.timezone ?? '—'}</td>
          </tr>
          <tr>
            <td style="padding:4px 0;color:#888">User agent</td>
            <td style="padding:4px 0;word-break:break-all;font-size:11px">${sessionSnapshot.userAgent ?? '—'}</td>
          </tr>
        </table>
        <h3 style="margin:24px 0 8px;font-size:15px">Recent activity (${(sessionSnapshot.events ?? []).length} events)</h3>
        <table style="width:100%;border-collapse:collapse;font-size:12px;font-family:monospace">
          <thead>
            <tr style="background:#f7f8fa">
              <th style="text-align:left;padding:4px 8px;color:#555">Time</th>
              <th style="text-align:left;padding:4px 8px;color:#555">Type</th>
              <th style="text-align:left;padding:4px 8px;color:#555">Path</th>
              <th style="text-align:left;padding:4px 8px;color:#555">Detail</th>
            </tr>
          </thead>
          <tbody>
            ${(sessionSnapshot.events ?? [])
              .map(
                (e: any) => `
              <tr style="border-top:1px solid #e5e7eb">
                <td style="padding:3px 8px;color:#888">${new Date(e.timestamp).toLocaleTimeString()}</td>
                <td style="padding:3px 8px">${e.type}</td>
                <td style="padding:3px 8px">${e.path}</td>
                <td style="padding:3px 8px;color:#555">${e.detail ?? ''}</td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>`
      : '<p style="color:#888;font-size:13px">No session data captured.</p>';

    const htmlBody = `
      <div style="font-family:sans-serif;max-width:680px;margin:0 auto;padding:24px">
        <h2 style="margin-bottom:4px">🐛 Bug Report #${report.id.slice(-6).toUpperCase()}</h2>
        <p style="color:#666;font-size:13px;margin-bottom:24px">Submitted via ${sourceSite === 'TCGREC' ? 'TCGRec' : 'MTGCubeRec'}</p>

        <h3 style="margin:0 0 8px;font-size:15px">Summary</h3>
        <p style="font-size:15px;font-weight:600;margin:0 0 16px">${title}</p>

        <h3 style="margin:0 0 8px;font-size:15px">Description</h3>
        <p style="white-space:pre-wrap;font-size:14px;line-height:1.6;background:#f7f8fa;padding:12px;border-radius:4px">${description}</p>

        <h3 style="margin:24px 0 8px;font-size:15px">Reporter</h3>
        <table style="width:100%;border-collapse:collapse;font-size:13px">
          <tr>
            <td style="padding:4px 0;color:#888;width:120px">Name</td>
            <td style="padding:4px 0">${user?.name ?? 'Not signed in'}</td>
          </tr>
          <tr>
            <td style="padding:4px 0;color:#888">Email</td>
            <td style="padding:4px 0">${user?.email ?? '—'}</td>
          </tr>
          <tr>
            <td style="padding:4px 0;color:#888">User ID</td>
            <td style="padding:4px 0;font-family:monospace">${user?.id ?? '—'}</td>
          </tr>
          <tr>
            <td style="padding:4px 0;color:#888">URL</td>
            <td style="padding:4px 0"><a href="${url ?? ''}" style="color:#3b82d4">${url ?? '—'}</a></td>
          </tr>
        </table>

        ${
          contactMethod
            ? `
        <h3 style="margin:24px 0 8px;font-size:15px">📬 Wants to be contacted</h3>
        <table style="width:100%;border-collapse:collapse;font-size:13px">
          <tr>
            <td style="padding:4px 0;color:#888;width:120px">Method</td>
            <td style="padding:4px 0;font-weight:600;text-transform:capitalize">${contactMethod === 'sms' ? 'Text (SMS)' : 'Email'}</td>
          </tr>
          ${
            contactMethod === 'email' && contactEmail
              ? `
          <tr>
            <td style="padding:4px 0;color:#888">Contact email</td>
            <td style="padding:4px 0"><a href="mailto:${contactEmail}" style="color:#3b82d4">${contactEmail}</a></td>
          </tr>`
              : ''
          }
          ${
            contactMethod === 'sms' && contactPhone
              ? `
          <tr>
            <td style="padding:4px 0;color:#888">Phone</td>
            <td style="padding:4px 0"><a href="tel:${contactPhone}" style="color:#3b82d4">${contactPhone}</a></td>
          </tr>`
              : ''
          }
        </table>`
            : ''
        }

        ${sessionHtml}

        <hr style="margin:32px 0;border:none;border-top:1px solid #e5e7eb" />
        <p style="font-size:12px;color:#aaa">
          View in admin: <a href="${process.env.NEXTAUTH_URL ?? ''}/admin?tab=bugs" style="color:#3b82d4">Admin → Bugs</a>
        </p>
      </div>
    `;

    if (!emailServer) {
      console.log('\n=== BUG REPORT SUBMITTED ===');
      console.log(`ID:    ${report.id}`);
      console.log(`Title: ${title}`);
      console.log(`From:  ${user?.name ?? 'Anonymous'} <${user?.email ?? 'n/a'}>`);
      console.log(`Site:  ${sourceSite}`);
      console.log(`URL:   ${url}`);
      console.log('============================\n');
    } else {
      const transporter = nodemailer.createTransport(emailServer);
      await transporter.sendMail({
        from: emailFrom,
        to: emailTo,
        replyTo: user?.email ? `${user.name ?? 'User'} <${user.email}>` : emailFrom,
        subject: `[Bug] ${title}`,
        html: htmlBody,
      });
    }

    return NextResponse.json({ success: true, id: report.id });
  } catch (err) {
    console.error('Bug report error:', err);
    return NextResponse.json(
      { error: 'Failed to submit report. Please try again.' },
      { status: 500 }
    );
  }
}
