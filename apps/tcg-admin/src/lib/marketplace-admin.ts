import { parsePageNumber } from "@/lib/admin-inputs.mjs";

export const MARKETPLACE_PAGE_SIZE = 50;

export type MarketplaceSearchParams = {
  page?: string;
  q?: string;
  status?: string;
};

export function marketplaceQueueState(
  searchParams: MarketplaceSearchParams,
  statuses: readonly string[],
  defaultStatus = "ALL",
) {
  const query = searchParams.q?.trim().slice(0, 120) ?? "";
  const page = parsePageNumber(searchParams.page);
  const requestedStatus = searchParams.status?.toUpperCase() ?? "";
  const status = statuses.includes(requestedStatus)
    ? requestedStatus
    : defaultStatus;
  const params = new URLSearchParams({
    limit: String(MARKETPLACE_PAGE_SIZE),
    offset: String((page - 1) * MARKETPLACE_PAGE_SIZE),
  });
  if (query) params.set("q", query);
  if (status !== "ALL") params.set("status", status);
  return { query, page, status, params };
}

export function marketplacePages(count: number) {
  return Math.max(1, Math.ceil(count / MARKETPLACE_PAGE_SIZE));
}

export function formatMarketplaceMoney(value: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(value / 100);
}
