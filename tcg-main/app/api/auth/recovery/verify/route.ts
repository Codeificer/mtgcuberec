import { NextRequest, NextResponse } from "next/server";
import {
  AuthServiceError,
  createMtgAuthClient,
  DEFAULT_MTGCUBEREC_URL,
  firstValidationMessage,
  otpVerifyRequestSchema,
} from "@repo/mtg-auth";
import { db } from "@/lib/db";
import { recordSuccessfulAuthRisk } from "@/lib/account-risk";
import { isTcgRecAccessBlocked } from "@/lib/site-access";
import { setStepUpCookie } from "@/lib/step-up";

const authClient = createMtgAuthClient({
  baseUrl: process.env.MTGCUBEREC_URL ?? DEFAULT_MTGCUBEREC_URL,
});

export async function POST(request: NextRequest) {
  const parsed = otpVerifyRequestSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success)
    return NextResponse.json(
      { ok: false, error: firstValidationMessage(parsed.error) },
      { status: 400 },
    );
  try {
    const result = await authClient.recoverWithOtp(parsed.data);
    const user = await db.user.findUnique({
      where: { id: result.userId },
      select: { email: true, phone: true },
    });
    if (!user || (await isTcgRecAccessBlocked(user)))
      return NextResponse.json(
        { ok: false, error: "This account cannot access TCGRec." },
        { status: 403 },
      );
    const response = NextResponse.json({ ok: true });
    for (const cookie of result.setCookies)
      response.headers.append("set-cookie", cookie);
    await recordSuccessfulAuthRisk({
      userId: result.userId,
      request,
      response,
    });
    setStepUpCookie(response, result.userId);
    return response;
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof AuthServiceError
            ? error.message
            : "Account recovery is unavailable. Try again shortly.",
      },
      { status: error instanceof AuthServiceError ? error.status : 503 },
    );
  }
}
