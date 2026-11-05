import { NextRequest, NextResponse } from 'next/server';
import { firstValidationMessage, otpSendRequestSchema } from '@repo/mtg-auth';
import { sendOtp } from '@/server/otp';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = otpSendRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: firstValidationMessage(parsed.error) },
      { status: 400 }
    );
  }

  try {
    await sendOtp(parsed.data.identifier, parsed.data.channel);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[auth] Failed to send OTP:', error);
    return NextResponse.json(
      {
        ok: false,
        error:
          process.env.NODE_ENV === 'production'
            ? 'We could not send a sign-in code. Try again shortly.'
            : error instanceof Error
              ? error.message
              : 'Failed to send OTP.',
      },
      { status: 503 }
    );
  }
}
