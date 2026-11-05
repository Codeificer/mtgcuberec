import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const mtgcuberecUrl = process.env.MTGCUBEREC_URL ?? "http://localhost:3001";

/**
 * POST /api/auth/signout
 *
 * Proxies a sign-out to mtg-main so the shared session cookie is cleared,
 * then redirects the user back to the TCGRec home page.
 */
export async function POST(request: NextRequest) {
  try {
    await fetch(new URL("/api/auth/signout", mtgcuberecUrl), {
      method: "POST",
      headers: { cookie: request.headers.get("cookie") ?? "" },
      cache: "no-store",
    });
  } catch {
    // Sign-out failure is non-fatal — always clear locally and redirect
  }

  const response = NextResponse.json({ ok: true });
  // Clear the shared session cookie on this origin by expiring it
  response.headers.set(
    "Set-Cookie",
    "next-auth.session-token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Lax",
  );
  return response;
}
