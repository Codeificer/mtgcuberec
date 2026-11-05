import { NextRequest, NextResponse } from "next/server";
import {
  AuthServiceError,
  createMtgAuthClient,
  DEFAULT_MTGCUBEREC_URL,
  firstValidationMessage,
  otpSendRequestSchema,
} from "@repo/mtg-auth";

export const dynamic = "force-dynamic";

const authClient = createMtgAuthClient({
  baseUrl: process.env.MTGCUBEREC_URL ?? DEFAULT_MTGCUBEREC_URL,
});

/**
 * TCGRec owns this browser-facing endpoint while @repo/mtg-auth talks to the
 * MTGCubeRec account authority over the server-only boundary.
 */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = otpSendRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: firstValidationMessage(parsed.error) },
      { status: 400 },
    );
  }

  try {
    await authClient.sendOtp(parsed.data);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const status = error instanceof AuthServiceError ? error.status : 503;
    const message =
      error instanceof AuthServiceError
        ? error.message
        : "Authentication service unavailable. Try again shortly.";
    return NextResponse.json({ ok: false, error: message }, { status });
  }
}
