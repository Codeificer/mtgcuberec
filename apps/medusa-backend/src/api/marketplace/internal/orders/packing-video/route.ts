import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  opaqueIdSchema,
  packingVideoInputSchema,
  packingVideoSharingSchema,
} from "@repo/marketplace-contracts";
import {
  audit,
  marketplaceError,
  marketplaceIdentity,
  marketplaceService,
  requireIdempotency,
  sellerForUser,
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
    share_with_buyer: Boolean(video.share_with_buyer),
    created_at: video.created_at,
  };
}

async function sellerOrder(request: MedusaRequest, sellerOrderId: string) {
  const identity = marketplaceIdentity(request);
  const service = marketplaceService(request);
  const seller = await sellerForUser(service, identity.userId);
  const order = seller
    ? await service.retrieveSellerOrder(sellerOrderId).catch(() => null)
    : null;
  if (!seller || !order || order.seller_id !== seller.id)
    throw new MarketplaceRuleError("not_found", "Seller order not found.", 404);
  const videos = await service.listPackingEvidences(
    { seller_order_id: order.id },
    { take: 1 },
  );
  return { identity, service, seller, order, video: videos[0] ?? null };
}

export async function GET(request: MedusaRequest, response: MedusaResponse) {
  try {
    const sellerOrderId = opaqueIdSchema.parse(request.query.sellerOrderId);
    const result = await sellerOrder(request, sellerOrderId);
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
    const input = packingVideoInputSchema.parse(request.body);
    const service = marketplaceService(request);
    const seller = await sellerForUser(service, identity.userId);
    if (!seller)
      throw new MarketplaceRuleError(
        "seller_required",
        "Seller access is required.",
        403,
      );
    const video = await service.registerSellerPackingVideo({
      sellerOrderId: input.sellerOrderId,
      sellerId: seller.id,
      url: input.url,
      objectKey: input.objectKey,
      originalFilename: input.originalFilename,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      shareWithBuyer: input.shareWithBuyer,
      idempotencyKey,
    });
    await audit(service, {
      actorType: "SELLER",
      actorReference: identity.userId,
      action: "order.packing-video.create",
      targetType: "seller-order",
      targetId: input.sellerOrderId,
      requestId: identity.requestId,
      idempotencyKey: `${idempotencyKey}:audit`,
      after: {
        videoId: video?.id,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
        shareWithBuyer: input.shareWithBuyer,
      },
    });
    return response.status(201).json({
      video: videoView(video as Record<string, any> | null),
    });
  } catch (error) {
    marketplaceError(response, error);
  }
}

export async function PATCH(request: MedusaRequest, response: MedusaResponse) {
  try {
    const identity = marketplaceIdentity(request);
    const idempotencyKey = requireIdempotency(request);
    const input = packingVideoSharingSchema.parse(request.body);
    const result = await sellerOrder(request, input.sellerOrderId);
    if (!result.video)
      throw new MarketplaceRuleError(
        "not_found",
        "Packing video not found.",
        404,
      );
    const updated = await result.service.updatePackingEvidences({
      id: result.video.id,
      share_with_buyer: input.shareWithBuyer,
    });
    await audit(result.service, {
      actorType: "SELLER",
      actorReference: identity.userId,
      action: "order.packing-video.sharing",
      targetType: "seller-order",
      targetId: input.sellerOrderId,
      requestId: identity.requestId,
      idempotencyKey,
      after: { shareWithBuyer: input.shareWithBuyer },
    });
    return response.json({ video: videoView(updated as Record<string, any>) });
  } catch (error) {
    marketplaceError(response, error);
  }
}
