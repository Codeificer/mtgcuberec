import { NextRequest, NextResponse } from "next/server";
import {
  createMtgAuthClient,
  DEFAULT_MTGCUBEREC_URL,
  passkeyOptionsRequestSchema,
} from "@repo/mtg-auth";
import { getMarketplaceIdentity } from "@/lib/marketplace-server";
import { hasRecentStepUp } from "@/lib/step-up";

const client = createMtgAuthClient({
  baseUrl: process.env.MTGCUBEREC_URL ?? DEFAULT_MTGCUBEREC_URL,
});
export async function POST(request: NextRequest) {
  const parsed = passkeyOptionsRequestSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success)
    return NextResponse.json(
      { error: "Check the passkey details." },
      { status: 400 },
    );
  if (parsed.data.mode === "register") {
    const identity = await getMarketplaceIdentity(request);
    if (!identity)
      return NextResponse.json(
        { error: "Sign in before adding a passkey." },
        { status: 401 },
      );
    if (!hasRecentStepUp(request, identity.id))
      return NextResponse.json(
        {
          error: "Reverify before adding a passkey.",
          code: "step_up_required",
        },
        { status: 403 },
      );
  }
  try {
    return NextResponse.json(
      await client.passkeyOptions(
        parsed.data,
        request.headers.get("cookie") ?? "",
      ),
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not start passkey verification.",
      },
      { status: 400 },
    );
  }
}
