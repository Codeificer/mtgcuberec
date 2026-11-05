import { NextRequest, NextResponse } from "next/server";
import {
  sellerOnboardingSchema,
  sellerShipFromAddressUpdateSchema,
  shippingProfileSchema,
} from "@repo/marketplace-contracts";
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
      { seller: null, shippingProfiles: [] },
      { status: 401 },
    );
  try {
    return NextResponse.json(
      await marketplaceClient().seller(marketplaceActor(identity)),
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
    const body = (await jsonBody(request)) as Record<string, unknown>;
    const seller = sellerOnboardingSchema.parse(body);
    const shippingProfile = shippingProfileSchema.parse(body.shippingProfile);
    return NextResponse.json(
      await context.client.onboardSeller(
        context.actor,
        { ...seller, shippingProfile },
        context.idempotencyKey,
      ),
      { status: 201 },
    );
  } catch (error) {
    return marketplaceRouteError(error);
  }
}

export async function PATCH(request: NextRequest) {
  const context = await marketplaceMutationContext(request, "SELL_MARKETPLACE");
  if ("response" in context) return context.response;
  try {
    const input = sellerShipFromAddressUpdateSchema.parse(
      await jsonBody(request),
    );
    return NextResponse.json(
      await context.client.updateSellerShipFromAddress(
        context.actor,
        input,
        context.idempotencyKey,
      ),
    );
  } catch (error) {
    return marketplaceRouteError(error);
  }
}
