import { NextRequest, NextResponse } from "next/server";
import { normalizeGiftCardCode } from "@repo/gift-cards";
import {
  readCartId,
  rejectCrossOrigin,
  storeErrorResponse,
} from "@/lib/cart-session";
import { applyGiftCard } from "@/lib/medusa-store";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const blocked = rejectCrossOrigin(request);
  if (blocked) return blocked;
  const cartId = readCartId();
  if (!cartId)
    return NextResponse.json({ error: "Your cart is empty." }, { status: 400 });
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Send the form as valid JSON." },
      { status: 400 },
    );
  }
  const code = normalizeGiftCardCode((input as any)?.code);
  if (!code)
    return NextResponse.json(
      { error: "Enter a valid gift card code." },
      { status: 400 },
    );
  try {
    return NextResponse.json(await applyGiftCard(cartId, code));
  } catch (error) {
    return storeErrorResponse(error);
  }
}
