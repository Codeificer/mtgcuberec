import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { GIFT_CARD_MODULE } from "../modules/gift-card";
import type GiftCardModuleService from "../modules/gift-card/service";
import {
  activateOrderGiftCards,
  cartIdForOrder,
  loadGiftCardOrder,
} from "../lib/gift-card-orders";

export default async function giftCardOrderPlaced({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  const order = await loadGiftCardOrder(container, data.id);
  if (!order) return;
  const service = container.resolve<GiftCardModuleService>(GIFT_CARD_MODULE);
  const cartId = await cartIdForOrder(container, order.id);
  if (cartId) {
    await service.markCartOrdered({
      cartId,
      orderId: order.id,
      consume: Number(order.total) <= 0,
    });
  }
  if (order.payment_status === "captured") {
    await service.consumeOrder(order.id);
    await activateOrderGiftCards(container, order);
  }
}

export const config: SubscriberConfig = { event: "order.placed" };
