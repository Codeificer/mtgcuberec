export type CatalogCard = {
  scryfallId: string;
  name: string;
  manaCost?: string;
  cmc: number;
  colors: string[];
  colorIdentity?: string[];
  type: string;
  rarity: string;
  set: string;
  setName?: string;
  collectorNumber?: string;
  imageUrl?: string;
  previewImageUrl?: string;
  oracleText?: string;
  power?: string;
  toughness?: string;
  prices?: {
    usd?: string | null;
    usd_foil?: string | null;
    usd_etched?: string | null;
    eur?: string | null;
  };
};

export type CardSearchResult = {
  items: CatalogCard[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasMore?: boolean;
};

export type CatalogSet = {
  code: string;
  name: string;
  cardCount: number;
  releasedAt: string | null;
  setType: string | null;
  digital: boolean;
  symbolUrl: string;
  topCard: {
    scryfallId: string;
    name: string;
    imageUrl: string | null;
    previewImageUrl: string | null;
    cubeCount: number;
  } | null;
};

export type CatalogSetSearchResult = {
  items: CatalogSet[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export type CatalogSetSearchParams = {
  q?: string;
  sort?: "release" | "name";
  release?: "all" | "upcoming" | "released";
  page?: number;
  pageSize?: number;
};

export type CardSearchParams = {
  scryfallId?: string;
  q?: string;
  colors?: string[];
  exactColors?: boolean;
  supertypes?: string[];
  types?: string[];
  subtypes?: string[];
  rarities?: string[];
  oracleText?: string;
  keywords?: string[];
  formats?: string[];
  set?: string;
  collectorNumber?: string;
  finish?: "nonfoil" | "foil" | "etched";
  includePrintings?: boolean;
  cmcMin?: number;
  cmcMax?: number;
  powerMin?: number;
  powerMax?: number;
  toughnessMin?: number;
  toughnessMax?: number;
  priceMin?: number;
  priceMax?: number;
  includeTokens?: boolean;
  includeArtCards?: boolean;
  includeNumberedCards?: boolean;
  page?: number;
  pageSize?: number;
};

export const EMPTY_CARD_SEARCH_RESULT: CardSearchResult = {
  items: [],
  total: 0,
  page: 1,
  pageSize: 20,
  totalPages: 0,
};

export function cardSearchParams(params: CardSearchParams): URLSearchParams {
  const query = new URLSearchParams();
  if (params.scryfallId) query.set("scryfallId", params.scryfallId);
  if (params.q) query.set("q", params.q);
  if (params.colors?.length) query.set("colors", params.colors.join(","));
  if (params.exactColors) query.set("exactColors", "true");
  if (params.supertypes?.length)
    query.set("supertypes", params.supertypes.join(","));
  if (params.types?.length) query.set("types", params.types.join(","));
  if (params.subtypes?.length) query.set("subtypes", params.subtypes.join(","));
  if (params.rarities?.length) query.set("rarities", params.rarities.join(","));
  if (params.oracleText) query.set("oracleText", params.oracleText);
  if (params.keywords?.length) query.set("keywords", params.keywords.join(","));
  if (params.formats?.length) query.set("formats", params.formats.join(","));
  if (params.set) query.set("set", params.set);
  if (params.collectorNumber)
    query.set("collectorNumber", params.collectorNumber);
  if (params.finish) query.set("finish", params.finish);
  if (params.includePrintings) query.set("includePrintings", "true");
  if (params.cmcMin !== undefined) query.set("cmcMin", String(params.cmcMin));
  if (params.cmcMax !== undefined) query.set("cmcMax", String(params.cmcMax));
  if (params.powerMin !== undefined)
    query.set("powerMin", String(params.powerMin));
  if (params.powerMax !== undefined)
    query.set("powerMax", String(params.powerMax));
  if (params.toughnessMin !== undefined)
    query.set("toughnessMin", String(params.toughnessMin));
  if (params.toughnessMax !== undefined)
    query.set("toughnessMax", String(params.toughnessMax));
  if (params.priceMin !== undefined)
    query.set("priceMin", String(params.priceMin));
  if (params.priceMax !== undefined)
    query.set("priceMax", String(params.priceMax));
  if (params.includeTokens) query.set("includeTokens", "true");
  if (params.includeArtCards) query.set("includeArtCards", "true");
  if (params.includeNumberedCards) query.set("includeNumberedCards", "true");
  if (params.page) query.set("page", String(params.page));
  if (params.pageSize) query.set("pageSize", String(params.pageSize));
  return query;
}

export function catalogSetSearchParams(
  params: CatalogSetSearchParams,
): URLSearchParams {
  const query = new URLSearchParams();
  if (params.q) query.set("q", params.q);
  if (params.sort) query.set("sort", params.sort);
  if (params.release && params.release !== "all")
    query.set("release", params.release);
  if (params.page) query.set("page", String(params.page));
  if (params.pageSize) query.set("pageSize", String(params.pageSize));
  return query;
}

export function createCatalogClient(options: {
  baseUrl: string;
  fetchImpl?: typeof fetch;
  userAgent?: string;
  fallback?: CardSearchResult;
  requestInit?: RequestInit & { next?: { revalidate?: number } };
}) {
  const fetchImpl = options.fetchImpl ?? fetch;
  const fallback = options.fallback ?? EMPTY_CARD_SEARCH_RESULT;
  return {
    async search(params: CardSearchParams): Promise<CardSearchResult> {
      const url = new URL("/api/cards/search", options.baseUrl);
      url.search = cardSearchParams(params).toString();
      try {
        const headers = new Headers(options.requestInit?.headers);
        if (options.userAgent) headers.set("User-Agent", options.userAgent);
        const response = await fetchImpl(url, {
          ...options.requestInit,
          headers,
        });
        if (!response.ok) return fallback;
        return (await response.json()) as CardSearchResult;
      } catch {
        return fallback;
      }
    },
    async sets(
      params: CatalogSetSearchParams = {},
    ): Promise<CatalogSetSearchResult> {
      const fallback: CatalogSetSearchResult = {
        items: [],
        total: 0,
        page: 1,
        pageSize: params.pageSize ?? 24,
        totalPages: 1,
      };
      const url = new URL("/api/cards/sets", options.baseUrl);
      url.search = catalogSetSearchParams(params).toString();
      try {
        const headers = new Headers(options.requestInit?.headers);
        if (options.userAgent) headers.set("User-Agent", options.userAgent);
        const response = await fetchImpl(url, {
          ...options.requestInit,
          headers,
        });
        if (!response.ok) return fallback;
        return (await response.json()) as CatalogSetSearchResult;
      } catch {
        return fallback;
      }
    },
  };
}
