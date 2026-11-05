import { NextRequest, NextResponse } from "next/server";
import {
  getMarketplaceIdentity,
  marketplaceActor,
  marketplaceApiError,
  marketplaceClient,
} from "@/lib/marketplace-server";
import {
  jsonBody,
  marketplaceMutationContext,
  marketplaceRouteError,
} from "@/lib/marketplace-route";
import { resolveAuthoritativeInventoryInput } from "@/lib/marketplace-inventory";

export async function GET(request: NextRequest) {
  const identity = await getMarketplaceIdentity(request);
  if (!identity)
    return NextResponse.json(
      { error: "Sign in to view sale inventory." },
      { status: 401 },
    );
  try {
    const query = new URLSearchParams();
    for (const key of ["limit", "offset"]) {
      const value = request.nextUrl.searchParams.get(key);
      if (value) query.set(key, value);
    }
    return NextResponse.json(
      await marketplaceClient().inventory(marketplaceActor(identity), query),
    );
  } catch (error) {
    const result = marketplaceApiError(error);
    return NextResponse.json(result.body, { status: result.status });
  }
}

export async function POST(request: NextRequest) {
  const context = await marketplaceMutationContext(request, "SELL_MARKETPLACE");
  if ("response" in context) return context.response;
  try {
    const input = await resolveAuthoritativeInventoryInput(
      await jsonBody(request),
    );
    return NextResponse.json(
      await context.client.addInventory(
        context.actor,
        input,
        context.idempotencyKey,
      ),
      { status: 201 },
    );
  } catch (error) {
    return marketplaceRouteError(error);
  }
}
