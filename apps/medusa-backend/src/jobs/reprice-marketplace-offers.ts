import type { MedusaContainer } from "@medusajs/framework/types";
import {
  priceForRepricingRule,
  repricingRuleSchema,
} from "@repo/marketplace-contracts";
import { MARKETPLACE_MODULE } from "../modules/marketplace";
import type MarketplaceModuleService from "../modules/marketplace/service";

function feeBasisPoints() {
  const configured = Number(process.env.MARKETPLACE_FEE_BPS ?? 1000);
  return Number.isFinite(configured)
    ? Math.min(3000, Math.max(0, Math.trunc(configured)))
    : 1000;
}

export default async function repriceMarketplaceOffers(
  container: MedusaContainer,
) {
  const service =
    container.resolve<MarketplaceModuleService>(MARKETPLACE_MODULE);
  const [offers, activeSellers] = await Promise.all([
    service.listCardOffers({ status: "ACTIVE" }, { take: 1000 }),
    service.listMarketplaceSellers({ status: "ACTIVE" }, { take: 1000 }),
  ]);
  const activeSellerIds = new Set(activeSellers.map((seller) => seller.id));
  const managed = offers.filter(
    (offer) =>
      activeSellerIds.has(offer.seller_id) &&
      offer.repricing_rule &&
      typeof offer.repricing_rule === "object",
  );
  if (!managed.length) return;
  const inventory = await service.listSaleInventoryItems({
    id: offers.map((offer) => offer.inventory_item_id),
  });
  const inventoryById = new Map(inventory.map((item) => [item.id, item]));
  for (const offer of managed) {
    const parsed = repricingRuleSchema.safeParse({
      ...(offer.repricing_rule as Record<string, unknown>),
      offerIds: [offer.id],
      runNow: true,
    });
    const row = inventoryById.get(offer.inventory_item_id);
    if (!parsed.success || !parsed.data.enabled || !row) continue;
    const competitorPrices = offers
      .filter((candidate) => {
        const candidateInventory = inventoryById.get(
          candidate.inventory_item_id,
        );
        return (
          candidate.seller_id !== offer.seller_id &&
          candidateInventory?.provider_printing_id === row.provider_printing_id
        );
      })
      .map((candidate) => Number(candidate.unit_price_minor));
    const nextPrice = priceForRepricingRule({
      ...parsed.data,
      currentPriceMinor: Number(offer.unit_price_minor),
      internalLowestMinor: competitorPrices.length
        ? Math.min(...competitorPrices)
        : null,
      referencePriceMinor:
        offer.reference_price_minor === null
          ? null
          : Number(offer.reference_price_minor),
      costMinor:
        Number(row.acquisition_cost_minor) +
        Number(row.inbound_shipping_minor) +
        Number(row.cost_adjustment_minor),
      feeBasisPoints: feeBasisPoints(),
    });
    if (nextPrice === Number(offer.unit_price_minor)) continue;
    await service.updateCardOffers({
      id: offer.id,
      unit_price_minor: nextPrice,
      last_repriced_at: new Date(),
      version: Number(offer.version) + 1,
    } as any);
  }
}

export const config = {
  name: "reprice-marketplace-offers",
  schedule: "17 * * * *",
};
