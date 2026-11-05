import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { createCartCreditLinesWorkflow } from "@medusajs/medusa/core-flows";
import { giftCardError, giftCardService } from "../../../../lib/gift-card-api";
import { GiftCardRuleError } from "../../../../modules/gift-card/service";

export async function POST(request: MedusaRequest, response: MedusaResponse) {
  const service = giftCardService(request);
  let reservation: Record<string, any> | null = null;
  try {
    const body = (request.body ?? {}) as Record<string, unknown>;
    const cartId = typeof body.cartId === "string" ? body.cartId : "";
    const code = typeof body.code === "string" ? body.code : "";
    if (!/^cart_[A-Za-z0-9]{10,64}$/.test(cartId))
      throw new GiftCardRuleError("invalid_cart", "The cart is invalid.");
    const query = request.scope.resolve(ContainerRegistrationKeys.QUERY);
    const { data: carts } = await query.graph({
      entity: "cart",
      fields: [
        "id",
        "completed_at",
        "currency_code",
        "total",
        "items.is_giftcard",
        "credit_lines.*",
      ],
      filters: { id: cartId },
    });
    const cart = carts[0];
    if (!cart || cart.completed_at)
      throw new GiftCardRuleError(
        "invalid_cart",
        "The cart is no longer available.",
        409,
      );
    if (!cart.items?.length)
      throw new GiftCardRuleError(
        "empty_cart",
        "Add something to your cart first.",
        409,
      );
    if (cart.items.some((item: any) => item.is_giftcard)) {
      throw new GiftCardRuleError(
        "gift_card_purchase",
        "Gift cards cannot be used to purchase another gift card.",
        409,
      );
    }
    if (Number(cart.total) <= 0)
      throw new GiftCardRuleError(
        "paid",
        "This cart is already fully covered.",
        409,
      );

    reservation = await service.reserveGiftCard({
      code,
      cartId,
      amount: Number(cart.total),
      currency: String(cart.currency_code),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });
    const existing = cart.credit_lines?.find(
      (line: any) => line.reference_id === reservation?.id,
    );
    if (existing) {
      return response.json({
        applied: Number(existing.amount),
        lastFour: reservation.code_last_four,
      });
    }
    const { result } = await createCartCreditLinesWorkflow(request.scope).run({
      input: [
        {
          cart_id: cartId,
          amount: Number(reservation.amount),
          reference: "tcgrec_gift_card",
          reference_id: reservation.id,
          metadata: {
            gift_card_id: reservation.gift_card_id,
            last_four: reservation.code_last_four,
          },
        },
      ],
    });
    const creditLine = result[0];
    if (creditLine?.id)
      await service.attachCreditLine(reservation.id, creditLine.id);
    response.json({
      applied: Number(reservation.amount),
      lastFour: reservation.code_last_four,
    });
  } catch (error) {
    if (reservation?.id && !reservation.credit_line_id)
      await service.releaseReservation(reservation.id).catch(() => undefined);
    giftCardError(response, error);
  }
}
