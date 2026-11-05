import type { Metadata } from "next";
import CrossGameCardSearchPage from "@/components/cross-game-card-search-page";

export const metadata: Metadata = {
  title: "Card Search",
  description:
    "Search across every card catalog connected to TCGRec, then choose a game for advanced filters.",
};

export default function AdvancedCardsPage({
  searchParams,
}: {
  searchParams?: Record<string, string>;
}) {
  return <CrossGameCardSearchPage searchParams={searchParams} />;
}
