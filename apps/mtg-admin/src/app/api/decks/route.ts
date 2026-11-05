import { NextRequest, NextResponse } from "next/server";
import { MOCK_DECKS } from "@/lib/mock-decks";

const CORE_REC_URL = process.env.CORE_REC_URL ?? "http://localhost:3001";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const cookie = request.headers.get("cookie");
    const response = await fetch(`${CORE_REC_URL}/api/validation/decks`, {
      cache: "no-store",
      headers: {
        Accept: "application/json",
        ...(cookie ? { Cookie: cookie } : {}),
      },
    });
    const body = await response.json().catch(() => ({}));
    const personalDecks =
      response.ok && Array.isArray(body.items) ? body.items : [];
    return NextResponse.json({
      items: [...MOCK_DECKS, ...personalDecks],
      personalDecksAvailable: response.ok,
      notice: response.ok
        ? null
        : "Showing built-in decks. Sign-in is not required to choose and run one.",
    });
  } catch (error) {
    return NextResponse.json({
      items: MOCK_DECKS,
      personalDecksAvailable: false,
      notice:
        "Showing built-in decks. Sign-in is not required to choose and run one.",
    });
  }
}
