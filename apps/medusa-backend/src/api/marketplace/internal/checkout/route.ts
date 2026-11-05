import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { marketplaceCheckoutSchema } from "@repo/marketplace-contracts";
import {
  marketplaceError,
  marketplaceIdentity,
  marketplaceService,
  requireIdempotency,
} from "../../../../lib/marketplace-api";

export async function POST(request: MedusaRequest, response: MedusaResponse) {
  try {
    const identity = marketplaceIdentity(request);
    const idempotencyKey = requireIdempotency(request);
    const input = marketplaceCheckoutSchema.parse(request.body);
    if (process.env.MARKETPLACE_SANDBOX_MODE === "false") {
      return response
        .status(503)
        .json({
          code: "production_payments_not_implemented",
          message: "Real-money marketplace checkout is not enabled.",
        });
    }
    const configuredFee = Number(process.env.MARKETPLACE_FEE_BPS ?? 1000);
    const platformFeeBasisPoints = Number.isFinite(configuredFee)
      ? Math.min(3000, Math.max(0, Math.trunc(configuredFee)))
      : 1000;
    const order = await marketplaceService(request).checkoutSellerGroup({
      buyerReference: identity.userId,
      cartReference: input.cartReference,
      sellerId: input.sellerId,
      email: input.email,
      address: {
        firstName: input.firstName,
        lastName: input.lastName,
        address1: input.address1,
        address2: input.address2,
        city: input.city,
        region: input.region,
        postalCode: input.postalCode,
        countryCode: input.countryCode,
      },
      shippingServiceCode: input.shippingServiceCode,
      confirmedTotalMinor: input.confirmedTotalMinor,
      couponCode: input.couponCode,
      idempotencyKey,
      platformFeeBasisPoints,
    });
    response
      .status(201)
      .json({
        order: {
          id: order?.id,
          orderNumber: order?.order_number,
          totalMinor: Number(order?.total_minor),
          currency: order?.currency,
        },
        sandbox: process.env.MARKETPLACE_SANDBOX_MODE !== "false",
      });
  } catch (error) {
    marketplaceError(response, error);
  }
}
