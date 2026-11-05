import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GlobalSearchPage } from "@/components/global-search-page";
import { getGame } from "@/lib/site-data";

export const metadata: Metadata = { title: "Search TCGRec", robots: { index: false, follow: true } };
export const dynamic = "force-dynamic";

export default function GameSearchPage({ params, searchParams }: { params: { page: string }; searchParams?: { q?: string; type?: string } }) {
  const game = getGame(params.page);
  if (!game) notFound();
  return <GlobalSearchPage searchParams={searchParams} game={game} />;
}
