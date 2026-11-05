import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { GIFT_CARD_MODULE } from "../modules/gift-card";
import type GiftCardModuleService from "../modules/gift-card/service";
import {
  activateOrderGiftCards,
  orderForPayment,
} from "../lib/gift-card-orders";

export default async function giftCardPaymentCaptured({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  const order = await orderForPayment(container, data.id);
  if (!order) return;
  const service = container.resolve<GiftCardModuleService>(GIFT_CARD_MODULE);
  await service.consumeOrder(order.id);
  await activateOrderGiftCards(container, order);
}

export const config: SubscriberConfig = { event: "payment.captured" };
