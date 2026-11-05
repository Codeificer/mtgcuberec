import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { inventoryInputSchema } from "@repo/marketplace-contracts";
import { boundedPage, marketplaceError, marketplaceIdentity, marketplaceService, requireIdempotency, sellerForUser } from "../../../../lib/marketplace-api";

export async function GET(request: MedusaRequest, response: MedusaResponse) {
  try {
    const identity = marketplaceIdentity(request);
    const service = marketplaceService(request);
    const seller = await sellerForUser(service, identity.userId);
    if (!seller) return response.json({ items: [], count: 0 });
    const { limit, offset } = boundedPage(request);
    const [items, count] = await service.listAndCountSaleInventoryItems({ seller_id: seller.id }, { take: limit, skip: offset, order: { updated_at: "DESC" } });
    const offers = items.length ? await service.listCardOffers({ inventory_item_id: items.map((item) => item.id) }) : [];
    const offerByInventory = new Map(offers.map((offer) => [offer.inventory_item_id, offer]));
    response.json({ items: items.map((item) => ({ ...item, available_quantity: Number(item.total_quantity) - Number(item.reserved_quantity), offer: offerByInventory.get(item.id) ?? null })), count });
  } catch (error) { marketplaceError(response, error); }
}

export async function POST(request: MedusaRequest, response: MedusaResponse) {
  try {
    const identity = marketplaceIdentity(request);
    const idempotencyKey = requireIdempotency(request);
    const input = inventoryInputSchema.parse(request.body);
    const service = marketplaceService(request);
    const seller = await sellerForUser(service, identity.userId);
    if (!seller || seller.status === "SUSPENDED" || seller.status === "CLOSED") return response.status(403).json({ code: "seller_inactive", message: "An active seller profile is required." });
    const item = await service.upsertInventory({ ...input, sellerId: seller.id, actorReference: identity.userId, idempotencyKey });
    response.status(201).json({ item });
  } catch (error) { marketplaceError(response, error); }
}
