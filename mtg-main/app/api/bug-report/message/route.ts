import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import nodemailer from 'nodemailer';
import { authOptions } from '@/server/auth';
import { db } from '@/lib/db';

/**
 * POST /api/bug-report/message
 * Body: { bugReportId: string; body: string; isStatusUpdate?: boolean; newStatus?: string }
 *
 * Persists the message and emails the reporter if they have a contact email.
 * Must be called by an admin (session checked server-side).
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    const user = session?.user as any ?? null;

    if (!user || user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const { bugReportId, body, isStatusUpdate, newStatus } = await req.json();

    if (!bugReportId || !body?.trim()) {
      return NextResponse.json({ error: 'bugReportId and body are required.' }, { status: 400 });
    }

    const report = await db.bugReport.findUnique({
      where: { id: bugReportId },
      select: {
        id: true,
        title: true,
        reporterName: true,
        reporterEmail: true,
        contactEmail: true,
      },
    });

    if (!report) {
      return NextResponse.json({ error: 'Bug report not found.' }, { status: 404 });
    }

    // Persist the message
    const message = await db.bugReportMessage.create({
      data: {
        bugReportId,
        body: body.trim(),
        fromAdmin: true,
      },
    });

    // Determine recipient email
    const recipientEmail = report.contactEmail || report.reporterEmail;

    if (recipientEmail) {
      const emailServer = process.env.EMAIL_SERVER;
      const emailFrom = process.env.EMAIL_FROM ?? 'noreply@cuberec.app';
      const reportRef = `#${report.id.slice(-6).toUpperCase()}`;

      const subject = isStatusUpdate
        ? `Your bug report ${reportRef} has been ${newStatus?.toLowerCase() ?? 'updated'}`
        : `A note on your bug report ${reportRef}`;

      const greeting = report.reporterName ? `Hi ${report.reporterName.split(' ')[0]},` : 'Hi,';

      const htmlBody = `
        <div style="font-family:sans-serif;max-width:620px;margin:0 auto;padding:24px">
          <h2 style="margin-bottom:4px">🐛 Bug Report ${reportRef}</h2>
          <p style="color:#666;font-size:13px;margin-bottom:24px">${report.title}</p>

          <p style="font-size:14px">${greeting}</p>
          <p style="font-size:14px;white-space:pre-wrap;line-height:1.7;background:#f7f8fa;padding:14px 16px;border-radius:6px;border-left:3px solid #3b82d4">${body.trim()}</p>

          <hr style="margin:32px 0;border:none;border-top:1px solid #e5e7eb" />
          <p style="font-size:12px;color:#aaa">
            You received this because you submitted a bug report on CubeRec.<br/>
            Report ID: ${report.id}
          </p>
        </div>
      `;

      if (emailServer) {
        const transporter = nodemailer.createTransport(emailServer);
        await transporter.sendMail({
          from: emailFrom,
          to: recipientEmail,
          subject,
          html: htmlBody,
        });
      } else {
        console.log(`[bug-message] Would email ${recipientEmail}: ${subject}`);
      }
    }

    return NextResponse.json({ success: true, message });
  } catch (err) {
    console.error('Bug report message error:', err);
    return NextResponse.json({ error: 'Failed to send message.' }, { status: 500 });
  }
}
