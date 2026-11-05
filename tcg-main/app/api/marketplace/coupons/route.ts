import { NextRequest, NextResponse } from "next/server";
import { couponInputSchema } from "@repo/marketplace-contracts";
import {
  jsonBody,
  marketplaceMutationContext,
  marketplaceRouteError,
} from "@/lib/marketplace-route";

export async function POST(request: NextRequest) {
  const context = await marketplaceMutationContext(request, "SELL_MARKETPLACE");
  if ("response" in context) return context.response;
  try {
    const input = couponInputSchema.parse(await jsonBody(request));
    const result = await context.client.createCoupon(
      context.actor,
      input,
      context.idempotencyKey,
    );
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return marketplaceRouteError(error);
  }
}
