import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { sellerFeedbackInputSchema } from "@repo/marketplace-contracts";
import {
  audit,
  marketplaceError,
  marketplaceIdentity,
  marketplaceService,
  requireIdempotency,
} from "../../../../../lib/marketplace-api";

export async function POST(request: MedusaRequest, response: MedusaResponse) {
  try {
    const identity = marketplaceIdentity(request);
    const idempotencyKey = requireIdempotency(request);
    const input = sellerFeedbackInputSchema.parse(request.body);
    const service = marketplaceService(request);
    const feedback = await service.submitSellerFeedback({
      sellerOrderId: input.sellerOrderId,
      buyerReference: identity.userId,
      rating: input.rating,
      comment: input.comment,
      itemAsDescribed: input.itemAsDescribed,
      idempotencyKey,
    });
    await audit(service, {
      actorType: "BUYER",
      actorReference: identity.userId,
      action: "seller.feedback.create",
      targetType: "seller-order",
      targetId: input.sellerOrderId,
      requestId: identity.requestId,
      idempotencyKey: `${idempotencyKey}:audit`,
      after: { feedbackId: feedback?.id, rating: input.rating, itemAsDescribed: input.itemAsDescribed },
    });
    response.status(201).json({ feedback });
  } catch (error) {
    marketplaceError(response, error);
  }
}
