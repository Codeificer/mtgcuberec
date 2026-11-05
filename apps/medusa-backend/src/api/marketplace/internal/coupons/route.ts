import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { couponInputSchema } from "@repo/marketplace-contracts";
import {
  audit,
  marketplaceError,
  marketplaceIdentity,
  marketplaceService,
  requireIdempotency,
  sellerForUser,
} from "../../../../lib/marketplace-api";

export async function GET(request: MedusaRequest, response: MedusaResponse) {
  try {
    const identity = marketplaceIdentity(request);
    const service = marketplaceService(request);
    const seller = await sellerForUser(service, identity.userId);
    if (!seller) return response.json({ coupons: [] });
    const coupons = await service.listMarketplaceCoupons(
      { seller_id: seller.id },
      { take: 100, order: { created_at: "DESC" } },
    );
    const targets = coupons.length
      ? await service.listMarketplaceCouponTargets({
          coupon_id: coupons.map((coupon) => coupon.id),
        })
      : [];
    response.json({
      coupons: coupons.map((coupon) => ({
        ...coupon,
        offerIds: targets
          .filter((target) => target.coupon_id === coupon.id)
          .map((target) => target.offer_id),
      })),
    });
  } catch (error) {
    marketplaceError(response, error);
  }
}

export async function POST(request: MedusaRequest, response: MedusaResponse) {
  try {
    const identity = marketplaceIdentity(request);
    const idempotencyKey = requireIdempotency(request);
    const input = couponInputSchema.parse(request.body);
    const service = marketplaceService(request);
    const seller = await sellerForUser(service, identity.userId);
    if (!seller || !["ACTIVE", "PAUSED"].includes(seller.status))
      return response.status(403).json({
        code: "seller_required",
        message: "An active seller profile is required to create coupons.",
      });
    const priorAudit = await service.listMarketplaceAuditEvents(
      { idempotency_key: idempotencyKey },
      { take: 1 },
    );
    if (priorAudit[0]?.target_id) {
      const replayed = await service
        .retrieveMarketplaceCoupon(priorAudit[0].target_id)
        .catch(() => null);
      if (replayed?.seller_id === seller.id)
        return response.json({ coupon: replayed, replayed: true });
    }
    const duplicate = await service.listMarketplaceCoupons(
      { seller_id: seller.id, code: input.code },
      { take: 1 },
    );
    if (duplicate.length)
      return response.status(409).json({
        code: "coupon_code_exists",
        message: "This shop already has a coupon with that code.",
      });
    if (input.offerIds.length) {
      const offers = await service.listCardOffers({ id: input.offerIds });
      if (
        offers.length !== new Set(input.offerIds).size ||
        offers.some((offer) => offer.seller_id !== seller.id)
      )
        return response.status(400).json({
          code: "invalid_coupon_targets",
          message: "Every coupon listing must belong to this shop.",
        });
    }
    const coupon = await service.createMarketplaceCoupons({
      seller_id: seller.id,
      code: input.code,
      name: input.name,
      status: "ACTIVE",
      discount_type: input.discountType,
      discount_value: input.discountValue,
      currency: input.currency,
      scope: input.scope,
      minimum_subtotal_minor: input.minimumSubtotalMinor,
      maximum_discount_minor: input.maximumDiscountMinor,
      starts_at: input.startsAt ? new Date(input.startsAt) : null,
      ends_at: input.endsAt ? new Date(input.endsAt) : null,
      redemption_limit: input.redemptionLimit,
      per_buyer_limit: input.perBuyerLimit,
      redemption_count: 0,
      version: 1,
      free_shipping: input.freeShipping,
    } as any);
    for (const offerId of new Set(input.offerIds))
      await service.createMarketplaceCouponTargets({
        coupon_id: coupon.id,
        offer_id: offerId,
      });
    await audit(service, {
      actorType: "SELLER",
      actorReference: identity.userId,
      action: "coupon.create",
      targetType: "coupon",
      targetId: coupon.id,
      requestId: identity.requestId,
      idempotencyKey,
      after: { ...coupon, offerIds: input.offerIds },
    });
    response
      .status(201)
      .json({ coupon: { ...coupon, offerIds: input.offerIds } });
  } catch (error) {
    marketplaceError(response, error);
  }
}
