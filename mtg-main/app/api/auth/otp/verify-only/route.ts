import { NextRequest, NextResponse } from 'next/server';
import { getToken } from 'next-auth/jwt';
import { firstValidationMessage, otpVerifyRequestSchema } from '@repo/mtg-auth';
import { verifyOtp } from '@/server/otp';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
  });
  if (!token?.id)
    return NextResponse.json(
      { ok: false, error: 'Sign in before verifying a recovery channel.' },
      { status: 401 }
    );
  const parsed = otpVerifyRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json(
      { ok: false, error: firstValidationMessage(parsed.error) },
      { status: 400 }
    );
  const valid = await verifyOtp(parsed.data.identifier, parsed.data.channel, parsed.data.code);
  if (!valid)
    return NextResponse.json(
      { ok: false, error: 'Incorrect or expired code. Try again.' },
      { status: 401 }
    );
  return NextResponse.json({ ok: true });
}
