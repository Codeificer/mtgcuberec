import { NextResponse } from "next/server";
import { readCartId } from "@/lib/cart-session";
import { getCart } from "@/lib/medusa-store";
import { loadMarketplaceCart } from "@/lib/marketplace-cart";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Lightweight cart summary for the header badge. Never exposes the cart id. */
export async function GET() {
  const cartId = readCartId();
  const marketplace = await loadMarketplaceCart();
  if (!cartId) return NextResponse.json({ itemCount: marketplace.itemCount, fulfillmentGroups: marketplace.groups });
  try {
    const cart = await getCart(cartId);
    return NextResponse.json({ itemCount: (cart?.itemCount ?? 0) + marketplace.itemCount, fulfillmentGroups: marketplace.groups });
  } catch {
    return NextResponse.json({ itemCount: marketplace.itemCount, fulfillmentGroups: marketplace.groups });
  }
}
