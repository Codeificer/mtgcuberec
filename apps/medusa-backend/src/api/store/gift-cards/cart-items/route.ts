import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { addToCartWorkflow } from "@medusajs/medusa/core-flows";
import {
  GIFT_CARD_PRODUCT_HANDLE,
  giftCardLineMetadata,
  parseGiftCardPurchase,
} from "@repo/gift-cards";
import { giftCardError } from "../../../../lib/gift-card-api";
import { GiftCardRuleError } from "../../../../modules/gift-card/service";

export async function POST(request: MedusaRequest, response: MedusaResponse) {
  try {
    const body = (request.body ?? {}) as Record<string, unknown>;
    const cartId = typeof body.cartId === "string" ? body.cartId : "";
    if (!/^cart_[A-Za-z0-9]{10,64}$/.test(cartId)) {
      throw new GiftCardRuleError("invalid_cart", "The cart is invalid.");
    }
    const purchase = parseGiftCardPurchase(body);
    if (!purchase.ok)
      throw new GiftCardRuleError("invalid_purchase", purchase.error);
    const query = request.scope.resolve(ContainerRegistrationKeys.QUERY);
    const { data: carts } = await query.graph({
      entity: "cart",
      fields: ["id", "completed_at", "items.id"],
      filters: { id: cartId },
    });
    const cart = carts[0];
    if (!cart || cart.completed_at)
      throw new GiftCardRuleError(
        "invalid_cart",
        "The cart is no longer available.",
        409,
      );
    if (cart.items?.length) {
      throw new GiftCardRuleError(
        "gift_card_separate_order",
        "Purchase a gift card in its own order.",
        409,
      );
    }
    const { data: variants } = await query.graph({
      entity: "product_variant",
      fields: ["id", "product.handle", "product.is_giftcard"],
      filters: { id: purchase.data.variantId },
    });
    const variant = variants[0];
    if (
      !variant ||
      variant.product?.handle !== GIFT_CARD_PRODUCT_HANDLE ||
      !variant.product?.is_giftcard
    ) {
      throw new GiftCardRuleError(
        "invalid_variant",
        "Choose an available gift card amount.",
      );
    }
    await addToCartWorkflow(request.scope).run({
      input: {
        cart_id: cartId,
        items: [
          {
            variant_id: purchase.data.variantId,
            quantity: 1,
            requires_shipping: false,
            is_discountable: false,
            is_giftcard: true,
            metadata: giftCardLineMetadata(purchase.data),
          },
        ],
      },
    });
    response.status(201).json({ ok: true });
  } catch (error) {
    giftCardError(response, error);
  }
}
