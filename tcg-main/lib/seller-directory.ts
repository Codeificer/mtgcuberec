export const SELLER_DIRECTORY_PAGE_SIZE = 12;

export const SELLER_DIRECTORY_SORTS = [
  ["rating", "Highest rated"],
  ["inventory", "Most listings"],
  ["price", "Lowest starting total"],
  ["name", "Shop name"],
] as const;

export type SellerDirectoryFilters = {
  q: string;
  country: string;
  sort: (typeof SELLER_DIRECTORY_SORTS)[number][0];
  page: number;
};

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export function normalizeSellerDirectoryFilters(
  searchParams: SearchParams = {},
): SellerDirectoryFilters {
  const rawSort = first(searchParams.sort);
  const sort = SELLER_DIRECTORY_SORTS.some(([value]) => value === rawSort)
    ? rawSort
    : "rating";
  const page = Number.parseInt(first(searchParams.page), 10);
  const rawCountry = first(searchParams.country).trim().toLocaleUpperCase();

  return {
    q: first(searchParams.q).trim().slice(0, 100),
    country: /^[A-Z]{2}$/.test(rawCountry) ? rawCountry : "",
    sort: sort as SellerDirectoryFilters["sort"],
    page: Number.isFinite(page) ? Math.min(10_000, Math.max(1, page)) : 1,
  };
}

export function sellerDirectoryHref(
  filters: SellerDirectoryFilters,
  page = filters.page,
) {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.country) params.set("country", filters.country);
  if (filters.sort !== "rating") params.set("sort", filters.sort);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/shop/sellers?${query}` : "/shop/sellers";
}
