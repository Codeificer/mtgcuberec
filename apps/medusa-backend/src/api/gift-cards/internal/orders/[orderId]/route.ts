import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  giftCardDto,
  giftCardError,
  giftCardService,
} from "../../../../../lib/gift-card-api";
import { GiftCardRuleError } from "../../../../../modules/gift-card/service";

export async function GET(request: MedusaRequest, response: MedusaResponse) {
  try {
    const orderId = String(request.params.orderId ?? "");
    if (!/^order_[A-Za-z0-9]{10,64}$/.test(orderId))
      throw new GiftCardRuleError("not_found", "Order not found.", 404);
    const service = giftCardService(request);
    const cards = await service.listGiftCards({ order_id: orderId } as any, {
      order: { created_at: "ASC" },
    });
    response.json({
      giftCards: cards.map((card: any) => giftCardDto(service, card)),
    });
  } catch (error) {
    giftCardError(response, error);
  }
}
