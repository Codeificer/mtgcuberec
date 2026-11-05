import { NextRequest, NextResponse } from "next/server";
import {
  readCartId,
  rejectCrossOrigin,
  setCartCookie,
  storeErrorResponse,
} from "@/lib/cart-session";
import { addLineItem, createCart, getCart } from "@/lib/medusa-store";
import { isStoreId, parseQuantity } from "@/lib/storefront.mjs";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const blocked = rejectCrossOrigin(request);
  if (blocked) return blocked;

  let payload: { variantId?: unknown; quantity?: unknown };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Send the request as valid JSON." }, { status: 400 });
  }

  const quantity = parseQuantity(payload?.quantity);
  if (!isStoreId("variant", payload?.variantId) || quantity === null) {
    return NextResponse.json({ error: "Choose an option and a quantity from 1 to 10." }, { status: 400 });
  }

  try {
    let cartId = readCartId();
    // A cart that was already checked out (or deleted) is replaced transparently.
    if (cartId) {
      const existing = await getCart(cartId);
      if (!existing) cartId = null;
      else if (existing.items.some((item) => item.isGiftCard)) {
        return NextResponse.json(
          { error: "Complete or remove the gift card before adding shipped products." },
          { status: 409 },
        );
      }
    }
    const isNewCart = !cartId;
    if (!cartId) cartId = await createCart();

    await addLineItem(cartId, payload.variantId, quantity);
    const cart = await getCart(cartId);

    const response = NextResponse.json({ itemCount: cart?.itemCount ?? 0 });
    if (isNewCart) setCartCookie(response, cartId);
    return response;
  } catch (error) {
    return storeErrorResponse(error);
  }
}
