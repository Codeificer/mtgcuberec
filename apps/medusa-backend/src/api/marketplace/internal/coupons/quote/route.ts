import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { couponQuoteSchema } from "@repo/marketplace-contracts";
import {
  marketplaceError,
  marketplaceIdentity,
  marketplaceService,
} from "../../../../../lib/marketplace-api";

export async function POST(request: MedusaRequest, response: MedusaResponse) {
  try {
    const identity = marketplaceIdentity(request);
    const input = couponQuoteSchema.parse(request.body);
    const quote = await marketplaceService(request).quoteCoupon({
      buyerReference: identity.userId,
      ...input,
    });
    response.json({
      coupon: {
        code: quote.code,
        name: quote.name,
        scope: quote.scope,
        discountMinor: quote.discountMinor,
        eligibleSubtotalMinor: quote.eligibleSubtotalMinor,
        currency: quote.currency,
      },
    });
  } catch (error) {
    marketplaceError(response, error);
  }
}
