import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  boundedPage,
  marketplaceError,
  marketplaceService,
  publicSellerDirectory,
} from "../../../../lib/marketplace-api";

export async function GET(request: MedusaRequest, response: MedusaResponse) {
  try {
    const { limit, offset } = boundedPage(request);
    const result = await publicSellerDirectory(marketplaceService(request), {
      search: typeof request.query.q === "string" ? request.query.q : undefined,
      countryCode:
        typeof request.query.country === "string"
          ? request.query.country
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
