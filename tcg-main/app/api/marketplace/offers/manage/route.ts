import { NextRequest, NextResponse } from "next/server";
import { offerInputSchema } from "@repo/marketplace-contracts";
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

export async function GET(request: NextRequest) {
  const identity = await getMarketplaceIdentity(request);
  if (!identity)
    return NextResponse.json(
      { error: "Sign in to manage listings." },
      { status: 401 },
    );
  try {
    const query = new URLSearchParams();
    for (const key of ["status", "limit", "offset"]) {
      const value = request.nextUrl.searchParams.get(key);
      if (value) query.set(key, value);
    }
    return NextResponse.json(
      await marketplaceClient().offers(marketplaceActor(identity), query),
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
    const input = offerInputSchema.parse(await jsonBody(request));
    return NextResponse.json(
      await context.client.createOffer(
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
