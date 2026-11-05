import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { marketplaceOrderRequestSchema } from "@repo/marketplace-contracts";
import { audit, marketplaceError, marketplaceIdentity, marketplaceService, requireIdempotency } from "../../../../../lib/marketplace-api";
import { MarketplaceRuleError } from "../../../../../modules/marketplace/service";

export async function POST(request: MedusaRequest, response: MedusaResponse) {
  try {
    const identity = marketplaceIdentity(request);
    const idempotencyKey = requireIdempotency(request);
    const input = marketplaceOrderRequestSchema.parse(request.body);
    const service = marketplaceService(request);
    const prior = await service.listMarketplaceAuditEvents({ idempotency_key: idempotencyKey }, { take: 1 });
    if (prior.length) return response.json({ orderId: input.orderId, replayed: true });
    const order = await service.retrieveMarketplaceOrder(input.orderId).catch(() => null);
    if (!order || order.buyer_reference !== identity.userId) throw new MarketplaceRuleError("not_found", "Order not found.", 404);
    const sellerOrders = await service.listSellerOrders({ marketplace_order_id: order.id });
    const allowed = input.requestType === "CANCELLATION"
      ? ["PLACED", "PROCESSING"].includes(order.status) && sellerOrders.every((child) => !child.shipped_at && !["SHIPPED", "DELIVERED"].includes(child.state))
      : ["PLACED", "PROCESSING", "SHIPPED", "DELIVERED"].includes(order.status);
    if (!allowed) throw new MarketplaceRuleError("request_not_allowed", "This order cannot accept that request.", 409);
    const report = await service.createMarketplaceReports({ reporter_reference: identity.userId, target_type: "ORDER", target_id: order.id, reason: "ORDER_PROBLEM", details: `${input.requestType}: ${input.reason}`, status: "OPEN" });
    await service.updateMarketplaceOrders({ id: order.id, status: `${input.requestType}_REQUESTED` });
    for (const child of sellerOrders) await service.updateSellerOrders({ id: child.id, state: "DISPUTED", exception_reason: `${input.requestType}: ${input.reason}` });
    await audit(service, { actorType: "BUYER", actorReference: identity.userId, action: `order.${input.requestType.toLowerCase()}.request`, targetType: "order", targetId: order.id, requestId: identity.requestId, idempotencyKey, before: { status: order.status }, after: { status: `${input.requestType}_REQUESTED`, reportId: report.id } });
    response.status(202).json({ orderId: order.id, status: `${input.requestType}_REQUESTED`, reportId: report.id });
  } catch (error) { marketplaceError(response, error); }
}
