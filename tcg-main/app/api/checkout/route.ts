import { NextRequest, NextResponse } from "next/server";
import {
  clearCartCookie,
  readCartId,
  rejectCrossOrigin,
  setOrderCookie,
  storeErrorResponse,
} from "@/lib/cart-session";
import {
  completeCheckout,
  getCart,
  validateGiftCardCredits,
} from "@/lib/medusa-store";
import { validateCheckoutPayload } from "@/lib/storefront.mjs";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const blocked = rejectCrossOrigin(request);
  if (blocked) return blocked;

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Send the form as valid JSON." },
      { status: 400 },
    );
  }

  const cartId = readCartId();
  if (!cartId) {
    return NextResponse.json(
      { error: "Your cart is empty.", code: "empty" },
      { status: 400 },
    );
  }

  try {
    const cart = await getCart(cartId);
    if (!cart || cart.items.length === 0) {
      return NextResponse.json(
        { error: "Your cart is empty.", code: "empty" },
        { status: 400 },
      );
    }

    const validation = validateCheckoutPayload(payload, {
      requiresShipping: cart.requiresShipping,
    });
    if (!validation.ok) {
      return NextResponse.json(
        { error: validation.error, field: validation.field },
        { status: 400 },
      );
    }

    if (cart.creditLineTotal > 0) await validateGiftCardCredits(cartId);

    const orderId = await completeCheckout(
      cartId,
      validation.data,
      cart.requiresShipping,
    );
    const response = NextResponse.json({ ok: true });
    setOrderCookie(response, orderId);
    clearCartCookie(response);
    return response;
  } catch (error) {
    return storeErrorResponse(error);
  }
}
