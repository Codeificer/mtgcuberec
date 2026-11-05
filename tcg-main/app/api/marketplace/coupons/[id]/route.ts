import { NextRequest, NextResponse } from "next/server";
import { couponActionSchema } from "@repo/marketplace-contracts";
import {
  jsonBody,
  marketplaceMutationContext,
  marketplaceRouteError,
} from "@/lib/marketplace-route";

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  const context = await marketplaceMutationContext(request, "SELL_MARKETPLACE");
  if ("response" in context) return context.response;
  try {
    const input = couponActionSchema.parse(await jsonBody(request));
    const result = await context.client.updateCoupon(
      context.actor,
      params.id,
      input,
      context.idempotencyKey,
    );
    return NextResponse.json(result);
  } catch (error) {
    return marketplaceRouteError(error);
  }
}
