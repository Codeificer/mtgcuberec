import type { Metadata } from "next";
import CrossGameCardSearchPage from "@/components/cross-game-card-search-page";

export const metadata: Metadata = {
  title: "Card Search",
  description: "Search card catalogs across every game connected to TCGRec.",
};

export default function CardsPage({
  searchParams,
}: {
  searchParams?: { q?: string };
}) {
  return <CrossGameCardSearchPage searchParams={searchParams} />;
}
