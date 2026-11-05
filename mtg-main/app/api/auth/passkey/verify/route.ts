import { NextRequest, NextResponse } from 'next/server';
import { getToken, encode } from 'next-auth/jwt';
import { verifyAuthenticationResponse, verifyRegistrationResponse } from '@simplewebauthn/server';
import type { AuthenticationResponseJSON, RegistrationResponseJSON } from '@simplewebauthn/types';
import { passkeyVerifyRequestSchema } from '@repo/mtg-auth';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';
const publicUrl = new URL(process.env.TCGREC_PUBLIC_URL ?? 'http://localhost:3003');

async function challenge(userId: string, mode: 'register' | 'authenticate') {
  const identifier = `passkey:${mode}:${userId}`;
  const row = await db.verificationToken.findFirst({
    where: { identifier, expires: { gt: new Date() } },
    orderBy: { expires: 'desc' },
  });
  if (!row) throw new Error('The passkey challenge expired. Try again.');
  await db.verificationToken.deleteMany({ where: { identifier } });
  return row.token;
}

export async function POST(request: NextRequest) {
  const parsed = passkeyVerifyRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json({ error: 'Invalid passkey response.' }, { status: 400 });
  try {
    if (parsed.data.mode === 'register') {
      const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET });
      if (!token?.id || typeof token.id !== 'string')
        return NextResponse.json({ error: 'Sign in before adding a passkey.' }, { status: 401 });
      const verification = await verifyRegistrationResponse({
        response: parsed.data.response as unknown as RegistrationResponseJSON,
        expectedChallenge: await challenge(token.id, 'register'),
        expectedOrigin: publicUrl.origin,
        expectedRPID: publicUrl.hostname,
        requireUserVerification: true,
      });
      if (!verification.verified || !verification.registrationInfo)
        throw new Error('Passkey registration could not be verified.');
      const info = verification.registrationInfo;
      await db.userPasskey.create({
        data: {
          userId: token.id,
          credentialId: Buffer.from(info.credentialID).toString('base64url'),
          publicKey: Buffer.from(info.credentialPublicKey),
          counter: BigInt(info.counter),
          transports:
            ((parsed.data.response.response as Record<string, unknown>)?.transports as
              string[] | undefined) ?? [],
          deviceName: parsed.data.deviceName,
          backedUp: info.credentialBackedUp,
        },
      });
      return NextResponse.json({ ok: true });
    }
    const credentialId = String(parsed.data.response.id ?? '');
    const passkey = await db.userPasskey.findUnique({
      where: { credentialId },
      include: { user: true },
    });
    if (!passkey || passkey.user.bannedAt)
      return NextResponse.json({ error: 'Passkey not found.' }, { status: 401 });
    const verification = await verifyAuthenticationResponse({
      response: parsed.data.response as unknown as AuthenticationResponseJSON,
      expectedChallenge: await challenge(passkey.userId, 'authenticate'),
      expectedOrigin: publicUrl.origin,
      expectedRPID: publicUrl.hostname,
      requireUserVerification: true,
      authenticator: {
        credentialID: Buffer.from(passkey.credentialId, 'base64url'),
        credentialPublicKey: new Uint8Array(passkey.publicKey),
        counter: Number(passkey.counter),
        transports: passkey.transports as any,
      },
    });
    if (!verification.verified) throw new Error('Passkey authentication could not be verified.');
    await db.userPasskey.update({
      where: { id: passkey.id },
      data: {
        counter: BigInt(verification.authenticationInfo.newCounter),
        backedUp: verification.authenticationInfo.credentialBackedUp,
        lastUsedAt: new Date(),
      },
    });
    const secret = process.env.NEXTAUTH_SECRET;
    if (!secret) throw new Error('Authentication is not configured.');
    const session = await encode({
      secret,
      token: {
        id: passkey.user.id,
        sub: passkey.user.id,
        role: passkey.user.role,
        email: passkey.user.email,
        name: passkey.user.name,
      },
      maxAge: 30 * 24 * 60 * 60,
    });
    const response = NextResponse.json({ ok: true, userId: passkey.user.id });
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
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Passkey verification failed.' },
      { status: 400 }
    );
  }
}
