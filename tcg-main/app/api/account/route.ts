import { NextRequest, NextResponse } from "next/server";
import {
  accountControlActionSchema,
  accountControlsDto,
  accountDeviceCookie,
  exportAccountData,
  updateAccountControls,
} from "@/lib/account-controls";
import { getMarketplaceIdentity } from "@/lib/marketplace-server";
import { hasRecentStepUp } from "@/lib/step-up";
import {
  createMtgAuthClient,
  DEFAULT_MTGCUBEREC_URL,
  otpVerifyRequestSchema,
} from "@repo/mtg-auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
const authClient = createMtgAuthClient({
  baseUrl: process.env.MTGCUBEREC_URL ?? DEFAULT_MTGCUBEREC_URL,
});

export async function GET(request: NextRequest) {
  const identity = await getMarketplaceIdentity(request);
  if (!identity)
    return NextResponse.json(
      { error: "Sign in to manage your account." },
      { status: 401 },
    );
  if (request.nextUrl.searchParams.get("download") === "1") {
    if (!hasRecentStepUp(request, identity.id))
      return NextResponse.json(
        {
          error: "Reverify before exporting account data.",
          code: "step_up_required",
        },
        { status: 403 },
      );
    return new NextResponse(
      JSON.stringify(await exportAccountData(identity.id), null, 2),
      {
        headers: {
          "content-type": "application/json",
          "content-disposition":
            'attachment; filename="tcgrec-account-export.json"',
        },
      },
    );
  }
  return NextResponse.json({
    account: await accountControlsDto(
      identity.id,
      accountDeviceCookie(request),
    ),
  });
}

export async function PATCH(request: NextRequest) {
  const identity = await getMarketplaceIdentity(request);
  if (!identity)
    return NextResponse.json(
      { error: "Sign in to manage your account." },
      { status: 401 },
    );
  try {
    const action = accountControlActionSchema.parse(await request.json());
    const sensitive = ![
      "notifications.update",
      "accessibility.update",
    ].includes(action.action);
    if (sensitive && !hasRecentStepUp(request, identity.id))
      return NextResponse.json(
        {
          error: "Reverify before making this sensitive change.",
          code: "step_up_required",
        },
        { status: 403 },
      );
    let normalizedAction = action;
    if (action.action === "recovery.add") {
      const recoveryRequest = otpVerifyRequestSchema.parse({
        channel: action.channel === "EMAIL" ? "email" : "phone",
        identifier: action.value,
        code: action.code,
      });
      const recoveryChannel =
        recoveryRequest.channel === "email" ? "EMAIL" : "SMS";
      const primaryOwner = await db.user.findFirst({
        where:
          recoveryRequest.channel === "email"
            ? { email: recoveryRequest.identifier }
            : { phone: recoveryRequest.identifier },
        select: { id: true },
      });
      if (primaryOwner)
        throw new Error(
          primaryOwner.id === identity.id
            ? "Choose a recovery channel different from your primary sign-in."
            : "That recovery channel is already in use.",
        );
      const conflicts = await db.$queryRaw<Array<{ userId: string }>>`
        SELECT account."userId"
        FROM "TcgMarketplaceAccount" account
        WHERE account."userId" <> ${identity.id}
          AND EXISTS (
            SELECT 1
            FROM jsonb_array_elements(account."recoveryChannels") recovery
            WHERE recovery->>'channel' = ${recoveryChannel}
              AND recovery->>'value' = ${recoveryRequest.identifier}
              AND recovery->>'verifiedAt' IS NOT NULL
          )
        LIMIT 1
      `;
      if (conflicts.length)
        throw new Error("That recovery channel is already in use.");
      await authClient.verifyOtpCode(
        recoveryRequest,
        request.headers.get("cookie") ?? "",
      );
      normalizedAction = {
        ...action,
        value: recoveryRequest.identifier,
      };
    }
    await updateAccountControls(identity.id, normalizedAction);
    if (action.action === "account.delete") {
      const response = NextResponse.json({ deleted: true });
      response.cookies.delete("next-auth.session-token");
      response.cookies.delete("__Secure-next-auth.session-token");
      return response;
    }
    const response = NextResponse.json({
      account: await accountControlsDto(
        identity.id,
        accountDeviceCookie(request),
      ),
    });
    if (action.action === "accessibility.update")
      response.cookies.set(
        "tcgrec_accessibility",
        Buffer.from(JSON.stringify(action.profile)).toString("base64url"),
        {
          sameSite: "lax",
          secure: process.env.NODE_ENV === "production",
          path: "/",
          maxAge: 365 * 24 * 60 * 60,
        },
      );
    return response;
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not save the account change.",
      },
      { status: 400 },
    );
  }
}
