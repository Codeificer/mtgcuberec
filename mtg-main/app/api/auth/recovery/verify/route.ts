import { NextRequest, NextResponse } from 'next/server';
import { encode } from 'next-auth/jwt';
import { firstValidationMessage, otpVerifyRequestSchema } from '@repo/mtg-auth';
import { db } from '@/lib/db';
import { verifyOtp } from '@/server/otp';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const parsed = otpVerifyRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json({ error: firstValidationMessage(parsed.error) }, { status: 400 });
  const channel = parsed.data.channel === 'email' ? 'EMAIL' : 'SMS';
  const matches = await db.$queryRaw<Array<{ userId: string }>>`
    SELECT account."userId"
    FROM "TcgMarketplaceAccount" account
    WHERE EXISTS (
      SELECT 1
      FROM jsonb_array_elements(account."recoveryChannels") recovery
      WHERE recovery->>'channel' = ${channel}
        AND recovery->>'value' = ${parsed.data.identifier}
        AND recovery->>'verifiedAt' IS NOT NULL
    )
    LIMIT 2
  `;
  if (matches.length !== 1)
    return NextResponse.json({ error: 'Incorrect or expired recovery code.' }, { status: 401 });
  const user = await db.user.findUnique({ where: { id: matches[0]!.userId } });
  if (!user || user.bannedAt)
    return NextResponse.json({ error: 'Incorrect or expired recovery code.' }, { status: 401 });
  if (!(await verifyOtp(parsed.data.identifier, parsed.data.channel, parsed.data.code)))
    return NextResponse.json({ error: 'Incorrect or expired recovery code.' }, { status: 401 });
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret)
    return NextResponse.json({ error: 'Authentication is not configured.' }, { status: 503 });
  const session = await encode({
    secret,
    token: {
      id: user.id,
      sub: user.id,
      role: user.role,
      email: user.email,
      phone: user.phone,
      name: user.name,
    },
    maxAge: 30 * 24 * 60 * 60,
  });
  const response = NextResponse.json({ ok: true, userId: user.id });
  response.cookies.set(
    process.env.NODE_ENV === 'production'
      ? '__Secure-next-auth.session-token'
      : 'next-auth.session-token',
    session,
    {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 30 * 24 * 60 * 60,
    }
  );
  return response;
}
