import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { fulfillmentUpdateSchema } from "@repo/marketplace-contracts";
import { audit, marketplaceError, marketplaceIdentity, marketplaceService, requireIdempotency, sellerForUser } from "../../../../../lib/marketplace-api";

export async function POST(request: MedusaRequest, response: MedusaResponse) {
  try {
    const identity = marketplaceIdentity(request);
    const idempotencyKey = requireIdempotency(request);
    const input = fulfillmentUpdateSchema.parse(request.body);
    const service = marketplaceService(request);
    const seller = await sellerForUser(service, identity.userId);
    if (!seller || ["SUSPENDED", "CLOSED"].includes(seller.status)) return response.status(403).json({ code: "seller_required", message: "Active seller access is required." });
    const orders = await service.listSellerOrders({ order_number: input.sellerOrderNumber, seller_id: seller.id }, { take: 1 });
    const order = orders[0];
    if (!order) return response.status(404).json({ code: "not_found", message: "Seller order not found." });
    const prior = await service.listMarketplaceAuditEvents({ idempotency_key: idempotencyKey }, { take: 1 });
    if (prior.length) return response.json({ order, replayed: true });
    if (!["PAID", "PROCESSING"].includes(order.state)) return response.status(409).json({ code: "invalid_transition", message: "This order cannot be shipped from its current state." });
    const updated = await service.updateSellerOrders({ id: order.id, state: "SHIPPED", carrier: input.carrier, tracking_number: input.trackingNumber, shipped_at: new Date() });
    const siblingOrders = await service.listSellerOrders({ marketplace_order_id: order.marketplace_order_id });
    if (siblingOrders.every((item) => item.id === order.id || ["SHIPPED", "DELIVERED"].includes(item.state))) {
      await service.updateMarketplaceOrders({ id: order.marketplace_order_id, status: "SHIPPED" });
    }
    await audit(service, { actorType: "SELLER", actorReference: identity.userId, action: "order.ship", targetType: "seller-order", targetId: order.id, requestId: identity.requestId, idempotencyKey, before: { state: order.state }, after: { state: updated.state, carrier: input.carrier } });
    response.json({ order: updated });
  } catch (error) { marketplaceError(response, error); }
}
