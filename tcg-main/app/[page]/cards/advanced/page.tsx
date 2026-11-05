import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CrossGameCardSearchPage from "@/components/cross-game-card-search-page";
import MtgCardSearchPage from "@/components/mtg-card-search-page";
import { getGame } from "@/lib/site-data";

export const metadata: Metadata = {
  title: "Advanced Card Search",
  description:
    "Combine structured catalog filters and share the resulting search URL.",
};

export default function GameAdvancedCardsPage({
  params,
  searchParams,
}: {
  params: { page: string };
  searchParams?: Record<string, string>;
}) {
  const game = getGame(params.page);
  if (!game) notFound();
  return game.slug === "magic-the-gathering" ? (
    <MtgCardSearchPage
      searchParams={searchParams}
      basePath={`/${game.slug}/cards/advanced`}
      advanced
    />
  ) : (
    <CrossGameCardSearchPage searchParams={searchParams} game={game} />
  );
}
