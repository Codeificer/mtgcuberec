import "server-only";
import type { Game } from "@/lib/site-data";

const GAME_SLUGS: Record<string, string> = {
  "magic-the-gathering": "magic-the-gathering",
  "pokemon-tcg": "pokemon",
  "one-piece-card-game": "one-piece-card-game",
  "dragon-ball-super": "dragon-ball-super",
  lorcana: "lorcana",
  "star-wars-unlimited": "star-wars-unlimited",
};

const PROVIDER_GAME_SLUGS = Object.fromEntries(
  Object.entries(GAME_SLUGS).map(([siteSlug, providerSlug]) => [
    providerSlug,
    siteSlug,
  ]),
);

export type MultiGameCatalogCard = {
  id: string;
  name: string;
  number: string;
  rarity: string;
  imageUrl: string | null;
  gameName: string;
  gameSlug: string;
  setName: string;
  printing: string;
};

export type MultiGameCatalogResult = {
  items: MultiGameCatalogCard[];
  total: number;
  page: number;
  hasMore: boolean;
  configured: boolean;
  provider: "TCG API";
};

function finite(value: unknown): number | null {
  const number = Number(value);
  return value !== null && value !== undefined && Number.isFinite(number)
    ? number
    : null;
}

export async function searchMultiGameCatalog(input: {
  q: string;
  game?: Game;
  page?: number;
  pageSize?: number;
}): Promise<MultiGameCatalogResult> {
  const apiKey = process.env.TCGAPI_KEY?.trim();
  const page = Math.max(1, Math.trunc(input.page ?? 1));
  if (!apiKey)
    return {
      items: [],
      total: 0,
      page,
      hasMore: false,
      configured: false,
      provider: "TCG API",
    };
  const query = new URLSearchParams({
    q: input.q.trim().slice(0, 100),
    type: "Cards",
    page: String(page),
    per_page: String(Math.min(100, Math.max(1, input.pageSize ?? 24))),
  });
  if (input.game)
    query.set("game", GAME_SLUGS[input.game.slug] ?? input.game.slug);
  try {
    const response = await fetch(
      `${process.env.TCGAPI_URL ?? "https://api.tcgapi.dev/v1"}/search?${query}`,
      {
        headers: { "X-API-Key": apiKey, "user-agent": "TCGRec/1.0" },
        next: { revalidate: 300 },
        signal: AbortSignal.timeout(8_000),
      },
    );
    if (!response.ok) throw new Error("catalog unavailable");
    const body = (await response.json()) as {
      data?: Array<Record<string, unknown>>;
      meta?: Record<string, unknown>;
    };
    return {
      items: (body.data ?? [])
        .map((card) => ({
          id: String(card.id ?? card.tcgplayer_id ?? ""),
          name: String(card.name ?? "Unknown card"),
          number: String(card.number ?? ""),
          rarity: String(card.rarity ?? "Unknown rarity"),
          imageUrl: typeof card.image_url === "string" ? card.image_url : null,
          gameName: String(
            card.game_name ?? input.game?.name ?? "Trading card game",
          ),
          gameSlug:
            input.game?.slug ??
            PROVIDER_GAME_SLUGS[String(card.game_slug ?? "")] ??
            String(card.game_slug ?? ""),
          setName: String(card.set_name ?? "Unknown set"),
          printing: String(card.printing ?? "Normal"),
        }))
        .filter((card) => card.id),
      total: Math.max(0, Math.trunc(finite(body.meta?.total) ?? 0)),
      page: Math.max(1, Math.trunc(finite(body.meta?.page) ?? page)),
      hasMore: body.meta?.has_more === true,
      configured: true,
      provider: "TCG API",
    };
  } catch {
    return {
      items: [],
      total: 0,
      page,
      hasMore: false,
      configured: true,
      provider: "TCG API",
    };
  }
}
