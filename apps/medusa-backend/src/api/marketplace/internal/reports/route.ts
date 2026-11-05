import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { marketplaceReportInputSchema } from "@repo/marketplace-contracts";
import { audit, marketplaceError, marketplaceIdentity, marketplaceService, requireIdempotency } from "../../../../lib/marketplace-api";

export async function POST(request: MedusaRequest, response: MedusaResponse) {
  try {
    const identity = marketplaceIdentity(request);
    const idempotencyKey = requireIdempotency(request);
    const input = marketplaceReportInputSchema.parse(request.body);
    const service = marketplaceService(request);
    const prior = await service.listMarketplaceAuditEvents({ idempotency_key: idempotencyKey }, { take: 1 });
    if (prior.length) return response.json({ reportId: prior[0].target_id, replayed: true });
    if (input.targetType === "OFFER") await service.retrieveCardOffer(input.targetId);
    else if (input.targetType === "SELLER") await service.retrieveMarketplaceSeller(input.targetId);
    else await service.retrieveMarketplaceOrder(input.targetId);
    const report = await service.createMarketplaceReports({
      reporter_reference: identity.userId,
      target_type: input.targetType,
      target_id: input.targetId,
      reason: input.reason,
      details: input.details,
      status: "OPEN",
    });
    await audit(service, {
      actorType: "BUYER", actorReference: identity.userId, action: "report.create",
      targetType: "report", targetId: report.id, requestId: identity.requestId,
      idempotencyKey, after: { reportedType: input.targetType, reportedId: input.targetId, reason: input.reason },
    });
    response.status(201).json({ reportId: report.id });
  } catch (error) { marketplaceError(response, error); }
}
