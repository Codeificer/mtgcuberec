import { NextRequest, NextResponse } from "next/server";
import { readCartId, rejectCrossOrigin, storeErrorResponse } from "@/lib/cart-session";
import { getCart, removeLineItem, updateLineItem } from "@/lib/medusa-store";
import { isStoreId, parseQuantity } from "@/lib/storefront.mjs";

export const runtime = "nodejs";

type Context = { params: { lineId: string } };

async function summary(cartId: string) {
  const cart = await getCart(cartId);
  return NextResponse.json({ itemCount: cart?.itemCount ?? 0 });
}

export async function PATCH(request: NextRequest, { params }: Context) {
  const blocked = rejectCrossOrigin(request);
  if (blocked) return blocked;

  const cartId = readCartId();
  if (!cartId || !isStoreId("line", params.lineId)) {
    return NextResponse.json({ error: "We couldn't find that item." }, { status: 404 });
  }

  let payload: { quantity?: unknown };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Send the request as valid JSON." }, { status: 400 });
  }
  const quantity = parseQuantity(payload?.quantity);
  if (quantity === null) {
    return NextResponse.json({ error: "Choose a quantity from 1 to 10." }, { status: 400 });
  }

  try {
    await updateLineItem(cartId, params.lineId, quantity);
    return await summary(cartId);
  } catch (error) {
    return storeErrorResponse(error);
  }
}

export async function DELETE(request: NextRequest, { params }: Context) {
  const blocked = rejectCrossOrigin(request);
  if (blocked) return blocked;

  const cartId = readCartId();
  if (!cartId || !isStoreId("line", params.lineId)) {
    return NextResponse.json({ error: "We couldn't find that item." }, { status: 404 });
  }

  try {
    await removeLineItem(cartId, params.lineId);
    return await summary(cartId);
  } catch (error) {
    return storeErrorResponse(error);
  }
}
