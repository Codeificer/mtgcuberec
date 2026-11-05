import { ACCESSORY_CATEGORIES } from "@repo/commerce-links";

export const SELLER_STOREFRONT_PAGE_SIZE = 24;

export const SELLER_ITEM_TYPES = [
  ["CARD", "Cards"],
  ["ACCESSORY", "Accessories"],
] as const;

export const SELLER_ACCESSORY_CATEGORIES = ACCESSORY_CATEGORIES;

export const SELLER_CONDITIONS = [
  ["NEAR_MINT", "Near mint"],
  ["LIGHTLY_PLAYED", "Lightly played"],
  ["MODERATELY_PLAYED", "Moderately played"],
  ["HEAVILY_PLAYED", "Heavily played"],
  ["DAMAGED", "Damaged"],
] as const;

export const SELLER_FINISHES = [
  ["NONFOIL", "Nonfoil"],
  ["FOIL", "Foil"],
  ["ETCHED", "Etched"],
] as const;

export const SELLER_SORTS = [
  ["landed", "Lowest total"],
  ["price", "Lowest card price"],
  ["handling", "Fastest handling"],
] as const;

export type SellerStorefrontFilters = {
  q: string;
  condition: string;
  finish: string;
  language: string;
  itemType: string;
  category: string;
  sort: (typeof SELLER_SORTS)[number][0];
  page: number;
};

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function oneOf(value: string, choices: readonly (readonly [string, string])[]) {
  return choices.some(([choice]) => choice === value) ? value : "";
}

export function normalizeSellerStorefrontFilters(
  searchParams: SearchParams = {},
): SellerStorefrontFilters {
  const page = Number.parseInt(first(searchParams.page), 10);
  const sort = oneOf(first(searchParams.sort), SELLER_SORTS);

  return {
    q: first(searchParams.q).trim().slice(0, 100),
    condition: oneOf(first(searchParams.condition), SELLER_CONDITIONS),
    finish: oneOf(first(searchParams.finish), SELLER_FINISHES),
    language: /^[a-z]{2,3}(?:-[a-z]{2,4})?$/i.test(first(searchParams.language))
      ? first(searchParams.language).toLowerCase()
      : "",
    itemType: oneOf(first(searchParams.itemType), SELLER_ITEM_TYPES),
    category: ACCESSORY_CATEGORIES.some(
      (category) => category.handle === first(searchParams.category),
    )
      ? first(searchParams.category)
      : "",
    sort: (sort || "landed") as SellerStorefrontFilters["sort"],
    page: Number.isFinite(page) ? Math.min(10_000, Math.max(1, page)) : 1,
  };
}

export function sellerStorefrontHref(
  slug: string,
  filters: SellerStorefrontFilters,
  page = filters.page,
) {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.condition) params.set("condition", filters.condition);
  if (filters.finish) params.set("finish", filters.finish);
  if (filters.language) params.set("language", filters.language);
  if (filters.itemType) params.set("itemType", filters.itemType);
  if (filters.category) params.set("category", filters.category);
  if (filters.sort !== "landed") params.set("sort", filters.sort);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  const path = `/shop/sellers/${encodeURIComponent(slug)}`;
  return query ? `${path}?${query}` : path;
}

export function hasSellerStorefrontFilters(filters: SellerStorefrontFilters) {
  return Boolean(
    filters.q ||
    filters.condition ||
    filters.finish ||
    filters.language ||
    filters.itemType ||
    filters.category ||
    filters.sort !== "landed",
  );
}
