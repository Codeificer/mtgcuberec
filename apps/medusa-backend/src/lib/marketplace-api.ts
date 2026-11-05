import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import type { PublicSellerDirectoryDto } from "@repo/marketplace-contracts";
import { MARKETPLACE_MODULE } from "../modules/marketplace";
import MarketplaceModuleService, {
  MarketplaceRuleError,
} from "../modules/marketplace/service";
import {
  addAiRiskSummary,
  scoreMarketplaceRisk,
  type MarketplaceRiskInput,
} from "./marketplace-risk";

export type MarketplaceIdentity = { userId: string; requestId: string };

export function marketplaceService(
  request: MedusaRequest,
): MarketplaceModuleService {
  return request.scope.resolve<MarketplaceModuleService>(MARKETPLACE_MODULE);
}

export function marketplaceIdentity(
  request: MedusaRequest,
): MarketplaceIdentity {
  const identity = (
    request as MedusaRequest & { marketplaceIdentity?: MarketplaceIdentity }
  ).marketplaceIdentity;
  if (!identity)
    throw new MarketplaceRuleError(
      "unauthorized",
      "A valid service assertion is required.",
      401,
    );
  return identity;
}

export function requireIdempotency(request: MedusaRequest): string {
  const value = request.headers["x-idempotency-key"];
  const key = Array.isArray(value) ? value[0] : value;
  if (!key || !/^[A-Za-z0-9:_-]{16,128}$/.test(key)) {
    throw new MarketplaceRuleError(
      "idempotency_required",
      "A valid idempotency key is required.",
      400,
    );
  }
  return key;
}

export function boundedPage(request: MedusaRequest) {
  const limit = Math.min(
    50,
    Math.max(1, Number.parseInt(String(request.query.limit ?? "20"), 10) || 20),
  );
  const offset = Math.max(
    0,
    Number.parseInt(String(request.query.offset ?? "0"), 10) || 0,
  );
  return { limit, offset };
}

export function marketplaceError(response: MedusaResponse, error: unknown) {
  if (error instanceof MarketplaceRuleError) {
    return response
      .status(error.status)
      .json({ code: error.code, message: error.message });
  }
  const message =
    error instanceof Error && process.env.NODE_ENV !== "production"
      ? error.message
      : "Marketplace request failed.";
  return response.status(500).json({ code: "marketplace_error", message });
}

export async function sellerForUser(
  service: MarketplaceModuleService,
  userId: string,
) {
  const sellers = await service.listMarketplaceSellers(
    { user_id: userId },
    { take: 1 },
  );
  return sellers[0] ?? null;
}

export async function ownedOffer(
  service: MarketplaceModuleService,
  userId: string,
  offerId: string,
) {
  const seller = await sellerForUser(service, userId);
  if (!seller)
    throw new MarketplaceRuleError(
      "seller_required",
      "Create a seller profile first.",
      403,
    );
  const offer = await service.retrieveCardOffer(offerId).catch(() => null);
  if (!offer || offer.seller_id !== seller.id)
    throw new MarketplaceRuleError("not_found", "Offer not found.", 404);
  return { seller, offer };
}

export async function audit(
  service: MarketplaceModuleService,
  input: {
    actorType: string;
    actorReference: string;
    action: string;
    targetType: string;
    targetId?: string | null;
    requestId: string;
    idempotencyKey: string;
    reason?: string | null;
    before?: unknown;
    after?: unknown;
  },
) {
  const prior = await service.listMarketplaceAuditEvents(
    { idempotency_key: input.idempotencyKey },
    { take: 1 },
  );
  if (prior.length) return prior[0];
  return service.createMarketplaceAuditEvents({
    actor_type: input.actorType,
    actor_reference: input.actorReference,
    action: input.action,
    target_type: input.targetType,
    target_id: input.targetId ?? null,
    request_id: input.requestId,
    idempotency_key: input.idempotencyKey,
    reason: input.reason ?? null,
    before: input.before ?? null,
    after: input.after ?? null,
  } as any);
}

export async function scanMarketplaceCaseRisk(
  service: MarketplaceModuleService,
  caseRow: Record<string, any>,
  caseText: string,
  buyerMetadata?: MarketplaceRiskInput["buyerMetadata"],
) {
  const [order, seller, buyerOrders, buyerCases, sellerOrders, sellerCases] =
    await Promise.all([
      service.retrieveMarketplaceOrder(caseRow.marketplace_order_id),
      service.retrieveMarketplaceSeller(caseRow.seller_id),
      service.listMarketplaceOrders({
        buyer_reference: caseRow.buyer_reference,
      }),
      service.listMarketplaceCases({
        buyer_reference: caseRow.buyer_reference,
      }),
      service.listSellerOrders({ seller_id: caseRow.seller_id }),
      service.listMarketplaceCases({ seller_id: caseRow.seller_id }),
    ]);
  const input: MarketplaceRiskInput = {
    category: caseRow.category,
    message: caseText,
    orderTotalMinor: Number(order.total_minor),
    minutesFromPurchase: Math.max(
      0,
      (new Date(caseRow.created_at).getTime() -
        new Date(order.created_at).getTime()) /
        60_000,
    ),
    buyerOrderCount: buyerOrders.length,
    buyerCaseCount: buyerCases.length,
    buyerRefundedOrderCount: buyerOrders.filter((item) =>
      ["REFUNDED", "REFUND_REQUESTED"].includes(item.status),
    ).length,
    sellerStatus: seller.status,
    sellerAgeDays: Math.max(
      0,
      (Date.now() - new Date(seller.created_at).getTime()) / 86_400_000,
    ),
    sellerOrderCount: sellerOrders.length,
    sellerCaseCount: sellerCases.length,
    sellerDisputedOrderCount: sellerOrders.filter((item) =>
      ["DISPUTED", "REFUNDED"].includes(item.state),
    ).length,
    sellerRatingAverage: Number(seller.rating_average),
    sellerRatingCount: Number(seller.rating_count),
    buyerMetadata,
  };
  const risk = await addAiRiskSummary(input, scoreMarketplaceRisk(input));
  return service.updateMarketplaceCases({
    id: caseRow.id,
    risk_score: risk.score,
    risk_level: risk.level,
    risk_signals: risk.signals,
    risk_summary: risk.summary,
    risk_engine: risk.engine,
    risk_scanned_at: new Date(),
  } as any);
}

export async function marketplaceCaseView(
  service: MarketplaceModuleService,
  caseRow: Record<string, any>,
  includeHistory = false,
): Promise<Record<string, any>> {
  const [messages, sellerOrder, order, seller] = await Promise.all([
    service.listMarketplaceCaseMessages(
      { case_id: caseRow.id, visible_to_participants: true },
      { order: { created_at: "ASC" } },
    ),
    service.retrieveSellerOrder(caseRow.seller_order_id),
    service.retrieveMarketplaceOrder(caseRow.marketplace_order_id),
    service.retrieveMarketplaceSeller(caseRow.seller_id),
  ]);
  let buyerHistory: unknown[] = [];
  let sellerHistory: unknown[] = [];
  if (includeHistory) {
    [buyerHistory, sellerHistory] = await Promise.all([
      service.listMarketplaceCases(
        { buyer_reference: caseRow.buyer_reference },
        { order: { created_at: "DESC" }, take: 25 },
      ),
      service.listMarketplaceCases(
        { seller_id: caseRow.seller_id },
        { order: { created_at: "DESC" }, take: 25 },
      ),
    ]);
  }
  return {
    ...caseRow,
    messages,
    sellerOrder: {
      id: sellerOrder.id,
      orderNumber: sellerOrder.order_number,
      state: sellerOrder.state,
      totalMinor: sellerOrder.total_minor,
      currency: order.currency,
    },
    order: {
      id: order.id,
      orderNumber: order.order_number,
      status: order.status,
      createdAt: order.created_at,
    },
    seller: {
      id: seller.id,
      userId: seller.user_id,
      slug: seller.slug,
      displayName: seller.display_name,
      status: seller.status,
      ratingAverage: seller.rating_average,
      ratingCount: seller.rating_count,
      createdAt: seller.created_at,
    },
    ...(includeHistory ? { buyerHistory, sellerHistory } : {}),
  };
}

export function inventoryCatalogSnapshot(inventory: Record<string, any>) {
  const itemType = inventory.item_type === "ACCESSORY" ? "ACCESSORY" : "CARD";
  return {
    itemType,
    gameSlug: inventory.game_slug,
    catalogProvider: inventory.catalog_provider,
    providerPrintingId: inventory.provider_printing_id,
    cardName: inventory.card_name,
    cardSlug: inventory.card_slug,
    setCode: inventory.set_code,
    setName: inventory.set_name,
    collectorNumber: inventory.collector_number,
    imageUrl: inventory.image_url,
    accessoryCategory:
      itemType === "ACCESSORY" ? inventory.accessory_category : null,
    description:
      itemType === "ACCESSORY" ? inventory.product_description : null,
  };
}

export async function publicOfferDtos(
  service: MarketplaceModuleService,
  query: {
    search?: string;
    gameSlug?: string;
    printingId?: string;
    cardName?: string;
    sellerSlug?: string;
    condition?: string;
    finish?: string;
    language?: string;
    itemType?: string;
    category?: string;
    sort?: string;
    limit: number;
    offset: number;
  },
) {
  const offerFilters: Record<string, unknown> = { status: "ACTIVE" };
  const offers = await service.listCardOffers(offerFilters, {
    take: 200,
    order: { unit_price_minor: "ASC" },
  });
  const inventoryIds = offers.map((offer) => offer.inventory_item_id);
  const sellerIds = [...new Set(offers.map((offer) => offer.seller_id))];
  const inventories = inventoryIds.length
    ? await service.listSaleInventoryItems({ id: inventoryIds })
    : [];
  const sellers = sellerIds.length
    ? await service.listMarketplaceSellers({ id: sellerIds, status: "ACTIVE" })
    : [];
  const sellerById = new Map(sellers.map((seller) => [seller.id, seller]));
  const inventoryById = new Map(inventories.map((item) => [item.id, item]));
  const profileIds = [
    ...new Set(offers.map((offer) => offer.shipping_profile_id)),
  ];
  const profiles = profileIds.length
    ? await service.listSellerShippingProfiles({ id: profileIds, active: true })
    : [];
  const profileById = new Map(profiles.map((profile) => [profile.id, profile]));
  let results = offers.flatMap((offer) => {
    const inventory = inventoryById.get(offer.inventory_item_id);
    const seller = sellerById.get(offer.seller_id);
    const profile = profileById.get(offer.shipping_profile_id);
    if (!inventory || !seller || !profile) return [];
    const available =
      Number(inventory.total_quantity) - Number(inventory.reserved_quantity);
    if (available < 1) return [];
    if (query.search?.trim()) {
      const search = query.search.trim().toLocaleLowerCase();
      const catalog = offer.catalog_snapshot as Record<string, unknown>;
      const searchable = [
        inventory.card_name,
        catalog.setName,
        catalog.setCode,
        catalog.collectorNumber,
        inventory.product_description,
      ]
        .filter((value): value is string => typeof value === "string")
        .join(" ")
        .toLocaleLowerCase();
      if (!searchable.includes(search)) return [];
    }
    if (query.gameSlug && inventory.game_slug !== query.gameSlug) return [];
    if (query.printingId && inventory.provider_printing_id !== query.printingId)
      return [];
    if (
      query.cardName &&
      inventory.card_name.toLocaleLowerCase() !==
        query.cardName.toLocaleLowerCase()
    )
      return [];
    if (query.sellerSlug && seller.slug !== query.sellerSlug) return [];
    const itemType = inventory.item_type === "ACCESSORY" ? "ACCESSORY" : "CARD";
    if (query.itemType && itemType !== query.itemType.toLocaleUpperCase())
      return [];
    if (query.category && inventory.accessory_category !== query.category)
      return [];
    if (query.condition && inventory.condition !== query.condition) return [];
    if (
      query.finish &&
      (itemType !== "CARD" || inventory.finish !== query.finish)
    )
      return [];
    if (
      query.language &&
      (itemType !== "CARD" || inventory.language !== query.language)
    )
      return [];
    const services = Array.isArray(profile.services)
      ? profile.services
      : ((profile.services as any)?.items ?? []);
    const shippingAmounts = services
      .map((item: any) => Number(item.baseAmountMinor))
      .filter(Number.isFinite);
    const photoValue = inventory.photo_urls;
    const photoUrls = Array.isArray(photoValue)
      ? photoValue
      : Array.isArray(photoValue?.items)
        ? photoValue.items
        : [];
    const offerCatalog = {
      ...(offer.catalog_snapshot as Record<string, unknown>),
      itemType,
      accessoryCategory: inventory.accessory_category ?? null,
      description: inventory.product_description ?? null,
      ...(itemType === "ACCESSORY"
        ? { imageUrl: photoUrls[0] ?? inventory.image_url ?? null }
        : {}),
    };
    return [
      {
        id: offer.id,
        slug: offer.slug,
        version: Number(offer.version),
        seller: {
          slug: seller.slug,
          displayName: seller.display_name,
          countryCode: seller.country_code,
          ratingAverage: Number(seller.rating_average),
          ratingCount: Number(seller.rating_count),
          returnPolicy: seller.return_policy,
        },
        itemType,
        accessoryCategory: inventory.accessory_category ?? null,
        description: inventory.product_description ?? null,
        catalog: offerCatalog,
        finish: inventory.finish,
        language: inventory.language,
        condition: inventory.condition,
        conditionNotes: inventory.condition_notes,
        availableQuantity: available,
        minimumQuantity: Number(offer.minimum_quantity),
        maximumQuantity: Math.min(Number(offer.maximum_quantity), available),
        unitPriceMinor: Number(offer.unit_price_minor),
        currency: offer.currency,
        shippingFromMinor: shippingAmounts.length
          ? Math.min(...shippingAmounts)
          : 0,
        trackedShippingAvailable: services.some(
          (item: any) => item.tracked === true,
        ),
        handlingDays: Number(profile.handling_days),
      },
    ];
  });
  if (query.sort === "rating")
    results.sort((a, b) => b.seller.ratingAverage - a.seller.ratingAverage);
  else if (query.sort === "handling")
    results.sort((a, b) => a.handlingDays - b.handlingDays);
  else if (query.sort === "landed")
    results.sort(
      (a, b) =>
        a.unitPriceMinor +
        a.shippingFromMinor -
        (b.unitPriceMinor + b.shippingFromMinor),
    );
  else results.sort((a, b) => a.unitPriceMinor - b.unitPriceMinor);
  return {
    offers: results.slice(query.offset, query.offset + query.limit),
    count: results.length,
  };
}

export async function publicSellerDirectory(
  service: MarketplaceModuleService,
  query: {
    search?: string;
    countryCode?: string;
    sort?: string;
    limit: number;
    offset: number;
  },
) {
  const { offers } = await publicOfferDtos(service, {
    sort: "landed",
    limit: 200,
    offset: 0,
  });
  const sellerBySlug = new Map<string, PublicSellerDirectoryDto>();

  for (const offer of offers) {
    const landedTotal = offer.unitPriceMinor + offer.shippingFromMinor;
    const current = sellerBySlug.get(offer.seller.slug);
    if (!current) {
      sellerBySlug.set(offer.seller.slug, {
        ...offer.seller,
        activeListingCount: 1,
        availableItemCount: offer.availableQuantity,
        startingTotalMinor: landedTotal,
        currency: offer.currency,
        trackedShippingAvailable: offer.trackedShippingAvailable,
        handlingDays: offer.handlingDays,
      });
      continue;
    }

    current.activeListingCount += 1;
    current.availableItemCount += offer.availableQuantity;
    current.trackedShippingAvailable ||= offer.trackedShippingAvailable;
    current.handlingDays = Math.min(current.handlingDays, offer.handlingDays);
    if (offer.currency === current.currency)
      current.startingTotalMinor = Math.min(
        current.startingTotalMinor,
        landedTotal,
      );
  }

  const allSellers = [...sellerBySlug.values()];
  const countries = [...new Set(allSellers.map((seller) => seller.countryCode))]
    .filter(Boolean)
    .sort();
  const search = query.search?.trim().toLocaleLowerCase();
  const countryCode = query.countryCode?.trim().toLocaleUpperCase();
  let sellers = allSellers.filter((seller) => {
    if (
      search &&
      !`${seller.displayName} ${seller.slug}`
        .toLocaleLowerCase()
        .includes(search)
    )
      return false;
    return !countryCode || seller.countryCode === countryCode;
  });

  if (query.sort === "inventory")
    sellers.sort(
      (a, b) =>
        b.activeListingCount - a.activeListingCount ||
        b.availableItemCount - a.availableItemCount,
    );
  else if (query.sort === "price")
    sellers.sort((a, b) => a.startingTotalMinor - b.startingTotalMinor);
  else if (query.sort === "name")
    sellers.sort((a, b) => a.displayName.localeCompare(b.displayName));
  else
    sellers.sort(
      (a, b) =>
        b.ratingAverage - a.ratingAverage ||
        b.ratingCount - a.ratingCount ||
        b.activeListingCount - a.activeListingCount,
    );

  return {
    sellers: sellers.slice(query.offset, query.offset + query.limit),
    count: sellers.length,
    countries,
  };
}
