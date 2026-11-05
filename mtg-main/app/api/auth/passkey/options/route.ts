import { NextRequest, NextResponse } from 'next/server';
import { getToken } from 'next-auth/jwt';
import { generateAuthenticationOptions, generateRegistrationOptions } from '@simplewebauthn/server';
import { isoBase64URL } from '@simplewebauthn/server/helpers';
import { passkeyOptionsRequestSchema } from '@repo/mtg-auth';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';
const publicUrl = new URL(process.env.TCGREC_PUBLIC_URL ?? 'http://localhost:3003');

async function saveChallenge(userId: string, mode: 'register' | 'authenticate', challenge: string) {
  const identifier = `passkey:${mode}:${userId}`;
  await db.verificationToken.deleteMany({ where: { identifier } });
  await db.verificationToken.create({
    data: { identifier, token: challenge, expires: new Date(Date.now() + 5 * 60_000) },
  });
}

export async function POST(request: NextRequest) {
  const parsed = passkeyOptionsRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json({ error: 'Check the passkey details.' }, { status: 400 });
  if (parsed.data.mode === 'register') {
    const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET });
    if (!token?.id || typeof token.id !== 'string')
      return NextResponse.json({ error: 'Sign in before adding a passkey.' }, { status: 401 });
    const [user, credentials] = await Promise.all([
      db.user.findUnique({
        where: { id: token.id },
        select: { id: true, email: true, phone: true, name: true },
      }),
      db.userPasskey.findMany({
        where: { userId: token.id },
        select: { credentialId: true, transports: true },
      }),
    ]);
    if (!user) return NextResponse.json({ error: 'Account not found.' }, { status: 404 });
    const options = await generateRegistrationOptions({
      rpName: 'TCGRec',
      rpID: publicUrl.hostname,
      userID: user.id,
      userName: user.email ?? user.phone ?? user.id,
      userDisplayName: user.name ?? user.email ?? 'TCGRec member',
      attestationType: 'none',
      authenticatorSelection: { residentKey: 'preferred', userVerification: 'required' },
      excludeCredentials: credentials.map((item) => ({
        id: isoBase64URL.toBuffer(item.credentialId),
        type: 'public-key' as const,
        transports: item.transports as any,
      })),
    });
    await saveChallenge(user.id, 'register', options.challenge);
    return NextResponse.json({ options });
  }
  const user = await db.user.findUnique({
    where: { email: parsed.data.identifier },
    select: { id: true },
  });
  const credentials = user
    ? await db.userPasskey.findMany({
        where: { userId: user.id },
        select: { credentialId: true, transports: true },
      })
    : [];
  if (!user || !credentials.length)
    return NextResponse.json(
      { error: 'No passkey is registered for that account.' },
      { status: 404 }
    );
  const options = await generateAuthenticationOptions({
    rpID: publicUrl.hostname,
    userVerification: 'required',
    allowCredentials: credentials.map((item) => ({
      id: isoBase64URL.toBuffer(item.credentialId),
      type: 'public-key' as const,
      transports: item.transports as any,
    })),
  });
  await saveChallenge(user.id, 'authenticate', options.challenge);
  return NextResponse.json({ options });
}
