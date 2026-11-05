export interface MarketplaceLink {
  label: string;
  href: string;
}

/**
 * Canonical taxonomy for physical, non-card products sold through TCGRec.
 *
 * Handles are durable public filter values, so consumers should display the
 * label but persist and link with the handle.
 */
export const ACCESSORY_CATEGORIES = [
  { handle: "playmats", name: "Playmats" },
  { handle: "card-sleeves", name: "Card Sleeves" },
  { handle: "deck-boxes", name: "Deck Boxes" },
  { handle: "life-counters", name: "Life Counters" },
  { handle: "storage-binders", name: "Storage Binders" },
  { handle: "protective-pages", name: "Protective Pages" },
  { handle: "dice", name: "Dice" },
] as const;

export type AccessoryCategoryHandle =
  (typeof ACCESSORY_CATEGORIES)[number]["handle"];

export const LEGACY_ACCESSORY_CATEGORY_HANDLES = [
  "sleeves",
  "dice-counters",
  "binders",
] as const;

export function accessoryCategoryByHandle(handle: string) {
  return (
    ACCESSORY_CATEGORIES.find((category) => category.handle === handle) ?? null
  );
}

export function magicMarketplaceLinks(cardName: string): MarketplaceLink[] {
  const query = encodeURIComponent(cardName);
  return [
    {
      label: "TCGplayer",
      href: `https://www.tcgplayer.com/search/magic/product?productLineName=magic&q=${query}&view=grid`,
    },
    {
      label: "Card Kingdom",
      href: `https://www.cardkingdom.com/catalog/search?search=header&filter%5Bname%5D=${query}`,
    },
    {
      label: "Cardmarket",
      href: `https://www.cardmarket.com/en/Magic/Products/Search?searchString=${query}`,
    },
  ];
}

export interface AffiliateOptions {
  partner?: string;
  source?: string;
  campaign?: string;
}

function affiliateParams(options: AffiliateOptions): URLSearchParams {
  const source = options.source ?? "mtgcuberec";
  const params = new URLSearchParams({
    utm_medium: "affiliate",
    utm_source: source,
    utm_campaign: options.campaign ?? source,
  });
  if (options.partner) params.set("partner", options.partner);
  return params;
}

export function tcgPlayerCardUrl(
  cardName: string,
  options: AffiliateOptions = {},
): string {
  const params = affiliateParams(options);
  params.set("q", cardName);
  return `https://www.tcgplayer.com/search/magic/product?${params}`;
}

export function tcgPlayerMassEntryPayload(
  cards: Array<{ name: string; quantity?: number }>,
): string {
  return cards
    .filter((card) => card.name)
    .map((card) => `${card.quantity ?? 1} ${card.name}`)
    .join("||");
}

export function tcgPlayerMassEntryUrl(
  cards: Array<{ name: string; quantity?: number }>,
  options: AffiliateOptions = {},
): string {
  const params = affiliateParams(options);
  params.set("c", tcgPlayerMassEntryPayload(cards));
  return `https://www.tcgplayer.com/massentry?${params}`;
}

export type ShoppingListFinish = "any" | "regular" | "foil";
export type ShoppingListCondition =
  | "any"
  | "near-mint"
  | "lightly-played"
  | "moderately-played"
  | "heavily-played"
  | "damaged";

export interface ShoppingListItem {
  gameSlug: string;
  gameName: string;
  printingId: string;
  cardName: string;
  setCode: string;
  setName: string;
  collectorNumber: string;
  finish: ShoppingListFinish;
  condition: ShoppingListCondition;
  quantity: number;
  unitPriceMinor: number | null;
  regularPriceMinor?: number | null;
  foilPriceMinor?: number | null;
  currency: string;
  imageUrl: string | null;
  priceSource: string;
}

function boundedText(value: unknown, length: number): string {
  return typeof value === "string" ? value.trim().slice(0, length) : "";
}

function boundedQuantity(value: unknown): number {
  const parsed = Number.parseInt(String(value), 10);
  return Number.isFinite(parsed) ? Math.min(99, Math.max(1, parsed)) : 1;
}

function normalizeShoppingItem(value: unknown): ShoppingListItem | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const item = value as Record<string, unknown>;
  const gameSlug = boundedText(item.gameSlug, 80);
  const gameName = boundedText(item.gameName, 100);
  const printingId = boundedText(item.printingId, 160);
  const cardName = boundedText(item.cardName, 200);
  if (!gameSlug || !gameName || !printingId || !cardName) return null;
  const finish = ["any", "regular", "foil"].includes(String(item.finish))
    ? (item.finish as ShoppingListFinish)
    : "any";
  const condition = [
    "any",
    "near-mint",
    "lightly-played",
    "moderately-played",
    "heavily-played",
    "damaged",
  ].includes(String(item.condition))
    ? (item.condition as ShoppingListCondition)
    : "any";
  const normalizePrice = (value: unknown) => {
    const price = Number(value);
    return value !== null &&
      value !== undefined &&
      Number.isInteger(price) &&
      price >= 0
      ? price
      : null;
  };
  const unitPriceMinor = normalizePrice(item.unitPriceMinor);
  const regularPriceMinor =
    normalizePrice(item.regularPriceMinor) ??
    (finish !== "foil" ? unitPriceMinor : null);
  const foilPriceMinor =
    normalizePrice(item.foilPriceMinor) ??
    (finish === "foil" ? unitPriceMinor : null);
  const currency = boundedText(item.currency, 3).toUpperCase();
  return {
    gameSlug,
    gameName,
    printingId,
    cardName,
    setCode: boundedText(item.setCode, 30).toUpperCase(),
    setName: boundedText(item.setName, 160),
    collectorNumber: boundedText(item.collectorNumber, 40),
    finish,
    condition,
    quantity: boundedQuantity(item.quantity),
    unitPriceMinor,
    regularPriceMinor,
    foilPriceMinor,
    currency: /^[A-Z]{3}$/.test(currency) ? currency : "USD",
    imageUrl: boundedText(item.imageUrl, 1000) || null,
    priceSource: boundedText(item.priceSource, 120) || "Unknown source",
  };
}

export function shoppingItemKey(
  item: Pick<ShoppingListItem, "gameSlug" | "printingId" | "finish">,
): string {
  return `${item.gameSlug}:${item.printingId}:${item.finish}`;
}

export function normalizeShoppingItems(value: unknown): ShoppingListItem[] {
  if (!Array.isArray(value)) return [];
  const normalized: ShoppingListItem[] = [];
  for (const rawItem of value.slice(0, 500)) {
    const item = normalizeShoppingItem(rawItem);
    if (!item) continue;
    const key = shoppingItemKey(item);
    const existingIndex = normalized.findIndex(
      (candidate) => shoppingItemKey(candidate) === key,
    );
    const existing = normalized[existingIndex];
    if (!existing) normalized.push(item);
    else
      normalized[existingIndex] = {
        ...item,
        quantity: Math.min(99, existing.quantity + item.quantity),
      };
  }
  return normalized;
}

export function addShoppingItem(
  items: ShoppingListItem[],
  value: ShoppingListItem,
): ShoppingListItem[] {
  return normalizeShoppingItems([...items, value]);
}

export function setShoppingItemQuantity(
  items: ShoppingListItem[],
  key: string,
  quantity: number,
): ShoppingListItem[] {
  return normalizeShoppingItems(items).map((item) =>
    shoppingItemKey(item) === key
      ? { ...item, quantity: boundedQuantity(quantity) }
      : item,
  );
}

export function setShoppingItemFinish(
  items: ShoppingListItem[],
  key: string,
  finish: ShoppingListFinish,
): ShoppingListItem[] {
  const normalized = normalizeShoppingItems(items);
  const item = normalized.find(
    (candidate) => shoppingItemKey(candidate) === key,
  );
  if (!item || !["any", "regular", "foil"].includes(finish)) return normalized;
  const remaining = normalized.filter(
    (candidate) => shoppingItemKey(candidate) !== key,
  );
  const unitPriceMinor =
    finish === "foil"
      ? (item.foilPriceMinor ?? null)
      : (item.regularPriceMinor ?? null);
  return addShoppingItem(remaining, { ...item, finish, unitPriceMinor });
}

export function setShoppingItemCondition(
  items: ShoppingListItem[],
  key: string,
  condition: ShoppingListCondition,
): ShoppingListItem[] {
  const allowed: ShoppingListCondition[] = [
    "any",
    "near-mint",
    "lightly-played",
    "moderately-played",
    "heavily-played",
    "damaged",
  ];
  if (!allowed.includes(condition)) return normalizeShoppingItems(items);
  return normalizeShoppingItems(items).map((item) =>
    shoppingItemKey(item) === key ? { ...item, condition } : item,
  );
}

export function removeShoppingItem(
  items: ShoppingListItem[],
  key: string,
): ShoppingListItem[] {
  return normalizeShoppingItems(items).filter(
    (item) => shoppingItemKey(item) !== key,
  );
}

export type CartOptimizationNeed = {
  key: string;
  quantity: number;
};

export type CartOptimizationOffer = {
  id: string;
  needKey: string;
  sellerId: string;
  unitPriceMinor: number;
  shippingMinor: number;
  availableQuantity: number;
};

export type CartOptimizationResult = {
  selected: Array<CartOptimizationOffer & { quantity: number }>;
  cardCostMinor: number;
  shippingCostMinor: number;
  sellerGroupCostMinor: number;
  totalMinor: number;
  sellerCount: number;
  fulfilled: number;
  requested: number;
};

/**
 * Finds the least expensive complete cart across seller subsets. Shipping is
 * charged once per selected seller using that seller's lowest applicable
 * quoted shipment, plus the caller's optional per-seller operational cost.
 * The exact subset search is intentionally bounded; marketplace result pages
 * should pass only their best candidates per requested item.
 */
export function optimizeMultiSellerCart(input: {
  needs: CartOptimizationNeed[];
  offers: CartOptimizationOffer[];
  sellerGroupCostMinor?: number;
  maxSellers?: number;
}): CartOptimizationResult {
  const needs = input.needs
    .filter(
      (need) =>
        need.key && Number.isInteger(need.quantity) && need.quantity > 0,
    )
    .slice(0, 50);
  const requested = needs.reduce((sum, need) => sum + need.quantity, 0);
  const candidates = input.offers.filter(
    (offer) =>
      needs.some((need) => need.key === offer.needKey) &&
      [
        offer.unitPriceMinor,
        offer.shippingMinor,
        offer.availableQuantity,
      ].every((value) => Number.isInteger(value) && value >= 0),
  );
  const sellerIds = [
    ...new Set(candidates.map((offer) => offer.sellerId)),
  ].slice(0, Math.min(16, Math.max(1, input.maxSellers ?? 12)));
  const groupCost = Math.max(0, Math.trunc(input.sellerGroupCostMinor ?? 0));
  let best: CartOptimizationResult | null = null;

  for (let mask = 1; mask < 1 << sellerIds.length; mask += 1) {
    const allowed = new Set(
      sellerIds.filter((_, index) => Boolean(mask & (1 << index))),
    );
    const selected: CartOptimizationResult["selected"] = [];
    let cardCostMinor = 0;
    let fulfilled = 0;
    for (const need of needs) {
      let remaining = need.quantity;
      const matching = candidates
        .filter(
          (offer) => offer.needKey === need.key && allowed.has(offer.sellerId),
        )
        .sort(
          (a, b) =>
            a.unitPriceMinor - b.unitPriceMinor ||
            a.shippingMinor - b.shippingMinor,
        );
      for (const offer of matching) {
        if (!remaining) break;
        const quantity = Math.min(remaining, offer.availableQuantity);
        if (!quantity) continue;
        selected.push({ ...offer, quantity });
        cardCostMinor += offer.unitPriceMinor * quantity;
        fulfilled += quantity;
        remaining -= quantity;
      }
      if (remaining) break;
    }
    if (fulfilled !== requested) continue;
    const usedSellers = [...new Set(selected.map((offer) => offer.sellerId))];
    const shippingCostMinor = usedSellers.reduce((sum, sellerId) => {
      const quotes = selected
        .filter((offer) => offer.sellerId === sellerId)
        .map((offer) => offer.shippingMinor);
      return sum + Math.min(...quotes);
    }, 0);
    const sellerGroupCostMinor = groupCost * usedSellers.length;
    const totalMinor = cardCostMinor + shippingCostMinor + sellerGroupCostMinor;
    const result: CartOptimizationResult = {
      selected,
      cardCostMinor,
      shippingCostMinor,
      sellerGroupCostMinor,
      totalMinor,
      sellerCount: usedSellers.length,
      fulfilled,
      requested,
    };
    if (
      !best ||
      result.totalMinor < best.totalMinor ||
      (result.totalMinor === best.totalMinor &&
        result.sellerCount < best.sellerCount)
    )
      best = result;
  }

  return (
    best ?? {
      selected: [],
      cardCostMinor: 0,
      shippingCostMinor: 0,
      sellerGroupCostMinor: 0,
      totalMinor: 0,
      sellerCount: 0,
      fulfilled: 0,
      requested,
    }
  );
}

export type RewardActivity = "PURCHASE" | "REVIEW" | "REFERRAL" | "PROMOTION";

export function rewardPointsForActivity(
  activity: RewardActivity,
  purchaseSubtotalMinor = 0,
): number {
  if (activity === "PURCHASE")
    return Math.max(0, Math.floor(purchaseSubtotalMinor / 100));
  if (activity === "REVIEW") return 25;
  if (activity === "REFERRAL") return 250;
  return 100;
}

export function summarizeShoppingItems(items: ShoppingListItem[]) {
  const normalized = normalizeShoppingItems(items);
  const subtotals: Record<string, number> = {};
  let totalQuantity = 0;
  let missingPriceQuantity = 0;
  for (const item of normalized) {
    totalQuantity += item.quantity;
    if (item.unitPriceMinor === null) {
      missingPriceQuantity += item.quantity;
      continue;
    }
    subtotals[item.currency] =
      (subtotals[item.currency] ?? 0) + item.unitPriceMinor * item.quantity;
  }
  return {
    uniqueItems: normalized.length,
    totalQuantity,
    missingPriceQuantity,
    subtotals,
  };
}

export function shoppingListText(items: ShoppingListItem[]): string {
  return normalizeShoppingItems(items)
    .map((item) => {
      const printing = [
        item.setCode,
        item.collectorNumber ? `#${item.collectorNumber}` : "",
      ]
        .filter(Boolean)
        .join(" ");
      const preferences = [
        item.finish !== "any" ? item.finish : "",
        item.condition !== "any" ? item.condition : "",
      ]
        .filter(Boolean)
        .join(", ");
      return `${item.quantity} ${item.cardName}${printing ? ` [${printing}]` : ""}${preferences ? ` (${preferences})` : ""}`;
    })
    .join("\n");
}

function csvCell(value: string | number): string {
  return `"${String(value).replaceAll('"', '""')}"`;
}

export function shoppingListCsv(items: ShoppingListItem[]): string {
  const header = [
    "Game",
    "Card",
    "Set",
    "Collector number",
    "Finish",
    "Condition",
    "Quantity",
    "Unit price",
    "Currency",
    "Price source",
  ];
  const rows = normalizeShoppingItems(items).map((item) => [
    item.gameName,
    item.cardName,
    item.setCode,
    item.collectorNumber,
    item.finish,
    item.condition,
    item.quantity,
    item.unitPriceMinor === null ? "" : (item.unitPriceMinor / 100).toFixed(2),
    item.currency,
    item.priceSource,
  ]);
  return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
}
