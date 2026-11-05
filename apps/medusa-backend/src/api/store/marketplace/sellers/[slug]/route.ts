import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  boundedPage,
  marketplaceError,
  marketplaceService,
  publicOfferDtos,
} from "../../../../../lib/marketplace-api";

export async function GET(request: MedusaRequest, response: MedusaResponse) {
  try {
    const service = marketplaceService(request);
    const sellers = await service.listMarketplaceSellers(
      { slug: request.params.slug },
      { take: 1 },
    );
    const seller = sellers[0];
    if (!seller || !["ACTIVE", "PAUSED"].includes(seller.status))
      return response
        .status(404)
        .json({ code: "not_found", message: "Seller not found." });
    const { limit, offset } = boundedPage(request);
    const offers = await publicOfferDtos(service, {
      sellerSlug: seller.slug,
      search: typeof request.query.q === "string" ? request.query.q : undefined,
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
    const feedback = await service.listSellerFeedbacks(
      { seller_id: seller.id },
      { take: 20, order: { published_at: "DESC" } },
    );
    response.json({
      seller: {
        slug: seller.slug,
        displayName: seller.display_name,
        countryCode: seller.country_code,
        ratingAverage: Number(seller.rating_average),
        ratingCount: Number(seller.rating_count),
        returnPolicy: seller.return_policy,
        vacationEnabled: seller.vacation_enabled,
        vacationMessage: seller.vacation_message,
      },
      feedback: feedback.map((item) => ({
        id: item.id,
        rating: Number(item.rating),
        comment: item.comment,
        itemAsDescribed: item.item_as_described,
        createdAt: new Date(item.published_at).toISOString(),
      })),
      ...offers,
    });
  } catch (error) {
    marketplaceError(response, error);
  }
}
