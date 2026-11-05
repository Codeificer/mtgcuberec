import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  compareAddresses,
  inventorySimilarity,
  nameSimilarity,
  normalizeAddress,
  riskLevel,
  type AddressInput,
} from "@repo/account-risk";
import {
  boundedPage,
  marketplaceCaseView,
  marketplaceError,
  marketplaceIdentity,
  marketplaceService,
} from "../../../../../lib/marketplace-api";

const addressValue = (value: unknown): AddressInput => {
  const row = (typeof value === "object" && value ? value : {}) as Record<
    string,
    unknown
  >;
  const field = (...keys: string[]) => {
    const value = keys
      .map((key) => row[key])
      .find((item) => typeof item === "string");
    return typeof value === "string" ? value : undefined;
  };
  const numeric = (...keys: string[]) => {
    const value = keys
      .map((key) => row[key])
      .find((item) => typeof item === "number" && Number.isFinite(item));
    return typeof value === "number" ? value : undefined;
  };
  return {
    firstName: field("firstName", "first_name"),
    lastName: field("lastName", "last_name"),
    address1: field("address1", "address_1"),
    address2: field("address2", "address_2"),
    city: field("city"),
    province: field("province", "region", "state"),
    postalCode: field("postalCode", "postal_code"),
    countryCode: field("countryCode", "country_code"),
    latitude: numeric("latitude", "lat"),
    longitude: numeric("longitude", "lng", "lon"),
  };
};

const addressComparisonStrength = (
  comparison: ReturnType<typeof compareAddresses>,
) =>
  ({
    SAME_ADDRESS: 4,
    SAME_POSTAL_CODE: 3,
    SAME_CITY: 2,
    SAME_REGION: 1,
    DISTANT_OR_UNKNOWN: 0,
  })[comparison.proximity] *
    10 +
  comparison.similarity;

export async function GET(request: MedusaRequest, response: MedusaResponse) {
  try {
    marketplaceIdentity(request);
    const service = marketplaceService(request);
    const { limit, offset } = boundedPage(request);
    const status =
      typeof request.query.status === "string" && request.query.status !== "ALL"
        ? request.query.status
        : undefined;
    const q =
      typeof request.query.q === "string"
        ? request.query.q.trim().slice(0, 120)
        : "";
    switch (request.params.resource) {
      case "account-summary": {
        const userId =
          typeof request.query.userId === "string"
            ? request.query.userId.trim()
            : "";
        if (!userId) {
          return response.status(400).json({
            code: "user_required",
            message: "A user is required for an account summary.",
          });
        }
        const sellers = await service.listMarketplaceSellers(
          { user_id: userId },
          { take: 1 },
        );
        const seller = sellers[0] ?? null;
        const [inventory, offers, sellerOrders, buyerOrders] =
          (await Promise.all([
            seller
              ? service.listSaleInventoryItems(
                  { seller_id: seller.id },
                  { take: 20_000 },
                )
              : [],
            seller
              ? service.listCardOffers(
                  { seller_id: seller.id },
                  { take: 20_000 },
                )
              : [],
            seller
              ? service.listSellerOrders(
                  { seller_id: seller.id },
                  { take: 10_000 },
                )
              : [],
            service.listMarketplaceOrders(
              { buyer_reference: userId },
              { take: 10_000 },
            ),
          ])) as [any[], any[], any[], any[]];
        const sellerOrderIds = sellerOrders.map((order) => order.id);
        const orderLines = sellerOrderIds.length
          ? await service.listMarketplaceOrderLines(
              { seller_order_id: sellerOrderIds },
              { take: 50_000 },
            )
          : [];
        const payableStates = new Set([
          "PAID",
          "PROCESSING",
          "SHIPPED",
          "DELIVERED",
        ]);
        const payableSellerOrders = sellerOrders.filter((order) =>
          payableStates.has(String(order.state)),
        );
        const payableSellerOrderIds = new Set(
          payableSellerOrders.map((order) => order.id),
        );
        const completedBuyerOrders = buyerOrders.filter(
          (order) => !["CANCELLED", "REFUNDED"].includes(String(order.status)),
        );
        const availableByInventory = new Map(
          inventory.map((item): [string, number] => [
            item.id,
            Math.max(
              0,
              Number(item.total_quantity) - Number(item.reserved_quantity),
            ),
          ]),
        );
        const activeOffers = offers.filter(
          (offer) => offer.status === "ACTIVE",
        );
        const grossSalesMinor = payableSellerOrders.reduce(
          (sum, order) => sum + Number(order.total_minor),
          0,
        );
        const sellerFeesMinor = payableSellerOrders.reduce(
          (sum, order) => sum + Number(order.fee_minor),
          0,
        );
        return response.json({
          available: true,
          seller: seller
            ? {
                id: seller.id,
                displayName: seller.display_name,
                slug: seller.slug,
                status: seller.status,
                currency: seller.default_currency,
              }
            : null,
          inventoryRows: inventory.length,
          availableUnits: [...availableByInventory.values()].reduce(
            (sum, quantity) => sum + quantity,
            0,
          ),
          reservedUnits: inventory.reduce(
            (sum, item) => sum + Number(item.reserved_quantity),
            0,
          ),
          activeListings: activeOffers.length,
          draftListings: offers.filter((offer) => offer.status === "DRAFT")
            .length,
          listingValueMinor: activeOffers.reduce(
            (sum, offer) =>
              sum +
              Number(offer.unit_price_minor) *
                (availableByInventory.get(offer.inventory_item_id) ?? 0),
            0,
          ),
          sellerOrders: payableSellerOrders.length,
          unitsSold: orderLines
            .filter((line) => payableSellerOrderIds.has(line.seller_order_id))
            .reduce((sum, line) => sum + Number(line.quantity), 0),
          grossSalesMinor,
          sellerFeesMinor,
          sellerProceedsMinor: grossSalesMinor - sellerFeesMinor,
          buyerOrders: completedBuyerOrders.length,
          buyerSpendMinor: completedBuyerOrders.reduce(
            (sum, order) => sum + Number(order.total_minor),
            0,
          ),
        });
      }
      case "account-risk": {
        const userId =
          typeof request.query.userId === "string"
            ? request.query.userId.trim()
            : "";
        if (!userId) {
          return response.status(400).json({
            code: "user_required",
            message: "A user is required for account-risk review.",
          });
        }
        const [sellers, inventories, orders] = await Promise.all([
          service.listMarketplaceSellers({}, { take: 2_000 }),
          service.listSaleInventoryItems({}, { take: 20_000 }),
          service.listMarketplaceOrders({}, { take: 10_000 }),
        ]);
        const targetSeller = sellers.find(
          (seller) => seller.user_id === userId,
        );
        const targetOrders = orders.filter(
          (order) => order.buyer_reference === userId,
        );
        const candidates = new Map<
          string,
          {
            userId: string;
            score: number;
            reasons: Array<{ code: string; label: string; weight: number }>;
          }
        >();
        const add = (
          candidateUserId: string,
          code: string,
          label: string,
          weight: number,
        ) => {
          if (!candidateUserId || candidateUserId === userId) return;
          const candidate = candidates.get(candidateUserId) ?? {
            userId: candidateUserId,
            score: 0,
            reasons: [],
          };
          if (!candidate.reasons.some((reason) => reason.code === code)) {
            candidate.reasons.push({ code, label, weight });
            candidate.score = Math.min(100, candidate.score + weight);
          }
          candidates.set(candidateUserId, candidate);
        };
        for (const candidateOrder of orders) {
          if (candidateOrder.buyer_reference === userId) continue;
          const comparison = targetOrders.reduce(
            (best, targetOrder) => {
              const next = compareAddresses(
                addressValue(targetOrder.shipping_address),
                addressValue(candidateOrder.shipping_address),
              );
              return addressComparisonStrength(next) >
                addressComparisonStrength(best)
                ? next
                : best;
            },
            {
              similarity: 0,
              distanceKm: null,
              proximity: "DISTANT_OR_UNKNOWN",
            } as ReturnType<typeof compareAddresses>,
          );
          if (
            comparison.similarity >= 0.86 ||
            ["SAME_POSTAL_CODE", "SAME_CITY"].includes(comparison.proximity)
          ) {
            const proximityLabel =
              comparison.proximity === "SAME_ADDRESS"
                ? "same normalized shipping address"
                : comparison.proximity === "SAME_POSTAL_CODE"
                  ? "same postal code"
                  : comparison.proximity === "SAME_CITY"
                    ? "same city"
                    : "similar shipping address";
            add(
              candidateOrder.buyer_reference,
              "shipping_address",
              `${Math.round(comparison.similarity * 100)}% normalized shipping-address similarity · ${proximityLabel}`,
              comparison.similarity >= 0.98
                ? 80
                : comparison.proximity === "SAME_POSTAL_CODE"
                  ? 35
                  : comparison.similarity >= 0.86
                    ? 60
                    : 20,
            );
          }
        }
        if (targetSeller) {
          const inventoryFor = (sellerId: string) =>
            inventories
              .filter((item) => item.seller_id === sellerId)
              .map((item) => ({
                identity: [
                  item.game_slug,
                  item.provider_printing_id,
                  item.finish,
                  item.language,
                  item.condition,
                ].join(":"),
                quantity: Number(item.total_quantity),
              }));
          const targetInventory = inventoryFor(targetSeller.id);
          for (const seller of sellers) {
            if (seller.id === targetSeller.id) continue;
            const similarity = inventorySimilarity(
              targetInventory,
              inventoryFor(seller.id),
            );
            if (similarity.sharedItems >= 3 && similarity.score >= 0.6) {
              add(
                seller.user_id,
                "sell_list",
                `${Math.round(similarity.score * 100)}% sell-list similarity across ${similarity.sharedItems} printings`,
                similarity.score >= 0.9 ? 65 : 45,
              );
            }
            const displayNameSimilarity = nameSimilarity(
              targetSeller.display_name,
              seller.display_name,
            );
            if (displayNameSimilarity >= 0.84) {
              add(
                seller.user_id,
                "seller_name",
                `${Math.round(displayNameSimilarity * 100)}% seller-name similarity`,
                20,
              );
            }
          }
        }
        return response.json({
          candidates: [...candidates.values()]
            .map((candidate) => ({
              ...candidate,
              level: riskLevel(candidate.score),
            }))
            .sort((left, right) => right.score - left.score)
            .slice(0, 25),
          evidence: {
            commerceAvailable: true,
            buyerOrdersReviewed: targetOrders.length,
            sellerInventoryItemsReviewed: targetSeller
              ? inventories.filter((item) => item.seller_id === targetSeller.id)
                  .length
              : 0,
          },
        });
      }
      case "account-comparison": {
        const userId =
          typeof request.query.userId === "string"
            ? request.query.userId.trim()
            : "";
        const compareUserId =
          typeof request.query.compareUserId === "string"
            ? request.query.compareUserId.trim()
            : "";
        if (!userId || !compareUserId || userId === compareUserId) {
          return response.status(400).json({
            code: "comparison_users_required",
            message: "Two different users are required for account comparison.",
          });
        }
        const [sellers, leftOrders, rightOrders] = await Promise.all([
          service.listMarketplaceSellers({}, { take: 2_000 }),
          service.listMarketplaceOrders(
            { buyer_reference: userId },
            { take: 500 },
          ),
          service.listMarketplaceOrders(
            { buyer_reference: compareUserId },
            { take: 500 },
          ),
        ]);
        const leftSeller = sellers.find((seller) => seller.user_id === userId);
        const rightSeller = sellers.find(
          (seller) => seller.user_id === compareUserId,
        );
        const [leftInventory, rightInventory, leftOffers, rightOffers] =
          (await Promise.all([
            leftSeller
              ? service.listSaleInventoryItems(
                  { seller_id: leftSeller.id },
                  { take: 20_000 },
                )
              : [],
            rightSeller
              ? service.listSaleInventoryItems(
                  { seller_id: rightSeller.id },
                  { take: 20_000 },
                )
              : [],
            leftSeller
              ? service.listCardOffers(
                  { seller_id: leftSeller.id, status: "ACTIVE" },
                  { take: 20_000 },
                )
              : [],
            rightSeller
              ? service.listCardOffers(
                  { seller_id: rightSeller.id, status: "ACTIVE" },
                  { take: 20_000 },
                )
              : [],
          ])) as [any[], any[], any[], any[]];
        const purchasable = (inventory: any[], offers: any[]) => {
          const offerByInventoryId = new Map(
            offers.map((offer) => [offer.inventory_item_id, offer]),
          );
          return inventory.flatMap((item) => {
            const offer = offerByInventoryId.get(item.id);
            const available = Math.max(
              0,
              Number(item.total_quantity) - Number(item.reserved_quantity),
            );
            if (!offer || available < 1) return [];
            return [
              {
                identity: [
                  item.game_slug,
                  item.provider_printing_id,
                  item.finish,
                  item.language,
                  item.condition,
                ].join(":"),
                gameSlug: item.game_slug,
                printingId: item.provider_printing_id,
                cardName: item.card_name,
                setCode: item.set_code,
                setName: item.set_name,
                collectorNumber: item.collector_number,
                finish: item.finish,
                language: item.language,
                condition: item.condition,
                available,
                unitPriceMinor: Number(offer.unit_price_minor),
                currency: offer.currency,
              },
            ];
          });
        };
        const leftAvailable = purchasable(leftInventory, leftOffers);
        const rightAvailable = purchasable(rightInventory, rightOffers);
        const rightByIdentity = new Map(
          rightAvailable.map((item) => [item.identity, item]),
        );
        const sharedItems = leftAvailable.flatMap((left) => {
          const right = rightByIdentity.get(left.identity);
          return right ? [{ ...left, left, right }] : [];
        });
        const inventory = inventorySimilarity(
          leftAvailable.map((item) => ({
            identity: item.identity,
            quantity: item.available,
          })),
          rightAvailable.map((item) => ({
            identity: item.identity,
            quantity: item.available,
          })),
        );
        const uniqueAddresses = (orders: any[]) => {
          const result = new Map<string, Record<string, unknown>>();
          for (const order of orders) {
            const address = addressValue(order.shipping_address);
            const key = normalizeAddress(address);
            if (!key || result.has(key)) continue;
            result.set(key, {
              ...address,
              source: "Order history",
              lastUsedAt: order.created_at ?? null,
            });
          }
          return [...result.values()].slice(0, 20);
        };
        return response.json({
          inventory: {
            similarity: inventory.score,
            leftAvailableItems: leftAvailable.length,
            rightAvailableItems: rightAvailable.length,
            sharedItems,
          },
          addresses: {
            left: uniqueAddresses(leftOrders),
            right: uniqueAddresses(rightOrders),
          },
        });
      }
      case "sellers": {
        const userId =
          typeof request.query.userId === "string"
            ? request.query.userId
            : undefined;
        const [items, count] = await service.listAndCountMarketplaceSellers(
          {
            ...(status ? { status } : {}),
            ...(userId ? { user_id: userId } : {}),
            ...(q ? { q } : {}),
          },
          { take: limit, skip: offset, order: { updated_at: "DESC" } },
        );
        return response.json({ items, count });
      }
      case "offers": {
        const [items, count] = await service.listAndCountCardOffers(
          { ...(status ? { status } : {}), ...(q ? { q } : {}) },
          { take: limit, skip: offset, order: { updated_at: "DESC" } },
        );
        return response.json({ items, count });
      }
      case "orders": {
        const [items, count] = await service.listAndCountSellerOrders(
          { ...(status ? { state: status } : {}), ...(q ? { q } : {}) },
          { take: limit, skip: offset, order: { updated_at: "DESC" } },
        );
        const orderIds = items.map((item) => item.id);
        const packingVideos = orderIds.length
          ? await service.listPackingEvidences({ seller_order_id: orderIds })
          : [];
        const packingByOrder = new Map(
          packingVideos.map((video) => [video.seller_order_id, video]),
        );
        return response.json({
          items: items.map((item) => ({
            ...item,
            packingVideo: packingByOrder.get(item.id) ?? null,
          })),
          count,
        });
      }
      case "payouts": {
        const [items, count] = await service.listAndCountSellerPayouts(
          { ...(status ? { state: status } : {}), ...(q ? { q } : {}) },
          { take: limit, skip: offset, order: { updated_at: "DESC" } },
        );
        return response.json({ items, count });
      }
      case "reports": {
        const [items, count] = await service.listAndCountMarketplaceReports(
          { ...(status ? { status } : {}), ...(q ? { q } : {}) },
          { take: limit, skip: offset, order: { created_at: "DESC" } },
        );
        return response.json({ items, count });
      }
      case "cases": {
        const caseId =
          typeof request.query.id === "string" ? request.query.id : undefined;
        if (caseId) {
          const item = await service.retrieveMarketplaceCase(caseId);
          return response.json({
            item: await marketplaceCaseView(service, item, true),
          });
        }
        const priority =
          typeof request.query.priority === "string" &&
          request.query.priority !== "ALL"
            ? request.query.priority
            : undefined;
        const filters = {
          ...(status ? { status } : {}),
          ...(priority ? { priority } : {}),
          ...(q ? { q } : {}),
        };
        if (q) {
          const { q: _query, ...structuredFilters } = filters;
          const cases = await service.listMarketplaceCases(structuredFilters, {
            take: 200,
            order: { last_message_at: "DESC" },
          });
          const views = await Promise.all(
            cases.map((item) => marketplaceCaseView(service, item)),
          );
          const search = q.toLocaleLowerCase();
          const matches = views.filter((item) =>
            [
              item.case_number,
              item.subject,
              item.category,
              item.buyer_reference,
              item.seller.displayName,
              item.seller.slug,
              item.sellerOrder.orderNumber,
            ]
              .join(" ")
              .toLocaleLowerCase()
              .includes(search),
          );
          return response.json({
            items: matches.slice(offset, offset + limit),
            count: matches.length,
          });
        }
        const [items, count] = await service.listAndCountMarketplaceCases(
          filters,
          { take: limit, skip: offset, order: { last_message_at: "DESC" } },
        );
        return response.json({ items, count });
      }
      case "audit": {
        const [items, count] = await service.listAndCountMarketplaceAuditEvents(
          q ? { q } : {},
          { take: limit, skip: offset, order: { created_at: "DESC" } },
        );
        return response.json({ items, count });
      }
      default:
        return response.status(404).json({
          code: "not_found",
          message: "Marketplace resource not found.",
        });
    }
  } catch (error) {
    marketplaceError(response, error);
  }
}
