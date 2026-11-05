import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { marketplaceCaseCreateSchema } from "@repo/marketplace-contracts";
import {
  audit,
  boundedPage,
  marketplaceCaseView,
  marketplaceError,
  marketplaceIdentity,
  marketplaceService,
  requireIdempotency,
  scanMarketplaceCaseRisk,
  sellerForUser,
} from "../../../../lib/marketplace-api";
import { MarketplaceRuleError } from "../../../../modules/marketplace/service";

export async function GET(request: MedusaRequest, response: MedusaResponse) {
  try {
    const identity = marketplaceIdentity(request);
    const service = marketplaceService(request);
    const { limit, offset } = boundedPage(request);
    const role = request.query.role === "seller" ? "seller" : "buyer";
    let filters: Record<string, unknown>;
    if (role === "seller") {
      const seller = await sellerForUser(service, identity.userId);
      if (!seller) return response.json({ cases: [], count: 0 });
      filters = { seller_id: seller.id };
    } else {
      filters = { buyer_reference: identity.userId };
    }
    const [cases, count] = await service.listAndCountMarketplaceCases(filters, {
      take: limit,
      skip: offset,
      order: { last_message_at: "DESC" },
    });
    const views = await Promise.all(
      cases.map((caseRow) => marketplaceCaseView(service, caseRow)),
    );
    return response.json({ cases: views, count });
  } catch (error) {
    marketplaceError(response, error);
  }
}

export async function POST(request: MedusaRequest, response: MedusaResponse) {
  try {
    const identity = marketplaceIdentity(request);
    const idempotencyKey = requireIdempotency(request);
    const input = marketplaceCaseCreateSchema.parse(request.body);
    const service = marketplaceService(request);
    const caseRow = await service.openMarketplaceCase({
      sellerOrderId: input.sellerOrderId,
      buyerReference: identity.userId,
      category: input.category,
      subject: input.subject,
      message: input.message,
      idempotencyKey,
    });
    if (!caseRow)
      throw new MarketplaceRuleError(
        "case_create_failed",
        "The case could not be created.",
        500,
      );
    const scanned = await scanMarketplaceCaseRisk(
      service,
      caseRow,
      input.message,
    );
    await audit(service, {
      actorType: "BUYER",
      actorReference: identity.userId,
      action: "case.open",
      targetType: "case",
      targetId: caseRow.id,
      requestId: identity.requestId,
      idempotencyKey: `${idempotencyKey}:audit`,
      after: { category: input.category, riskLevel: scanned.risk_level },
    });
    response
      .status(201)
      .json({ case: await marketplaceCaseView(service, scanned) });
  } catch (error) {
    marketplaceError(response, error);
  }
}
