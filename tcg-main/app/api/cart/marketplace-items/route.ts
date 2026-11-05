import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { marketplaceCartItemSchema } from "@repo/marketplace-contracts";
import {
  readMarketplaceCartId,
  setMarketplaceCartCookie,
} from "@/lib/cart-session";
import {
  jsonBody,
  marketplaceMutationContext,
  marketplaceRouteError,
} from "@/lib/marketplace-route";

export async function POST(request: NextRequest) {
  const context = await marketplaceMutationContext(request, "BUY_MARKETPLACE");
  if ("response" in context) return context.response;
  try {
    const input = marketplaceCartItemSchema.parse(await jsonBody(request));
    const existing = readMarketplaceCartId();
    const cartReference = existing ?? `mcart_${randomUUID()}`;
    await context.client.addCartItem(
      context.actor,
      cartReference,
      input,
      context.idempotencyKey,
    );
    const cart = await context.client.marketplaceCart<{ itemCount: number }>(
      context.actor,
      cartReference,
    );
    const response = NextResponse.json({ itemCount: cart.itemCount });
    if (!existing) setMarketplaceCartCookie(response, cartReference);
    return response;
  } catch (error) {
    return marketplaceRouteError(error);
  }
}
