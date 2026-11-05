import { NextRequest, NextResponse } from "next/server";
import {
  createMtgAuthClient,
  DEFAULT_MTGCUBEREC_URL,
} from "@repo/mtg-auth";
import {
  hasConsoleCandidateAccess,
  parseAdminEmailAllowlist,
} from "./src/lib/access-policy.mjs";

const authClient = createMtgAuthClient({
  baseUrl: process.env.MTGCUBEREC_URL ?? DEFAULT_MTGCUBEREC_URL,
});

const PUBLIC_PATHS = ["/auth/signin", "/forbidden", "/api/auth"];

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  if (PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`))) {
    return NextResponse.next();
  }

  const session = await authClient.getSession(request.headers.get("cookie") ?? "");
  const allowlist = parseAdminEmailAllowlist(process.env.TCG_ADMIN_EMAILS);
  if (hasConsoleCandidateAccess(session.user, allowlist)) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json(
      { error: session.user ? "Forbidden" : "Authentication required" },
      { status: session.user ? 403 : 401 },
    );
  }

  const destination = request.nextUrl.clone();
  if (session.user) {
    destination.pathname = "/forbidden";
    destination.search = "";
  } else {
    destination.pathname = "/auth/signin";
    destination.searchParams.set("returnTo", `${pathname}${request.nextUrl.search}`);
  }
  return NextResponse.redirect(destination);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
