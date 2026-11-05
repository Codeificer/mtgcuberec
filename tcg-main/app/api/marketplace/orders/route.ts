import { NextRequest, NextResponse } from "next/server";
import { getMarketplaceIdentity, marketplaceActor, marketplaceApiError, marketplaceClient } from "@/lib/marketplace-server";

export async function GET(request: NextRequest) {
  const identity = await getMarketplaceIdentity(request);
  if (!identity) return NextResponse.json({ error: "Sign in to view orders." }, { status: 401 });
  try {
    const query = new URLSearchParams({ role: "buyer" });
    for (const key of ["limit", "offset"]) { const value = request.nextUrl.searchParams.get(key); if (value) query.set(key, value); }
    return NextResponse.json(await marketplaceClient().orders(marketplaceActor(identity), query));
  } catch (error) { const result = marketplaceApiError(error); return NextResponse.json(result.body, { status: result.status }); }
}
