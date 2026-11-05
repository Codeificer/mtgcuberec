import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  boundedPage,
  marketplaceError,
  marketplaceService,
  publicOfferDtos,
} from "../../../../lib/marketplace-api";

export async function GET(request: MedusaRequest, response: MedusaResponse) {
  try {
    const { limit, offset } = boundedPage(request);
    const result = await publicOfferDtos(marketplaceService(request), {
      search: typeof request.query.q === "string" ? request.query.q : undefined,
      gameSlug:
        typeof request.query.game === "string" ? request.query.game : undefined,
      printingId:
        typeof request.query.printingId === "string"
          ? request.query.printingId
          : undefined,
      cardName:
        typeof request.query.cardName === "string"
          ? request.query.cardName
          : undefined,
      sellerSlug:
        typeof request.query.seller === "string"
          ? request.query.seller
          : undefined,
      condition:
        typeof request.query.condition === "string"
          ? request.query.condition
          : undefined,
      finish:
        typeof request.query.finish === "string"
          ? request.query.finish
          : undefined,
      language:
        typeof request.query.language === "string"
          ? request.query.language
          : undefined,
      itemType:
        typeof request.query.itemType === "string"
          ? request.query.itemType
          : undefined,
      category:
        typeof request.query.category === "string"
          ? request.query.category
          : undefined,
      sort:
        typeof request.query.sort === "string" ? request.query.sort : undefined,
      limit,
      offset,
    });
    response.json(result);
  } catch (error) {
    marketplaceError(response, error);
  }
}
