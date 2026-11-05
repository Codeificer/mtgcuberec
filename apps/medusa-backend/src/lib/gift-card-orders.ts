import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { createEmailService, escapeHtml } from "@repo/email";
import { purchaseFromLineMetadata } from "@repo/gift-cards";
import { GIFT_CARD_MODULE } from "../modules/gift-card";
import type GiftCardModuleService from "../modules/gift-card/service";

type OrderRow = Record<string, any>;

export async function orderForPayment(
  container: MedusaContainer,
  paymentId: string,
): Promise<OrderRow | null> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data: payments } = await query.graph({
    entity: "payment",
    fields: ["id", "payment_collection_id"],
    filters: { id: paymentId },
  });
  const paymentCollectionId = payments[0]?.payment_collection_id;
  if (!paymentCollectionId) return null;
  const { data: links } = await query.graph({
    entity: "order_payment_collection",
    fields: ["order_id"],
    filters: { payment_collection_id: paymentCollectionId },
  });
  return links[0]?.order_id
    ? loadGiftCardOrder(container, links[0].order_id as string)
    : null;
}

export async function loadGiftCardOrder(
  container: MedusaContainer,
  orderId: string,
): Promise<OrderRow | null> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data: orders } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "email",
      "currency_code",
      "total",
      "payment_status",
      "items.id",
      "items.quantity",
      "items.unit_price",
      "items.is_giftcard",
      "items.metadata",
    ],
    filters: { id: orderId },
  });
  return orders[0] ?? null;
}

export async function cartIdForOrder(
  container: MedusaContainer,
  orderId: string,
): Promise<string | null> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data: links } = await query.graph({
    entity: "order_cart",
    fields: ["cart_id"],
    filters: { order_id: orderId },
  });
  return (links[0]?.cart_id as string | undefined) ?? null;
}

export async function activateOrderGiftCards(
  container: MedusaContainer,
  order: OrderRow,
) {
  if (order.payment_status !== "captured") return [];
  const service = container.resolve<GiftCardModuleService>(GIFT_CARD_MODULE);
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER) as any;
  const activated: Record<string, any>[] = [];

  for (const line of order.items ?? []) {
    if (!line.is_giftcard) continue;
    const purchase = purchaseFromLineMetadata(line.metadata);
    if (!purchase) {
      logger.error(
        `[gift-card] Order ${order.id} has invalid gift-card metadata on line ${line.id}.`,
      );
      continue;
    }
    for (
      let sequence = 0;
      sequence < Number(line.quantity ?? 1);
      sequence += 1
    ) {
      const card = await service.issueGiftCard({
        orderId: order.id,
        orderLineId: line.id,
        sequence,
        amount: Number(line.unit_price),
        currency: String(order.currency_code ?? "usd"),
        ...purchase,
      });
      if (card) activated.push(card);
    }
  }

  const emailService = createEmailService({
    server: process.env.EMAIL_SERVER,
    defaultFrom: process.env.EMAIL_FROM ?? "noreply@tcgrec.app",
  });
  const publicUrl = (
    process.env.TCGREC_PUBLIC_URL ?? "http://localhost:3003"
  ).replace(/\/+$/, "");
  for (const card of activated) {
    const deliveryEmail =
      card.delivery_method === "EMAIL" ? card.recipient_email : order.email;
    if (!deliveryEmail || card.emailed_at) continue;
    if (!emailService.configured) {
      logger.warn(
        `[gift-card] SMTP is not configured; active card ${card.id} was not emailed.`,
      );
      continue;
    }
    const revealed = service.reveal(card);
    const printUrl = `${publicUrl}/gift-cards/${encodeURIComponent(revealed.accessToken)}/print`;
    try {
      await emailService.send({
        to: deliveryEmail,
        subject:
          card.delivery_method === "EMAIL"
            ? `${card.sender_name} sent you a TCGRec gift card`
            : "Your TCGRec gift card is ready to print",
        text: `${card.recipient_name},\n\n${card.sender_name} sent you a ${Number(card.initial_balance).toFixed(2)} ${String(card.currency).toUpperCase()} TCGRec gift card.${card.message ? `\n\n${card.message}` : ""}\n\nCode: ${revealed.code}\nPrint or view: ${printUrl}`,
        html: `<div style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;padding:28px;color:#07151b">
          <p style="color:#129d88;font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase">A TCGRec gift for you</p>
          <h1 style="font-size:28px">${escapeHtml(card.recipient_name)}, choose something great.</h1>
          <p><strong>${escapeHtml(card.sender_name)}</strong> sent you a ${escapeHtml(Number(card.initial_balance).toFixed(2))} ${escapeHtml(String(card.currency).toUpperCase())} gift card.</p>
          ${card.message ? `<blockquote style="margin:24px 0;padding:18px;border-left:4px solid #25c3a7;background:#eefbf8">${escapeHtml(card.message)}</blockquote>` : ""}
          <p style="font-size:13px;color:#657078">Gift card code</p>
          <p style="font-family:monospace;font-size:24px;font-weight:700;letter-spacing:.06em">${escapeHtml(revealed.code)}</p>
          <p><a href="${escapeHtml(printUrl)}" style="display:inline-block;padding:12px 18px;border-radius:8px;background:#07151b;color:white;text-decoration:none">View or print gift card</a></p>
          <p style="font-size:12px;color:#657078">This card was activated only after the purchaser's payment was captured.</p>
        </div>`,
      });
      await service.updateGiftCards({
        id: card.id,
        emailed_at: new Date(),
      } as any);
    } catch (error) {
      logger.error(
        `[gift-card] Email delivery failed for ${card.id}: ${error instanceof Error ? error.message : "unknown error"}`,
      );
    }
  }
  return activated;
}
