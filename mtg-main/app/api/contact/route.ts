import { NextRequest, NextResponse } from 'next/server';
import { createEmailService, escapeHtml } from '@repo/email';

export async function POST(req: NextRequest) {
  try {
    const { name, email, message } = await req.json();

    if (!name || !email || !message) {
      return NextResponse.json({ error: 'All fields are required.' }, { status: 400 });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Invalid email address.' }, { status: 400 });
    }

    const emailServer = process.env.EMAIL_SERVER;
    const emailFrom   = process.env.EMAIL_FROM ?? 'noreply@cuberec.app';
    const emailTo     = process.env.CONTACT_EMAIL ?? emailFrom;
    const emailService = createEmailService({ server: emailServer, defaultFrom: emailFrom });

    if (!emailService.configured) {
      // Dev fallback — log to console instead of sending
      console.log('\n=== CONTACT FORM SUBMISSION ===');
      console.log(`From:    ${name} <${email}>`);
      console.log(`Message: ${message}`);
      console.log('================================\n');
      return NextResponse.json({ success: true });
    }

    await emailService.send({
      to: emailTo,
      replyTo: `${name} <${email}>`,
      subject: `CubeRec contact: ${name}`,
      text: `Name:    ${name}\nEmail:   ${email}\n\n${message}`,
      html: `
        <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px">
          <h2 style="margin-bottom:4px">New contact message</h2>
          <p style="color:#666;font-size:13px;margin-bottom:24px">Sent via CubeRec contact form</p>
          <table style="width:100%;border-collapse:collapse;font-size:14px">
            <tr>
              <td style="padding:8px 0;color:#888;width:80px">Name</td>
              <td style="padding:8px 0;font-weight:600">${escapeHtml(name)}</td>
            </tr>
            <tr>
              <td style="padding:8px 0;color:#888">Email</td>
              <td style="padding:8px 0">
                <a href="mailto:${escapeHtml(email)}" style="color:#3b82d4">${escapeHtml(email)}</a>
              </td>
            </tr>
          </table>
          <hr style="margin:20px 0;border:none;border-top:1px solid #e5e7eb" />
          <p style="white-space:pre-wrap;font-size:15px;line-height:1.6">${escapeHtml(message)}</p>
        </div>
      `,
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Contact form error:', err);
    return NextResponse.json({ error: 'Failed to send message. Please try again.' }, { status: 500 });
  }
}
