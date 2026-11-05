import { NextRequest, NextResponse } from "next/server";
import { createEmailService } from "@repo/email";
import { getCoreDb } from "@repo/core-db";
import {
  escapeHtml,
  topicLabel,
  validateContactPayload,
} from "@/lib/contact.mjs";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Send the form as valid JSON." },
      { status: 400 },
    );
  }

  const validation = validateContactPayload(payload);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }
  if (validation.spam) {
    return NextResponse.json({ success: true });
  }

  const { name, email, message, topic } = validation.data;
  const emailServer = process.env.EMAIL_SERVER;
  const emailFrom = process.env.EMAIL_FROM ?? "noreply@tcgrec.app";
  const emailTo = process.env.CONTACT_EMAIL ?? emailFrom;
  const label = topicLabel(topic);
  const emailService = createEmailService({ server: emailServer, defaultFrom: emailFrom });
  const db = getCoreDb();
  let submissionId: string | null = null;

  try {
    const submission = await db.tcgContactSubmission.create({
      data: { name, email, message, topic },
      select: { id: true },
    });
    submissionId = submission.id;
  } catch (error) {
    console.error("[TCGRec contact] could not persist submission", error);
  }

  try {
    if (!emailService.configured) {
      console.info("[TCGRec contact] SMTP is not configured; accepted development submission.");
      if (submissionId) {
        await db.tcgContactSubmission.update({
          where: { id: submissionId },
          data: { deliveryError: "SMTP is not configured in this environment." },
        }).catch(() => undefined);
      }
      return NextResponse.json({ success: true });
    }

    await emailService.send({
      to: emailTo,
      replyTo: { name, address: email },
      subject: `TCGRec contact · ${label}`,
      text: `Name: ${name}\nEmail: ${email}\nTopic: ${label}\n\n${message}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#07151b">
          <p style="margin:0 0 6px;color:#129d88;font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase">TCGRec contact</p>
          <h1 style="margin:0 0 24px;font-size:24px">${escapeHtml(label)}</h1>
          <table style="width:100%;border-collapse:collapse;font-size:14px">
            <tr><td style="padding:7px 0;color:#657078;width:72px">Name</td><td style="padding:7px 0;font-weight:700">${escapeHtml(name)}</td></tr>
            <tr><td style="padding:7px 0;color:#657078">Email</td><td style="padding:7px 0">${escapeHtml(email)}</td></tr>
          </table>
          <hr style="margin:20px 0;border:0;border-top:1px solid #dfe4e3" />
          <p style="white-space:pre-wrap;font-size:15px;line-height:1.65">${escapeHtml(message)}</p>
        </div>
      `,
    });

    if (submissionId) {
      await db.tcgContactSubmission.update({
        where: { id: submissionId },
        data: { deliveredAt: new Date(), deliveryError: null },
      }).catch(() => undefined);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[TCGRec contact] delivery failed", error);
    if (submissionId) {
      await db.tcgContactSubmission.update({
        where: { id: submissionId },
        data: { deliveryError: error instanceof Error ? error.message.slice(0, 500) : "Email delivery failed." },
      }).catch(() => undefined);
    }
    return NextResponse.json(
      { error: "Your message could not be delivered. Please try again." },
      { status: 500 },
    );
  }
}
