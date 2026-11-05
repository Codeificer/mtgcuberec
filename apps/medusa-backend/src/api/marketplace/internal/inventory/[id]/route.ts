import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  inventoryPhotoUpdateSchema,
  inventoryUpdateSchema,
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

export async function PATCH(request: MedusaRequest, response: MedusaResponse) {
  try {
    const identity = marketplaceIdentity(request);
    const idempotencyKey = requireIdempotency(request);
    const service = marketplaceService(request);
    const seller = await sellerForUser(service, identity.userId);
    if (!seller)
      throw new MarketplaceRuleError(
        "seller_required",
        "Create a seller profile first.",
        403,
      );
    if (["SUSPENDED", "CLOSED"].includes(seller.status))
      throw new MarketplaceRuleError(
        "seller_inactive",
        "This seller account cannot change inventory.",
        403,
      );
    const before = await service
      .retrieveSaleInventoryItem(request.params.id)
      .catch(() => null);
    if (!before || before.seller_id !== seller.id)
      throw new MarketplaceRuleError(
        "not_found",
        "Inventory item not found.",
        404,
      );
    if (
      request.body &&
      typeof request.body === "object" &&
      "photoUrls" in request.body
    ) {
      const input = inventoryPhotoUpdateSchema.parse(request.body);
      const prior = await service.listMarketplaceAuditEvents(
        { idempotency_key: idempotencyKey },
        { take: 1 },
      );
      if (prior.length)
        return response.json({ inventory: before, replayed: true });
      if (Number(before.version) !== input.version)
        throw new MarketplaceRuleError(
          "version_conflict",
          "Inventory changed. Refresh and try again.",
          409,
        );
      const inventory = await service.updateSaleInventoryItems({
        id: before.id,
        photo_urls: input.photoUrls,
        version: Number(before.version) + 1,
      } as any);
      await audit(service, {
        actorType: "SELLER",
        actorReference: identity.userId,
        action: "inventory.photos.update",
        targetType: "inventory",
        targetId: before.id,
        requestId: identity.requestId,
        idempotencyKey,
        before: { photoUrls: before.photo_urls },
        after: { photoUrls: inventory.photo_urls },
      });
      return response.json({ inventory });
    }
    const input = inventoryUpdateSchema.parse(request.body);
    const inventory = await service.adjustInventory({
      inventoryItemId: before.id,
      sellerId: seller.id,
      actorReference: identity.userId,
      quantityDelta: input.quantityDelta,
      reason: input.reason,
      version: input.version,
      idempotencyKey,
    });
    await audit(service, {
      actorType: "SELLER",
      actorReference: identity.userId,
      action: "inventory.adjust",
      targetType: "inventory",
      targetId: before.id,
      requestId: identity.requestId,
      idempotencyKey: `${idempotencyKey}:audit`,
      before: { totalQuantity: before.total_quantity },
      after: { totalQuantity: inventory?.total_quantity },
    });
    response.json({ inventory });
  } catch (error) {
    marketplaceError(response, error);
  }
}
