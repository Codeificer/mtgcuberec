import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { offerUpdateSchema } from "@repo/marketplace-contracts";
import { audit, marketplaceError, marketplaceIdentity, marketplaceService, ownedOffer, requireIdempotency } from "../../../../../lib/marketplace-api";

export async function PATCH(request: MedusaRequest, response: MedusaResponse) {
  try {
    const identity = marketplaceIdentity(request);
    const idempotencyKey = requireIdempotency(request);
    const input = offerUpdateSchema.parse(request.body);
    const service = marketplaceService(request);
    const { seller, offer } = await ownedOffer(service, identity.userId, request.params.id);
    if (["SUSPENDED", "CLOSED"].includes(seller.status)) return response.status(403).json({ code: "seller_inactive", message: "This seller account cannot edit listings." });
    const prior = await service.listMarketplaceAuditEvents({ idempotency_key: idempotencyKey }, { take: 1 });
    if (prior.length) return response.json({ offer, replayed: true });
    if (Number(offer.version) !== input.version) return response.status(409).json({ code: "version_conflict", message: "The offer changed. Refresh and try again." });
    if (input.shippingProfileId) {
      const profile = await service.retrieveSellerShippingProfile(input.shippingProfileId).catch(() => null);
      if (!profile || profile.seller_id !== seller.id || !profile.active) return response.status(400).json({ code: "shipping_required", message: "Choose an active shipping profile." });
    }
    const updated = await service.updateCardOffers({
      id: offer.id,
      ...(input.unitPriceMinor !== undefined ? { unit_price_minor: input.unitPriceMinor } : {}),
      ...(input.minimumQuantity !== undefined ? { minimum_quantity: input.minimumQuantity } : {}),
      ...(input.maximumQuantity !== undefined ? { maximum_quantity: input.maximumQuantity } : {}),
      ...(input.shippingProfileId ? { shipping_profile_id: input.shippingProfileId } : {}),
      version: Number(offer.version) + 1,
    });
    await audit(service, { actorType: "SELLER", actorReference: identity.userId, action: "offer.update", targetType: "offer", targetId: offer.id, requestId: identity.requestId, idempotencyKey, before: offer, after: updated });
    response.json({ offer: updated });
  } catch (error) { marketplaceError(response, error); }
}
