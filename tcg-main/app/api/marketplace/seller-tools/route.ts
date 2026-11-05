import { NextRequest, NextResponse } from "next/server";
import {
  jsonBody,
  marketplaceMutationContext,
  marketplaceRouteError,
} from "@/lib/marketplace-route";
import {
  getMarketplaceIdentity,
  marketplaceActor,
  marketplaceApiError,
  marketplaceClient,
} from "@/lib/marketplace-server";

export async function GET(request: NextRequest) {
  const identity = await getMarketplaceIdentity(request);
  if (!identity)
    return NextResponse.json(
      { error: "Sign in to use seller tools." },
      { status: 401 },
    );
  try {
    return NextResponse.json(
      await marketplaceClient().sellerTools(marketplaceActor(identity)),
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
    return NextResponse.json(
      await context.client.updateSellerTools(
        context.actor,
        await jsonBody(request),
        context.idempotencyKey,
      ),
    );
  } catch (error) {
    return marketplaceRouteError(error);
  }
}
