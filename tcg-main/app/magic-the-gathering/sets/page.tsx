import type { Metadata } from "next";
import { SetDirectoryPage } from "@/components/catalog-set-pages";
import { getGame } from "@/lib/site-data";

export const metadata: Metadata = { title: "Magic Sets A–Z", description: "Browse Magic: The Gathering sets and exact card printings from the TCGRec catalog." };
export const dynamic = "force-dynamic";

export default function MagicSetsPage({ searchParams }: { searchParams?: { q?: string; sort?: string; page?: string } }) {
  return <SetDirectoryPage game={getGame("magic-the-gathering")!} searchParams={searchParams} />;
}
