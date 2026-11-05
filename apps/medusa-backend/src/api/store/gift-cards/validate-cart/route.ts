import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { giftCardError, giftCardService } from "../../../../lib/gift-card-api";
import { GiftCardRuleError } from "../../../../modules/gift-card/service";

export async function POST(request: MedusaRequest, response: MedusaResponse) {
  try {
    const cartId =
      typeof (request.body as any)?.cartId === "string"
        ? (request.body as any).cartId
        : "";
    if (!/^cart_[A-Za-z0-9]{10,64}$/.test(cartId))
      throw new GiftCardRuleError("invalid_cart", "The cart is invalid.");
    const reservations = await giftCardService(
      request,
    ).listGiftCardReservations({
      cart_id: cartId,
      status: ["ACTIVE", "ORDERED"],
    } as any);
    if (
      reservations.some(
        (item: any) =>
          item.status === "ACTIVE" &&
          new Date(item.expires_at).getTime() <= Date.now(),
      )
    ) {
      throw new GiftCardRuleError(
        "gift_card_expired",
        "The gift card hold expired. Apply the code again before checkout.",
        409,
      );
    }
    response.json({ ok: true });
  } catch (error) {
    giftCardError(response, error);
  }
}
