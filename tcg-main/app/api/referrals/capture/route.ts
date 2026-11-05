import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createMtgAuthClient, DEFAULT_MTGCUBEREC_URL } from "@repo/mtg-auth";
import { rejectCrossOrigin } from "@/lib/cart-session";
import { db } from "@/lib/db";
import {
  REFERRAL_COOKIE,
  createReferralToken,
  hashReferralToken,
  normalizeReferralCode,
  parseReferralCookie,
  referralCookieOptions,
  referralCookieValue,
} from "@/lib/referrals.mjs";

export const dynamic = "force-dynamic";

const captureSchema = z.object({ code: z.string().trim().max(20) });
const authClient = createMtgAuthClient({
  baseUrl: process.env.MTGCUBEREC_URL ?? DEFAULT_MTGCUBEREC_URL,
});

export async function POST(request: NextRequest) {
  const rejected = rejectCrossOrigin(request);
  if (rejected) return rejected;

  const parsedBody = captureSchema.safeParse(
    await request.json().catch(() => null),
  );
  const code = parsedBody.success
    ? normalizeReferralCode(parsedBody.data.code)
    : null;
  if (!code) {
    return NextResponse.json(
      { ok: false, error: "That referral link is invalid." },
      { status: 400 },
    );
  }

  const program = await db.tcgReferralProgram.findUnique({
    where: { code },
    select: { id: true, userId: true },
  });
  if (!program) {
    return NextResponse.json(
      { ok: false, error: "That referral link is no longer available." },
      { status: 404 },
    );
  }

  const session = await authClient.getSession(
    request.headers.get("cookie") ?? "",
  );
  if (session.user?.id === program.userId) {
    return NextResponse.json({ ok: true, selfReferral: true });
  }

  const current = parseReferralCookie(
    request.cookies.get(REFERRAL_COOKIE)?.value,
  );
  const token = current?.code === code ? current.token : createReferralToken();
  const tokenHash = hashReferralToken(token);
  const cookieValue = referralCookieValue(code, token);
  if (!tokenHash || !cookieValue) {
    return NextResponse.json(
      { ok: false, error: "Referral tracking is temporarily unavailable." },
      { status: 503 },
    );
  }

  await db.tcgReferralVisit.upsert({
    where: {
      referralProgramId_tokenHash: {
        referralProgramId: program.id,
        tokenHash,
      },
    },
    create: { referralProgramId: program.id, tokenHash },
    update: { visitCount: { increment: 1 }, lastVisitedAt: new Date() },
  });

  const response = NextResponse.json({ ok: true });
  response.cookies.set(
    REFERRAL_COOKIE,
    cookieValue,
    referralCookieOptions(process.env.NODE_ENV === "production"),
  );
  return response;
}
