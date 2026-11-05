import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { marketplaceCartUpdateSchema } from "@repo/marketplace-contracts";
import { audit, marketplaceError, marketplaceIdentity, marketplaceService, requireIdempotency } from "../../../../../../../lib/marketplace-api";

async function ownedLine(request: MedusaRequest) {
  const identity = marketplaceIdentity(request);
  const service = marketplaceService(request);
  const line = await service.retrieveMarketplaceCartItem(request.params.lineId).catch(() => null);
  if (!line || line.cart_reference !== request.params.cartReference || line.buyer_reference !== identity.userId) return null;
  return { identity, service, line };
}

export async function PATCH(request: MedusaRequest, response: MedusaResponse) {
  try {
    const idempotencyKey = requireIdempotency(request);
    const found = await ownedLine(request);
    if (!found) return response.status(404).json({ code: "not_found", message: "Cart item not found." });
    const prior = await found.service.listMarketplaceAuditEvents({ idempotency_key: idempotencyKey }, { take: 1 });
    if (prior.length) return response.json({ line: found.line, replayed: true });
    const input = marketplaceCartUpdateSchema.parse(request.body);
    const offer = await found.service.retrieveCardOffer(found.line.offer_id);
    const seller = await found.service.retrieveMarketplaceSeller(offer.seller_id).catch(() => null);
    if (offer.status !== "ACTIVE" || !seller || seller.status !== "ACTIVE") return response.status(409).json({ code: "offer_unavailable", message: "This offer is no longer available." });
    const inventory = await found.service.retrieveSaleInventoryItem(offer.inventory_item_id);
    const available = Number(inventory.total_quantity) - Number(inventory.reserved_quantity);
    if (input.quantity > Math.min(available, Number(offer.maximum_quantity))) return response.status(409).json({ code: "insufficient_inventory", message: "That quantity is no longer available." });
    const line = await found.service.updateMarketplaceCartItems({ id: found.line.id, quantity: input.quantity, offer_version: Number(offer.version) });
    await audit(found.service, { actorType: "BUYER", actorReference: found.identity.userId, action: "cart.update", targetType: "cart-line", targetId: line.id, requestId: found.identity.requestId, idempotencyKey, before: { quantity: found.line.quantity }, after: { quantity: line.quantity } });
    response.json({ line });
  } catch (error) { marketplaceError(response, error); }
}

export async function DELETE(request: MedusaRequest, response: MedusaResponse) {
  try {
    const idempotencyKey = requireIdempotency(request);
    const identity = marketplaceIdentity(request);
    const service = marketplaceService(request);
    const prior = await service.listMarketplaceAuditEvents({ idempotency_key: idempotencyKey }, { take: 1 });
    if (prior.length) return response.json({ ok: true, replayed: true });
    const found = await ownedLine(request);
    if (!found) return response.status(404).json({ code: "not_found", message: "Cart item not found." });
    await found.service.deleteMarketplaceCartItems(found.line.id);
    await audit(found.service, { actorType: "BUYER", actorReference: identity.userId, action: "cart.remove", targetType: "cart-line", targetId: found.line.id, requestId: identity.requestId, idempotencyKey, before: { offerId: found.line.offer_id, quantity: found.line.quantity }, after: null });
    response.json({ ok: true });
  } catch (error) { marketplaceError(response, error); }
}
