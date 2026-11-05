import { NextRequest, NextResponse } from "next/server";
import { parseGiftCardPurchase } from "@repo/gift-cards";
import {
  readCartId,
  rejectCrossOrigin,
  setCartCookie,
  storeErrorResponse,
} from "@/lib/cart-session";
import { addGiftCardLine, createCart, getCart } from "@/lib/medusa-store";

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
  const purchase = parseGiftCardPurchase(payload);
  if (!purchase.ok)
    return NextResponse.json(
      { error: purchase.error, field: purchase.field },
      { status: 400 },
    );
  try {
    let cartId = readCartId();
    if (cartId && !(await getCart(cartId))) cartId = null;
    const isNewCart = !cartId;
    if (!cartId) cartId = await createCart();
    await addGiftCardLine(cartId, purchase.data);
    const cart = await getCart(cartId);
    const response = NextResponse.json({ itemCount: cart?.itemCount ?? 1 });
    if (isNewCart) setCartCookie(response, cartId);
    return response;
  } catch (error) {
    return storeErrorResponse(error);
  }
}
