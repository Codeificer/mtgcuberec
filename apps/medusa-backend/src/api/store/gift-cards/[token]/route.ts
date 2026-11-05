import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  giftCardDto,
  giftCardError,
  giftCardService,
} from "../../../../lib/gift-card-api";
import { GiftCardRuleError } from "../../../../modules/gift-card/service";

export async function GET(request: MedusaRequest, response: MedusaResponse) {
  try {
    const token = String(request.params.token ?? "");
    if (!/^[A-Za-z0-9_-]{32,64}$/.test(token))
      throw new GiftCardRuleError("not_found", "Gift card not found.", 404);
    const service = giftCardService(request);
    const card = await service.cardByAccessToken(token);
    if (!card || card.status === "VOID")
      throw new GiftCardRuleError("not_found", "Gift card not found.", 404);
    response.json({ giftCard: giftCardDto(service, card as any) });
  } catch (error) {
    giftCardError(response, error);
  }
}
