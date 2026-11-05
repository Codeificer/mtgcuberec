/**
 * card-search-client.ts  (server-side only — never "use client")
 *
 * Typed fetch wrapper that calls mtg-main's public card search API
 * (GET /api/cards/search) and returns strongly-typed results.
 *
 * Uses the standard local MTGCubeRec origin when MTGCUBEREC_URL is unset and
 * falls back gracefully when the upstream service is unreachable.
 */

import {
  createCatalogClient,
  type CardSearchParams,
  type CardSearchResult,
  type CatalogSetSearchParams,
  type CatalogSetSearchResult,
  type CatalogCard,
} from "@repo/mtg-catalog-client";

export type TcgCard = CatalogCard;
export type { CardSearchParams, CardSearchResult };
export type {
  CatalogSet,
  CatalogSetSearchParams,
  CatalogSetSearchResult,
} from "@repo/mtg-catalog-client";

function catalogClient() {
  const base = process.env.MTGCUBEREC_URL ?? "http://localhost:3001";
  return createCatalogClient({
    baseUrl: base,
    userAgent: "TCGRec/1.0",
    requestInit: { next: { revalidate: 60 } },
  });
}

/**
 * Fetch cards from mtg-main's CardCache via the public REST API.
 * Server-side only; MTGCUBEREC_URL must not be exposed to the browser.
 */
export async function searchCards(
  params: CardSearchParams,
): Promise<CardSearchResult> {
  return catalogClient().search(params);
}

export async function searchSets(
  params: CatalogSetSearchParams,
): Promise<CatalogSetSearchResult> {
  return catalogClient().sets(params);
}
