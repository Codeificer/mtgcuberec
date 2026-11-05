import { NextRequest, NextResponse } from "next/server";
import { couponQuoteSchema } from "@repo/marketplace-contracts";
import { readMarketplaceCartId, rejectCrossOrigin } from "@/lib/cart-session";
import {
  getMarketplaceIdentity,
  marketplaceActor,
  marketplaceApiError,
  marketplaceClient,
} from "@/lib/marketplace-server";

export async function POST(request: NextRequest) {
  const blocked = rejectCrossOrigin(request);
  if (blocked) return blocked;
  const identity = await getMarketplaceIdentity(request);
  if (!identity)
    return NextResponse.json(
      { error: "Sign in to apply a seller coupon." },
      { status: 401 },
    );
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const input = couponQuoteSchema.parse({
      ...body,
      cartReference: readMarketplaceCartId(),
    });
    const result = await marketplaceClient().quoteCoupon(
      marketplaceActor(identity),
      input,
    );
    return NextResponse.json(result);
  } catch (error) {
    const result = marketplaceApiError(error);
    return NextResponse.json(result.body, { status: result.status });
  }
}
