import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { GIFT_CARD_MODULE } from "../modules/gift-card";
import GiftCardModuleService, {
  GiftCardRuleError,
} from "../modules/gift-card/service";

export function giftCardService(request: MedusaRequest): GiftCardModuleService {
  return request.scope.resolve<GiftCardModuleService>(GIFT_CARD_MODULE);
}

export function giftCardError(response: MedusaResponse, error: unknown) {
  if (error instanceof GiftCardRuleError) {
    return response
      .status(error.status)
      .json({ code: error.code, message: error.message });
  }
  const message =
    error instanceof Error && process.env.NODE_ENV !== "production"
      ? error.message
      : "The gift-card request could not be completed.";
  return response.status(500).json({ code: "gift_card_error", message });
}

export function giftCardDto(
  service: GiftCardModuleService,
  card: Record<string, any>,
) {
  const revealed = service.reveal(card);
  return {
    id: card.id,
    amount: Number(card.initial_balance),
    balance: Number(card.balance),
    currency: String(card.currency),
    code: revealed.code,
    accessToken: revealed.accessToken,
    deliveryMethod: card.delivery_method,
    recipientName: card.recipient_name,
    recipientEmail: card.recipient_email,
    senderName: card.sender_name,
    message: card.message,
    status: card.status,
    activatedAt: new Date(card.activated_at).toISOString(),
  };
}
