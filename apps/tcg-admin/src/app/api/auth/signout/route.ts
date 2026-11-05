import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    await fetch(
      new URL(
        "/api/auth/signout",
        process.env.MTGCUBEREC_URL ?? "http://localhost:3001",
      ),
      {
        method: "POST",
        headers: { cookie: request.headers.get("cookie") ?? "" },
        cache: "no-store",
      },
    );
  } catch {
    // Always clear the local browser cookie even when the authority is offline.
  }
  const response = NextResponse.json({ ok: true });
  for (const name of [
    "next-auth.session-token",
    "__Secure-next-auth.session-token",
  ]) {
    response.cookies.set(name, "", {
      path: "/",
      expires: new Date(0),
      httpOnly: true,
      sameSite: "lax",
    });
  }
  return response;
}
