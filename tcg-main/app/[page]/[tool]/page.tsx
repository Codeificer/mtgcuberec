import { notFound } from "next/navigation";
import ArticlesPage from "@/app/articles/page";
import DeckBuilderPage from "@/app/deck-builder/page";
import RecommendationsPage from "@/app/recommendations/page";
import ShopPage from "@/app/shop/page";
import CrossGameCardSearchPage from "@/components/cross-game-card-search-page";
import MtgCardSearchPage from "@/components/mtg-card-search-page";
import { GAME_TOOLS, gameToolPath, type GameTool } from "@/lib/game-routes";
import { getGame } from "@/lib/site-data";

type GameToolSearchParams = {
  q?: string;
  colors?: string;
  types?: string;
  rarities?: string;
  oracleText?: string;
  cmcMin?: string;
  cmcMax?: string;
  page?: string;
  category?: string;
};

function isGameTool(value: string): value is GameTool {
  return GAME_TOOLS.some((tool) => tool === value);
}

export function generateMetadata({
  params,
}: {
  params: { page: string; tool: string };
}) {
  const game = getGame(params.page);
  if (!game || !isGameTool(params.tool)) return { title: "TCGRec" };

  const titles: Record<GameTool, string> = {
    cards: `${game.name} Card Search`,
    "deck-builder": `${game.name} Deck Builder`,
    recommendations: `${game.name} Recommendations`,
    articles: `${game.name} Articles`,
    shop: `${game.name} Shop`,
  };
  return { title: titles[params.tool] };
}

export default function GameToolPage({
  params,
  searchParams,
}: {
  params: { page: string; tool: string };
  searchParams?: GameToolSearchParams;
}) {
  const game = getGame(params.page);
  if (!game || !isGameTool(params.tool)) notFound();

  const basePath = gameToolPath(game, params.tool);

  switch (params.tool) {
    case "cards":
      return game.slug === "magic-the-gathering" ? (
        <MtgCardSearchPage searchParams={searchParams} basePath={basePath} />
      ) : (
        <CrossGameCardSearchPage searchParams={searchParams} game={game} />
      );
    case "deck-builder":
      return <DeckBuilderPage game={game.shortName} />;
    case "recommendations":
      return <RecommendationsPage />;
    case "articles":
      return <ArticlesPage searchParams={searchParams} game={game} />;
    case "shop":
      return <ShopPage searchParams={searchParams} game={game} />;
  }
}
