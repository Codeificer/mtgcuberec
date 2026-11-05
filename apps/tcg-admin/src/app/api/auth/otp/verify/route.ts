import { NextRequest, NextResponse } from "next/server";
import {
  AuthServiceError,
  createMtgAuthClient,
  DEFAULT_MTGCUBEREC_URL,
  firstValidationMessage,
  otpVerifyRequestSchema,
} from "@repo/mtg-auth";

export const dynamic = "force-dynamic";

const authClient = createMtgAuthClient({
  baseUrl: process.env.MTGCUBEREC_URL ?? DEFAULT_MTGCUBEREC_URL,
});

export async function POST(request: NextRequest) {
  const parsed = otpVerifyRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: firstValidationMessage(parsed.error) },
      { status: 400 },
    );
  }
  try {
    const result = await authClient.verifyOtp(
      parsed.data,
      request.headers.get("cookie") ?? "",
    );
    const response = NextResponse.json({ ok: true });
    for (const setCookie of result.setCookies) response.headers.append("set-cookie", setCookie);
    return response;
  } catch (error) {
    const status = error instanceof AuthServiceError ? error.status : 503;
    const message = error instanceof AuthServiceError
      ? error.message
      : "Authentication service unavailable. Try again shortly.";
    return NextResponse.json({ ok: false, error: message }, { status });
  }
}
