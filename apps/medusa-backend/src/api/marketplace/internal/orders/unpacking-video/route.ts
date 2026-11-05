import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  opaqueIdSchema,
  unpackingVideoInputSchema,
} from "@repo/marketplace-contracts";
import {
  audit,
  marketplaceError,
  marketplaceIdentity,
  marketplaceService,
  requireIdempotency,
} from "../../../../../lib/marketplace-api";
import { MarketplaceRuleError } from "../../../../../modules/marketplace/service";

function videoView(video: Record<string, any> | null) {
  if (!video) return null;
  return {
    id: video.id,
    url: video.url,
    original_filename: video.original_filename,
    mime_type: video.mime_type,
    size_bytes: video.size_bytes,
    created_at: video.created_at,
  };
}

async function ownedEligibleOrder(
  request: MedusaRequest,
  sellerOrderId: string,
) {
  const identity = marketplaceIdentity(request);
  const service = marketplaceService(request);
  const sellerOrder = await service
    .retrieveSellerOrder(sellerOrderId)
    .catch(() => null);
  const order = sellerOrder
    ? await service
        .retrieveMarketplaceOrder(sellerOrder.marketplace_order_id)
        .catch(() => null)
    : null;
  if (!sellerOrder || !order || order.buyer_reference !== identity.userId) {
    throw new MarketplaceRuleError("not_found", "Seller order not found.", 404);
  }
  if (
    !sellerOrder.shipped_at ||
    !["SHIPPED", "DELIVERED", "DISPUTED"].includes(sellerOrder.state)
  ) {
    throw new MarketplaceRuleError(
      "unpacking_video_not_allowed",
      "An unpacking video can be added after the seller ships the order.",
      409,
    );
  }
  const videos = await service.listOrderVideoes(
    { seller_order_id: sellerOrder.id },
    { take: 1 },
  );
  return { identity, service, sellerOrder, video: videos[0] ?? null };
}

export async function GET(request: MedusaRequest, response: MedusaResponse) {
  try {
    const sellerOrderId = opaqueIdSchema.parse(request.query.sellerOrderId);
    const result = await ownedEligibleOrder(request, sellerOrderId);
    return response.json({
      eligible: !result.video,
      video: videoView(result.video as Record<string, any> | null),
    });
  } catch (error) {
    marketplaceError(response, error);
  }
}

export async function POST(request: MedusaRequest, response: MedusaResponse) {
  try {
    const identity = marketplaceIdentity(request);
    const idempotencyKey = requireIdempotency(request);
    const input = unpackingVideoInputSchema.parse(request.body);
    const service = marketplaceService(request);
    const video = await service.registerOrderUnpackingVideo({
      sellerOrderId: input.sellerOrderId,
      buyerReference: identity.userId,
      url: input.url,
      objectKey: input.objectKey,
      originalFilename: input.originalFilename,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      idempotencyKey,
    });
    await audit(service, {
      actorType: "BUYER",
      actorReference: identity.userId,
      action: "order.unpacking-video.create",
      targetType: "seller-order",
      targetId: input.sellerOrderId,
      requestId: identity.requestId,
      idempotencyKey: `${idempotencyKey}:audit`,
      after: {
        videoId: video?.id,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
      },
    });
    return response.status(201).json({
      video: videoView(video as Record<string, any> | null),
    });
  } catch (error) {
    marketplaceError(response, error);
  }
}
