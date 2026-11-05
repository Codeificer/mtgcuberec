import { NextRequest, NextResponse } from "next/server";
import {
  createMtgAuthClient,
  DEFAULT_MTGCUBEREC_URL,
  passkeyVerifyRequestSchema,
} from "@repo/mtg-auth";
import { getMarketplaceIdentity } from "@/lib/marketplace-server";
import { hasRecentStepUp, setStepUpCookie } from "@/lib/step-up";
import { recordSuccessfulAuthRisk } from "@/lib/account-risk";

const client = createMtgAuthClient({
  baseUrl: process.env.MTGCUBEREC_URL ?? DEFAULT_MTGCUBEREC_URL,
});
export async function POST(request: NextRequest) {
  const parsed = passkeyVerifyRequestSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success)
    return NextResponse.json(
      { error: "Invalid passkey response." },
      { status: 400 },
    );
  const identity =
    parsed.data.mode === "register"
      ? await getMarketplaceIdentity(request)
      : null;
  if (
    parsed.data.mode === "register" &&
    (!identity || !hasRecentStepUp(request, identity.id))
  )
    return NextResponse.json(
      { error: "Reverify before adding a passkey.", code: "step_up_required" },
      { status: 403 },
    );
  try {
    const result = await client.verifyPasskey(
      parsed.data,
      request.headers.get("cookie") ?? "",
    );
    const response = NextResponse.json(result.data);
    for (const cookie of result.setCookies)
      response.headers.append("set-cookie", cookie);
    const authenticatedUserId =
      parsed.data.mode === "authenticate" &&
      typeof result.data === "object" &&
      result.data &&
      "userId" in result.data &&
      typeof result.data.userId === "string"
        ? result.data.userId
        : null;
    const userId = identity?.id ?? authenticatedUserId;
    if (userId) {
      setStepUpCookie(response, userId);
      await recordSuccessfulAuthRisk({ userId, request, response });
    }
    return response;
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Passkey verification failed.",
      },
      { status: 400 },
    );
  }
}
