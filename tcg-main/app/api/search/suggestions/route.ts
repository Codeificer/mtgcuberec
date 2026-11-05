import { NextRequest, NextResponse } from "next/server";
import { searchAcrossTcgRec } from "@/lib/global-search";
import { getGame } from "@/lib/site-data";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q");
  const gameValue = request.nextUrl.searchParams.get("game");
  const game = gameValue ? getGame(gameValue) : undefined;
  const results = await searchAcrossTcgRec(query, { game, limitPerType: 3 });
  return NextResponse.json({ items: results.items.slice(0, 8) }, { headers: { "Cache-Control": "private, no-store" } });
}
