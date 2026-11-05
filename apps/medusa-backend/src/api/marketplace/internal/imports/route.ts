import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { importRequestSchema } from "@repo/marketplace-contracts";
import {
  inventoryCatalogSnapshot,
  marketplaceError,
  marketplaceIdentity,
  marketplaceService,
  requireIdempotency,
  sellerForUser,
} from "../../../../lib/marketplace-api";

export async function POST(request: MedusaRequest, response: MedusaResponse) {
  try {
    const identity = marketplaceIdentity(request);
    const idempotencyKey = requireIdempotency(request);
    const input = importRequestSchema.parse(request.body);
    const service = marketplaceService(request);
    const seller = await sellerForUser(service, identity.userId);
    if (!seller || !["ACTIVE", "PENDING", "PAUSED"].includes(seller.status))
      return response.status(403).json({
        code: "seller_required",
        message: "Create a seller profile first.",
      });
    const profiles = await service.listSellerShippingProfiles(
      { seller_id: seller.id, active: true },
      { take: 1 },
    );
    const results: Array<Record<string, unknown>> = [];
    for (const [index, row] of input.rows.entries()) {
      try {
        const item = await service.upsertInventory({
          ...row,
          sellerId: seller.id,
          actorReference: identity.userId,
          idempotencyKey: `${idempotencyKey}:row:${index}`,
        });
        if (!item) throw new Error("Inventory import did not return an item.");
        let offer: any = null;
        if (input.mode === "ADD_DRAFT_OFFERS") {
          const existing = await service.listCardOffers(
            { inventory_item_id: item.id },
            { take: 1 },
          );
          offer =
            existing[0] ??
            (await service.createCardOffers({
              inventory_item_id: item.id,
              seller_id: seller.id,
              slug: `${item.card_slug}-${item.set_code}-${item.collector_number}-${item.id.slice(-6)}`
                .toLowerCase()
                .replace(/[^a-z0-9-]/g, "-"),
              unit_price_minor: row.unitPriceMinor!,
              currency: row.currency!,
              status: "DRAFT",
              minimum_quantity: 1,
              maximum_quantity: row.quantity,
              shipping_profile_id: row.shippingProfileId ?? profiles[0]?.id,
              catalog_snapshot: inventoryCatalogSnapshot(item),
            }));
        }
        results.push({
          importRowKey: row.importRowKey,
          ok: true,
          inventoryItemId: item.id,
          offerId: offer?.id ?? null,
        });
      } catch (error) {
        results.push({
          importRowKey: row.importRowKey,
          ok: false,
          error: error instanceof Error ? error.message : "Import failed.",
        });
      }
    }
    response.status(207).json({
      results,
      succeeded: results.filter((item) => item.ok).length,
      failed: results.filter((item) => !item.ok).length,
    });
  } catch (error) {
    marketplaceError(response, error);
  }
}
