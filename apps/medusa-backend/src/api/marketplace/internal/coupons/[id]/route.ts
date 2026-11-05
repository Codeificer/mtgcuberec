import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { couponActionSchema } from "@repo/marketplace-contracts";
import {
  audit,
  marketplaceError,
  marketplaceIdentity,
  marketplaceService,
  requireIdempotency,
  sellerForUser,
} from "../../../../../lib/marketplace-api";

export async function PATCH(request: MedusaRequest, response: MedusaResponse) {
  try {
    const identity = marketplaceIdentity(request);
    const idempotencyKey = requireIdempotency(request);
    const input = couponActionSchema.parse(request.body);
    const service = marketplaceService(request);
    const seller = await sellerForUser(service, identity.userId);
    const coupon = await service
      .retrieveMarketplaceCoupon(request.params.id)
      .catch(() => null);
    if (!seller || !coupon || coupon.seller_id !== seller.id)
      return response
        .status(404)
        .json({ code: "not_found", message: "Coupon not found." });
    if (Number(coupon.version) !== input.version)
      return response.status(409).json({
        code: "coupon_changed",
        message: "This coupon changed. Refresh and try again.",
      });
    const updated = await service.updateMarketplaceCoupons({
      id: coupon.id,
      status: input.status,
      version: Number(coupon.version) + 1,
    });
    await audit(service, {
      actorType: "SELLER",
      actorReference: identity.userId,
      action: `coupon.${input.status.toLowerCase()}`,
      targetType: "coupon",
      targetId: coupon.id,
      requestId: identity.requestId,
      idempotencyKey,
      before: coupon,
      after: updated,
    });
    response.json({ coupon: updated });
  } catch (error) {
    marketplaceError(response, error);
  }
}
