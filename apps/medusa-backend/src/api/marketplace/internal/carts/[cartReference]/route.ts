import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  marketplaceError,
  marketplaceIdentity,
  marketplaceService,
} from "../../../../../lib/marketplace-api";

export async function GET(request: MedusaRequest, response: MedusaResponse) {
  try {
    const identity = marketplaceIdentity(request);
    const service = marketplaceService(request);
    const lines = await service.listMarketplaceCartItems(
      {
        cart_reference: request.params.cartReference,
        buyer_reference: identity.userId,
      },
      { take: 100 },
    );
    const offers = lines.length
      ? await service.listCardOffers({ id: lines.map((line) => line.offer_id) })
      : [];
    const offerById = new Map(offers.map((offer) => [offer.id, offer]));
    const sellerIds = [...new Set(lines.map((line) => line.seller_id))];
    const sellers = sellerIds.length
      ? await service.listMarketplaceSellers({ id: sellerIds })
      : [];
    const sellerById = new Map(sellers.map((seller) => [seller.id, seller]));
    const inventoryIds = offers.map((offer) => offer.inventory_item_id);
    const inventory = inventoryIds.length
      ? await service.listSaleInventoryItems({ id: inventoryIds })
      : [];
    const inventoryById = new Map(inventory.map((item) => [item.id, item]));
    const profileIds = [
      ...new Set(offers.map((offer) => offer.shipping_profile_id)),
    ];
    const profiles = profileIds.length
      ? await service.listSellerShippingProfiles({
          id: profileIds,
          active: true,
        })
      : [];
    const profileById = new Map(
      profiles.map((profile) => [profile.id, profile]),
    );
    const groups = new Map<string, any>();
    for (const line of lines) {
      const offer = offerById.get(line.offer_id);
      const seller = sellerById.get(line.seller_id);
      const item = offer ? inventoryById.get(offer.inventory_item_id) : null;
      if (!offer || !seller || !item) continue;
      const profile = profileById.get(offer.shipping_profile_id);
      const group = groups.get(seller.id) ?? {
        id: `marketplace:${seller.id}`,
        sellerId: seller.id,
        sellerName: seller.display_name,
        currency: offer.currency,
        items: [],
        subtotalMinor: 0,
        checkoutEligible: seller.status === "ACTIVE" && Boolean(profile),
        shippingServices: profile?.services ?? [],
        handlingDays: profile?.handling_days ?? null,
      };
      const totalMinor = Number(offer.unit_price_minor) * Number(line.quantity);
      const itemType = item.item_type === "ACCESSORY" ? "ACCESSORY" : "CARD";
      group.items.push({
        id: line.id,
        offerId: offer.id,
        offerSlug: offer.slug,
        itemType,
        title: item.card_name,
        printing:
          itemType === "ACCESSORY"
            ? item.set_name
            : `${item.set_code.toUpperCase()} #${item.collector_number}`,
        finish: itemType === "CARD" ? item.finish : null,
        condition: item.condition,
        quantity: Number(line.quantity),
        unitPriceMinor: Number(offer.unit_price_minor),
        totalMinor,
        currency: offer.currency,
        availableQuantity:
          Number(item.total_quantity) - Number(item.reserved_quantity),
        offerVersion: Number(offer.version),
        imageUrl: item.image_url,
      });
      group.subtotalMinor += totalMinor;
      group.checkoutEligible =
        group.checkoutEligible &&
        offer.status === "ACTIVE" &&
        Number(line.offer_version) === Number(offer.version);
      groups.set(seller.id, group);
    }
    const result = [...groups.values()];
    response.json({
      groups: result,
      itemCount: result.reduce(
        (sum, group) =>
          sum +
          group.items.reduce(
            (lineSum: number, line: any) => lineSum + line.quantity,
            0,
          ),
        0,
      ),
    });
  } catch (error) {
    marketplaceError(response, error);
  }
}
