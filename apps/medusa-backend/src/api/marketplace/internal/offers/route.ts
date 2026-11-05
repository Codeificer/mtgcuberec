import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { offerInputSchema } from "@repo/marketplace-contracts";
import {
  audit,
  boundedPage,
  inventoryCatalogSnapshot,
  marketplaceError,
  marketplaceIdentity,
  marketplaceService,
  requireIdempotency,
  sellerForUser,
} from "../../../../lib/marketplace-api";

export async function GET(request: MedusaRequest, response: MedusaResponse) {
  try {
    const identity = marketplaceIdentity(request);
    const service = marketplaceService(request);
    const seller = await sellerForUser(service, identity.userId);
    if (!seller) return response.json({ offers: [], count: 0 });
    const { limit, offset } = boundedPage(request);
    const filters: Record<string, unknown> = { seller_id: seller.id };
    if (typeof request.query.status === "string")
      filters.status = request.query.status;
    const [offers, count] = await service.listAndCountCardOffers(filters, {
      take: limit,
      skip: offset,
      order: { updated_at: "DESC" },
    });
    const inventories = offers.length
      ? await service.listSaleInventoryItems({
          id: offers.map((offer) => offer.inventory_item_id),
        })
      : [];
    const inventoryById = new Map(inventories.map((item) => [item.id, item]));
    response.json({
      offers: offers.map((offer) => ({
        ...offer,
        inventory: inventoryById.get(offer.inventory_item_id) ?? null,
      })),
      count,
    });
  } catch (error) {
    marketplaceError(response, error);
  }
}

export async function POST(request: MedusaRequest, response: MedusaResponse) {
  try {
    const identity = marketplaceIdentity(request);
    const idempotencyKey = requireIdempotency(request);
    const input = offerInputSchema.parse(request.body);
    const service = marketplaceService(request);
    const seller = await sellerForUser(service, identity.userId);
    if (!seller)
      return response.status(403).json({
        code: "seller_required",
        message: "Create a seller profile first.",
      });
    if (["SUSPENDED", "CLOSED"].includes(seller.status))
      return response.status(403).json({
        code: "seller_inactive",
        message: "This seller account cannot create listings.",
      });
    const inventory = await service
      .retrieveSaleInventoryItem(input.inventoryItemId)
      .catch(() => null);
    if (!inventory || inventory.seller_id !== seller.id)
      return response
        .status(404)
        .json({ code: "not_found", message: "Inventory item not found." });
    const priorAudit = await service.listMarketplaceAuditEvents(
      { idempotency_key: idempotencyKey },
      { take: 1 },
    );
    if (priorAudit.length && priorAudit[0].target_id) {
      const replayed = await service
        .retrieveCardOffer(priorAudit[0].target_id)
        .catch(() => null);
      if (replayed?.seller_id === seller.id)
        return response.json({ offer: replayed, replayed: true });
    }
    const profile = await service
      .retrieveSellerShippingProfile(input.shippingProfileId)
      .catch(() => null);
    if (!profile || profile.seller_id !== seller.id || !profile.active)
      return response.status(400).json({
        code: "shipping_required",
        message: "Choose an active shipping profile.",
      });
    const previous = await service.listCardOffers(
      { inventory_item_id: inventory.id },
      { take: 1 },
    );
    const offer =
      previous[0] ??
      (await service.createCardOffers({
        inventory_item_id: inventory.id,
        seller_id: seller.id,
        slug: `${inventory.card_slug}-${inventory.set_code}-${inventory.collector_number}-${inventory.id.slice(-6)}`
          .toLowerCase()
          .replace(/[^a-z0-9-]/g, "-"),
        unit_price_minor: input.unitPriceMinor,
        currency: input.currency,
        status: "DRAFT",
        minimum_quantity: input.minimumQuantity,
        maximum_quantity: input.maximumQuantity,
        shipping_profile_id: profile.id,
        catalog_snapshot: inventoryCatalogSnapshot(inventory),
      }));
    await audit(service, {
      actorType: "SELLER",
      actorReference: identity.userId,
      action: "offer.create",
      targetType: "offer",
      targetId: offer.id,
      requestId: identity.requestId,
      idempotencyKey,
      after: offer,
    });
    response.status(201).json({ offer });
  } catch (error) {
    marketplaceError(response, error);
  }
}
