import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SetLandingPage } from "@/components/catalog-set-pages";
import { searchSets } from "@/lib/card-search-client";
import { getGame } from "@/lib/site-data";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { code: string } }): Promise<Metadata> {
  const result = await searchSets({ q: params.code, pageSize: 12 });
  const set = result.items.find((item) => item.code.toLowerCase() === params.code.toLowerCase());
  return set ? { title: `${set.name} Cards`, description: `Browse exact ${set.name} printings and internal TCGRec seller offers.` } : { title: "Magic set" };
}

export default async function MagicSetPage({ params, searchParams }: { params: { code: string }; searchParams?: { page?: string } }) {
  const game = getGame("magic-the-gathering")!;
  const page = await SetLandingPage({ game, code: params.code, searchParams });
  if (!page) notFound();
  return page;
}
