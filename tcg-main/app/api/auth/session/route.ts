import { NextRequest, NextResponse } from "next/server";
import { createMtgAuthClient, DEFAULT_MTGCUBEREC_URL } from "@repo/mtg-auth";
import { isTcgRecAccessBlocked } from "@/lib/site-access";
import { getMarketplaceIdentity } from "@/lib/marketplace-server";
import { getActiveTcgImpersonation } from "@/lib/impersonation";

export const dynamic = "force-dynamic";

const authClient = createMtgAuthClient({
  baseUrl: process.env.MTGCUBEREC_URL ?? DEFAULT_MTGCUBEREC_URL,
});

export async function GET(request: NextRequest) {
  const impersonation = await getActiveTcgImpersonation(request);
  if (impersonation) {
    return NextResponse.json(
      {
        user: impersonation.user,
        expires: new Date(impersonation.claims.expiresAt * 1000).toISOString(),
        impersonated: true,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  const session = await authClient.getSession(
    request.headers.get("cookie") ?? "",
  );
  if (
    session.user &&
    ((await isTcgRecAccessBlocked(session.user)) ||
      !(await getMarketplaceIdentity(request)))
  ) {
    return NextResponse.json(
      { user: null },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  return NextResponse.json(session, {
    headers: { "Cache-Control": "no-store" },
  });
}
