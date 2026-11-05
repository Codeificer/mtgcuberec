import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { canTransitionOffer, type OfferStatus } from "@repo/marketplace-contracts";
import { audit, marketplaceError, marketplaceIdentity, marketplaceService, ownedOffer, requireIdempotency } from "../../../../../../lib/marketplace-api";

const transitions: Record<string, OfferStatus> = { publish: "ACTIVE", pause: "PAUSED", remove: "REMOVED" };

export async function POST(request: MedusaRequest, response: MedusaResponse) {
  try {
    const identity = marketplaceIdentity(request);
    const idempotencyKey = requireIdempotency(request);
    const service = marketplaceService(request);
    const { seller, offer } = await ownedOffer(service, identity.userId, request.params.id);
    const prior = await service.listMarketplaceAuditEvents({ idempotency_key: idempotencyKey }, { take: 1 });
    if (prior.length) return response.json({ offer, replayed: true });
    const target = transitions[request.params.action];
    if (!target || !canTransitionOffer(offer.status as OfferStatus, target)) return response.status(409).json({ code: "invalid_transition", message: "That listing state change is not allowed." });
    if (target === "ACTIVE") {
      const inventory = await service.retrieveSaleInventoryItem(offer.inventory_item_id);
      const profile = await service.retrieveSellerShippingProfile(offer.shipping_profile_id).catch(() => null);
      if (seller.status !== "ACTIVE" || !["COMPLETE", "SANDBOX_READY"].includes(seller.payout_onboarding_status) || !profile?.active || Number(inventory.total_quantity) - Number(inventory.reserved_quantity) < 1) {
        return response.status(409).json({ code: "seller_not_eligible", message: "Complete seller, payout, shipping, and inventory requirements before publishing." });
      }
    }
    const updated = await service.updateCardOffers({
      id: offer.id,
      status: target,
      version: Number(offer.version) + 1,
      ...(target === "ACTIVE" ? { published_at: new Date(), paused_at: null } : {}),
      ...(target === "PAUSED" ? { paused_at: new Date() } : {}),
    });
    await audit(service, { actorType: "SELLER", actorReference: identity.userId, action: `offer.${request.params.action}`, targetType: "offer", targetId: offer.id, requestId: identity.requestId, idempotencyKey, before: { status: offer.status }, after: { status: updated.status } });
    response.json({ offer: updated });
  } catch (error) { marketplaceError(response, error); }
}
