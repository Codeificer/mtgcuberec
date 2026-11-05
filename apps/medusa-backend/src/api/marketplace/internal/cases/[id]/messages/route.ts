import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { marketplaceCaseMessageSchema } from "@repo/marketplace-contracts";
import {
  audit,
  marketplaceCaseView,
  marketplaceError,
  marketplaceIdentity,
  marketplaceService,
  requireIdempotency,
  sellerForUser,
} from "../../../../../../lib/marketplace-api";
import { MarketplaceRuleError } from "../../../../../../modules/marketplace/service";

export async function POST(request: MedusaRequest, response: MedusaResponse) {
  try {
    const identity = marketplaceIdentity(request);
    const idempotencyKey = requireIdempotency(request);
    const input = marketplaceCaseMessageSchema.parse({
      ...(request.body as object),
      caseId: request.params.id,
    });
    const service = marketplaceService(request);
    const caseRow = await service
      .retrieveMarketplaceCase(input.caseId)
      .catch(() => null);
    if (!caseRow)
      throw new MarketplaceRuleError("not_found", "Case not found.", 404);
    let authorType: "BUYER" | "SELLER";
    if (caseRow.buyer_reference === identity.userId) {
      authorType = "BUYER";
    } else {
      const seller = await sellerForUser(service, identity.userId);
      if (!seller || seller.id !== caseRow.seller_id)
        throw new MarketplaceRuleError("not_found", "Case not found.", 404);
      authorType = "SELLER";
    }
    const message = await service.addMarketplaceCaseMessage({
      caseId: caseRow.id,
      authorType,
      authorReference: identity.userId,
      message: input.message,
      idempotencyKey,
    });
    if (!message)
      throw new MarketplaceRuleError(
        "message_create_failed",
        "The case message could not be created.",
        500,
      );
    await audit(service, {
      actorType: authorType,
      actorReference: identity.userId,
      action: "case.message",
      targetType: "case",
      targetId: caseRow.id,
      requestId: identity.requestId,
      idempotencyKey: `${idempotencyKey}:audit`,
      after: { messageId: message.id },
    });
    response
      .status(201)
      .json({
        case: await marketplaceCaseView(
          service,
          await service.retrieveMarketplaceCase(caseRow.id),
        ),
      });
  } catch (error) {
    marketplaceError(response, error);
  }
}
