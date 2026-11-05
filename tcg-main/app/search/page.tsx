import type { Metadata } from "next";
import { GlobalSearchPage } from "@/components/global-search-page";

export const metadata: Metadata = { title: "Search TCGRec", robots: { index: false, follow: true } };
export const dynamic = "force-dynamic";

export default function SearchPage({ searchParams }: { searchParams?: { q?: string; type?: string } }) {
  return <GlobalSearchPage searchParams={searchParams} />;
}
