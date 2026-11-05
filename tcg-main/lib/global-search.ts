import { searchCards } from "@/lib/card-search-client";
import {
  curatedCardHref,
  gameForCard,
  searchCuratedCards,
} from "@/lib/card-directory";
import { cardPath, gameToolPath, gearProductPath } from "@/lib/game-routes";
import { isStoreConfigured, listProducts } from "@/lib/medusa-store";
import { articles, games, type Game } from "@/lib/site-data";

export const GLOBAL_SEARCH_TYPES = [
  "all",
  "cards",
  "gear",
  "articles",
  "games",
  "tools",
] as const;
export type GlobalSearchType = (typeof GLOBAL_SEARCH_TYPES)[number];

export type GlobalSearchItem = {
  id: string;
  kind: Exclude<GlobalSearchType, "all">;
  title: string;
  detail: string;
  href: string;
  imageUrl?: string;
};

export type GlobalSearchResults = {
  query: string;
  items: GlobalSearchItem[];
  unavailable: string[];
};

export function normalizeGlobalSearchQuery(value: unknown) {
  return typeof value === "string"
    ? value.trim().replace(/\s+/g, " ").slice(0, 100)
    : "";
}

export function normalizeGlobalSearchType(value: unknown): GlobalSearchType {
  return typeof value === "string" &&
    GLOBAL_SEARCH_TYPES.includes(value as GlobalSearchType)
    ? (value as GlobalSearchType)
    : "all";
}

function matches(text: string, query: string) {
  return text.toLocaleLowerCase().includes(query.toLocaleLowerCase());
}

function gameForArticle(gameName: string) {
  const normalized = gameName.toLocaleLowerCase();
  return games.find(
    (game) =>
      game.shortName.toLocaleLowerCase() === normalized ||
      game.name.toLocaleLowerCase() === normalized,
  );
}

export async function searchAcrossTcgRec(
  rawQuery: unknown,
  options: { game?: Game; limitPerType?: number } = {},
): Promise<GlobalSearchResults> {
  const query = normalizeGlobalSearchQuery(rawQuery);
  const limit = Math.min(20, Math.max(1, options.limitPerType ?? 8));
  if (query.length < 2) return { query, items: [], unavailable: [] };

  const activeGame = options.game;
  const mtg = games.find((game) => game.slug === "magic-the-gathering")!;
  const cardPromise =
    !activeGame || activeGame.slug === mtg.slug
      ? searchCards({ q: query, pageSize: limit })
      : Promise.resolve({
          items: [],
          total: 0,
          page: 1,
          pageSize: limit,
          totalPages: 0,
        });
  const gearPromise = isStoreConfigured()
    ? listProducts({ q: query, limit }).then((result) => result.products)
    : Promise.resolve(null);
  const [cardResult, gearResult] = await Promise.allSettled([
    cardPromise,
    gearPromise,
  ]);
  const unavailable: string[] = [];
  if (cardResult.status === "rejected") unavailable.push("cards");
  if (gearResult.status === "rejected" || gearResult.value === null)
    unavailable.push("gear");

  const cardItems: GlobalSearchItem[] =
    cardResult.status === "fulfilled"
      ? cardResult.value.items.slice(0, limit).map((card) => ({
          id: `card:${card.scryfallId}`,
          kind: "cards",
          title: card.name,
          detail: `${card.setName ?? card.set.toUpperCase()} · ${card.type}`,
          href: cardPath(mtg, card.name),
          imageUrl: card.previewImageUrl ?? card.imageUrl,
        }))
      : [];

  const curatedCardItems: GlobalSearchItem[] = searchCuratedCards(
    query,
    activeGame,
  )
    .filter((card) => gameForCard(card)?.slug !== mtg.slug)
    .slice(0, limit)
    .map((card) => {
      const cardGame = gameForCard(card)!;
      return {
        id: `card:${cardGame.slug}:${card.name}`,
        kind: "cards",
        title: card.name,
        detail: `${cardGame.name} · ${card.type} · ${card.role}`,
        href: curatedCardHref(card),
        imageUrl: card.image,
      };
    });

  const gearItems: GlobalSearchItem[] =
    gearResult.status === "fulfilled" && gearResult.value
      ? gearResult.value.slice(0, limit).map((product) => ({
          id: `gear:${product.id}`,
          kind: "gear",
          title: product.title,
          detail: `${product.category?.name ?? "TCG accessory"} · ${product.inStock ? "In stock" : "Sold out"}`,
          href: gearProductPath(product.handle, activeGame),
        }))
      : [];

  const articleItems: GlobalSearchItem[] = articles
    .filter((article) => {
      const articleGame = gameForArticle(article.game);
      return (
        (!activeGame || articleGame?.slug === activeGame.slug) &&
        matches(
          `${article.title} ${article.summary} ${article.category}`,
          query,
        )
      );
    })
    .slice(0, limit)
    .map((article) => {
      const articleGame = gameForArticle(article.game);
      return {
        id: `article:${article.slug}`,
        kind: "articles",
        title: article.title,
        detail: `${article.category} · ${article.readTime}`,
        href:
          activeGame && articleGame?.slug === activeGame.slug
            ? `${gameToolPath(activeGame, "articles")}/${article.slug}`
            : `/articles/${article.slug}`,
        imageUrl: article.image,
      };
    });

  const gameItems: GlobalSearchItem[] = games
    .filter(
      (game) =>
        !activeGame &&
        matches(
          `${game.name} ${game.shortName} ${game.description} ${game.formats.join(" ")}`,
          query,
        ),
    )
    .slice(0, limit)
    .map((game) => ({
      id: `game:${game.slug}`,
      kind: "games",
      title: game.name,
      detail: game.description,
      href: `/${game.slug}`,
    }));

  const toolGames = activeGame ? [activeGame] : games;
  const toolItems: GlobalSearchItem[] = toolGames
    .flatMap((game) => [
      {
        id: `tool:${game.slug}:deck`,
        kind: "tools" as const,
        title: `${game.name} deck builder`,
        detail: "Import, edit, and review a deck list",
        href: gameToolPath(game, "deck-builder"),
      },
      {
        id: `tool:${game.slug}:recommendations`,
        kind: "tools" as const,
        title: `${game.name} recommendations`,
        detail: "Explore card and deck upgrade tools",
        href: gameToolPath(game, "recommendations"),
      },
    ])
    .filter((item) => matches(`${item.title} ${item.detail}`, query))
    .slice(0, limit);

  return {
    query,
    items: [
      ...cardItems,
      ...curatedCardItems,
      ...gearItems,
      ...articleItems,
      ...gameItems,
      ...toolItems,
    ],
    unavailable,
  };
}

export function filterGlobalSearchResults(
  results: GlobalSearchResults,
  type: GlobalSearchType,
) {
  return type === "all"
    ? results.items
    : results.items.filter((item) => item.kind === type);
}
