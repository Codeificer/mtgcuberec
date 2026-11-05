import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { marketplaceCartItemSchema } from "@repo/marketplace-contracts";
import { audit, marketplaceError, marketplaceIdentity, marketplaceService, requireIdempotency } from "../../../../../../lib/marketplace-api";

export async function POST(request: MedusaRequest, response: MedusaResponse) {
  try {
    const identity = marketplaceIdentity(request);
    const idempotencyKey = requireIdempotency(request);
    const input = marketplaceCartItemSchema.parse(request.body);
    const service = marketplaceService(request);
    const offer = await service.retrieveCardOffer(input.offerId).catch(() => null);
    if (!offer || offer.status !== "ACTIVE") return response.status(409).json({ code: "offer_unavailable", message: "This offer is no longer available." });
    if (input.expectedVersion !== undefined && Number(offer.version) !== input.expectedVersion) return response.status(409).json({ code: "offer_changed", message: "This offer changed. Review it before adding it to your cart." });
    const seller = await service.retrieveMarketplaceSeller(offer.seller_id).catch(() => null);
    if (!seller || seller.status !== "ACTIVE") return response.status(409).json({ code: "seller_unavailable", message: "This seller is not accepting purchases." });
    if (seller.user_id === identity.userId) return response.status(403).json({ code: "self_purchase", message: "You cannot purchase your own offer." });
    const inventory = await service.retrieveSaleInventoryItem(offer.inventory_item_id);
    const available = Number(inventory.total_quantity) - Number(inventory.reserved_quantity);
    if (input.quantity > available || input.quantity > Number(offer.maximum_quantity)) return response.status(409).json({ code: "insufficient_inventory", message: "That quantity is no longer available." });
    const existing = await service.listMarketplaceCartItems({ cart_reference: request.params.cartReference, buyer_reference: identity.userId, offer_id: offer.id }, { take: 1 });
    const prior = await service.listMarketplaceAuditEvents({ idempotency_key: idempotencyKey }, { take: 1 });
    if (prior.length && existing[0]) return response.json({ line: existing[0], replayed: true });
    const attribution = input.attribution ? {
      attribution_source: input.attribution.source,
      attribution_code: input.attribution.code,
      attribution_path: input.attribution.landingPath,
    } : {};
    const line = existing[0]
      ? await service.updateMarketplaceCartItems({ id: existing[0].id, quantity: Math.min(Number(existing[0].quantity) + input.quantity, available), offer_version: Number(offer.version), ...attribution })
      : await service.createMarketplaceCartItems({ cart_reference: request.params.cartReference, buyer_reference: identity.userId, offer_id: offer.id, seller_id: offer.seller_id, quantity: input.quantity, offer_version: Number(offer.version), ...attribution });
    await audit(service, { actorType: "BUYER", actorReference: identity.userId, action: "cart.add", targetType: "offer", targetId: offer.id, requestId: identity.requestId, idempotencyKey, after: { quantity: line.quantity, attributionCode: input.attribution?.code ?? null } });
    response.status(201).json({ line });
  } catch (error) { marketplaceError(response, error); }
}
