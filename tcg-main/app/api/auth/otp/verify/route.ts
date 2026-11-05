import { NextRequest, NextResponse } from "next/server";
import {
  AuthServiceError,
  createMtgAuthClient,
  DEFAULT_MTGCUBEREC_URL,
  firstValidationMessage,
  otpVerifyRequestSchema,
} from "@repo/mtg-auth";
import { isTcgRecAccessBlocked } from "@/lib/site-access";
import { recordSuccessfulAuthRisk } from "@/lib/account-risk";
import { db } from "@/lib/db";
import { recordReferralConversion } from "@/lib/referral-server";
import { getMarketplaceIdentity } from "@/lib/marketplace-server";
import { setStepUpCookie } from "@/lib/step-up";

export const dynamic = "force-dynamic";

const authClient = createMtgAuthClient({
  baseUrl: process.env.MTGCUBEREC_URL ?? DEFAULT_MTGCUBEREC_URL,
});

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const stepUp = body?.purpose === "step-up";
  const parsed = otpVerifyRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: firstValidationMessage(parsed.error) },
      { status: 400 },
    );
  }

  try {
    const currentIdentity = stepUp
      ? await getMarketplaceIdentity(request)
      : null;
    if (stepUp) {
      const matchesCurrentAccount =
        currentIdentity &&
        (parsed.data.channel === "email"
          ? currentIdentity.email.toLowerCase() === parsed.data.identifier
          : currentIdentity.phone === parsed.data.identifier);
      if (!currentIdentity || !matchesCurrentAccount)
        return NextResponse.json(
          {
            ok: false,
            error:
              "Reverification must use a verified channel on the signed-in account.",
          },
          { status: 403 },
        );
      await authClient.verifyOtpCode(
        parsed.data,
        request.headers.get("cookie") ?? "",
      );
      const response = NextResponse.json({ ok: true });
      await recordSuccessfulAuthRisk({
        userId: currentIdentity.id,
        request,
        response,
      });
      setStepUpCookie(response, currentIdentity.id);
      return response;
    }
    const result = await authClient.verifyOtp(
      parsed.data,
      request.headers.get("cookie") ?? "",
    );
    const user = await db.user.findFirst({
      where:
        parsed.data.channel === "email"
          ? { email: parsed.data.identifier }
          : { phone: parsed.data.identifier },
      select: { id: true, createdAt: true },
    });
    const blocked = await isTcgRecAccessBlocked(
      parsed.data.channel === "email"
        ? { email: parsed.data.identifier }
        : { phone: parsed.data.identifier },
    );
    const response = NextResponse.json(
      blocked
        ? { ok: false, error: "This account cannot access TCGRec." }
        : { ok: true },
      { status: blocked ? 403 : 200 },
    );
    if (user) {
      const browserFingerprint =
        typeof body?.riskContext?.browserFingerprint === "string"
          ? body.riskContext.browserFingerprint
          : undefined;
      await recordSuccessfulAuthRisk({
        userId: user.id,
        request,
        response,
        browserFingerprint,
      });
    }
    if (blocked) {
      return response;
    }
    if (user) {
      await recordReferralConversion({
        userId: user.id,
        userCreatedAt: user.createdAt,
        request,
        response,
      }).catch(() => {
        // Attribution must never prevent a successful account verification.
      });
    }
    for (const setCookie of result.setCookies) {
      response.headers.append("set-cookie", setCookie);
    }
    return response;
  } catch (error) {
    const status = error instanceof AuthServiceError ? error.status : 503;
    const message =
      error instanceof AuthServiceError
        ? error.message
        : "Authentication service unavailable. Try again shortly.";
    return NextResponse.json({ ok: false, error: message }, { status });
  }
}
