import { NextRequest, NextResponse } from "next/server";

const IMPERSONATION_COOKIE = "tcgrec_impersonation";

const GAME_SLUGS: Record<string, string> = {
  mtg: "magic-the-gathering",
  magic: "magic-the-gathering",
  magicthegathering: "magic-the-gathering",
  pokemon: "pokemon-tcg",
  pokemontcg: "pokemon-tcg",
  onepiece: "one-piece-card-game",
  onepiececardgame: "one-piece-card-game",
  dragonball: "dragon-ball-super",
  dragonballsuper: "dragon-ball-super",
  lorcana: "lorcana",
  disneylorcana: "lorcana",
  starwars: "star-wars-unlimited",
  starwarsunlimited: "star-wars-unlimited",
};

function normalizeGame(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function middleware(request: NextRequest) {
  const isReadOnlyImpersonation = request.cookies.has(IMPERSONATION_COOKIE);
  const isSafeMethod = ["GET", "HEAD", "OPTIONS"].includes(request.method);
  const isStopRequest =
    request.nextUrl.pathname === "/api/auth/impersonation/stop" &&
    request.method === "POST";
  if (isReadOnlyImpersonation && !isSafeMethod && !isStopRequest) {
    return NextResponse.json(
      { error: "Support user view is read-only." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const game = request.nextUrl.searchParams.get("game");
  if (!game) return NextResponse.next();

  const slug = GAME_SLUGS[normalizeGame(game)];
  if (!slug) return NextResponse.next();

  const destination = request.nextUrl.clone();
  destination.pathname = `/${slug}${request.nextUrl.pathname}`;
  destination.searchParams.delete("game");
  return NextResponse.redirect(destination, 308);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
