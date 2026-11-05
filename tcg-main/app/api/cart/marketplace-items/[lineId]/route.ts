import { NextRequest, NextResponse } from "next/server";
import { marketplaceCartUpdateSchema } from "@repo/marketplace-contracts";
import { readMarketplaceCartId } from "@/lib/cart-session";
import {
  jsonBody,
  marketplaceMutationContext,
  marketplaceRouteError,
} from "@/lib/marketplace-route";

type Context = { params: { lineId: string } };

export async function PATCH(request: NextRequest, { params }: Context) {
  const context = await marketplaceMutationContext(request, "BUY_MARKETPLACE");
  if ("response" in context) return context.response;
  const cartReference = readMarketplaceCartId();
  if (!cartReference)
    return NextResponse.json(
      { error: "Cart item not found." },
      { status: 404 },
    );
  try {
    const input = marketplaceCartUpdateSchema.parse(await jsonBody(request));
    await context.client.updateCartItem(
      context.actor,
      cartReference,
      params.lineId,
      input,
      context.idempotencyKey,
    );
    return NextResponse.json(
      await context.client.marketplaceCart(context.actor, cartReference),
    );
  } catch (error) {
    return marketplaceRouteError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: Context) {
  const context = await marketplaceMutationContext(request, "BUY_MARKETPLACE");
  if ("response" in context) return context.response;
  const cartReference = readMarketplaceCartId();
  if (!cartReference)
    return NextResponse.json(
      { error: "Cart item not found." },
      { status: 404 },
    );
  try {
    await context.client.updateCartItem(
      context.actor,
      cartReference,
      params.lineId,
      {},
      context.idempotencyKey,
      "DELETE",
    );
    return NextResponse.json(
      await context.client.marketplaceCart(context.actor, cartReference),
    );
  } catch (error) {
    return marketplaceRouteError(error);
  }
}
