import { NextRequest, NextResponse } from "next/server";
import {
  marketplaceClient,
  marketplaceApiError,
} from "@/lib/marketplace-server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const allowed = new URLSearchParams();
    for (const key of [
      "q",
      "game",
      "printingId",
      "cardName",
      "seller",
      "condition",
      "finish",
      "language",
      "itemType",
      "category",
      "sort",
      "limit",
      "offset",
    ]) {
      const value = request.nextUrl.searchParams.get(key);
      if (value) allowed.set(key, value.slice(0, 120));
    }
    return NextResponse.json(await marketplaceClient().publicOffers(allowed));
  } catch (error) {
    const result = marketplaceApiError(error);
    return NextResponse.json(result.body, { status: result.status });
  }
}
