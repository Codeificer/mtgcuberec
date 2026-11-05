import Link from "next/link";
import { BookOpen, Gamepad2, PackageSearch, Search, Sparkles } from "lucide-react";
import { filterGlobalSearchResults, normalizeGlobalSearchQuery, normalizeGlobalSearchType, searchAcrossTcgRec, type GlobalSearchItem, type GlobalSearchType } from "@/lib/global-search";
import type { Game } from "@/lib/site-data";

const tabs: Array<{ type: GlobalSearchType; label: string }> = [
  { type: "all", label: "All" }, { type: "cards", label: "Cards" }, { type: "gear", label: "Gear" },
  { type: "articles", label: "Articles" }, { type: "games", label: "Games" }, { type: "tools", label: "Deck tools" },
];
const kindLabels: Record<GlobalSearchItem["kind"], string> = { cards: "Card", gear: "Gear", articles: "Article", games: "Game", tools: "Deck tool" };

function icon(item: GlobalSearchItem) {
  if (item.kind === "articles") return BookOpen;
  if (item.kind === "games") return Gamepad2;
  if (item.kind === "gear") return PackageSearch;
  if (item.kind === "tools") return Sparkles;
  return Search;
}

export async function GlobalSearchPage({ searchParams, game }: { searchParams?: { q?: string; type?: string }; game?: Game }) {
  const query = normalizeGlobalSearchQuery(searchParams?.q);
  const type = normalizeGlobalSearchType(searchParams?.type);
  const basePath = game ? `/${game.slug}/search` : "/search";
  const results = await searchAcrossTcgRec(query, { game, limitPerType: type === "all" ? 8 : 20 });
  const visible = filterGlobalSearchResults(results, type);
  const counts = new Map<GlobalSearchType, number>(tabs.map((tab) => [tab.type, tab.type === "all" ? results.items.length : results.items.filter((item) => item.kind === tab.type).length]));

  return <>
    <section className="page-hero search-page-hero"><div className="shell"><p className="eyebrow eyebrow--mint">{game ? `${game.name} search` : "Search TCGRec"}</p><h1>Find the next useful thing.</h1><p>Search verified catalog cards, live store gear, strategy articles, supported games, and deck-building tools from one place.</p><form className="search-page-form" action={basePath}><Search aria-hidden="true" /><label className="sr-only" htmlFor="global-search-page">Search TCGRec</label><input id="global-search-page" name="q" defaultValue={query} minLength={2} maxLength={100} placeholder="Try a card, set, accessory, article, or game…" required /><button className="button">Search</button></form></div></section>
    <section className="content-section content-section--tint"><div className="shell global-search-page">
      {query.length >= 2 && <nav className="search-tabs" aria-label="Search result types">{tabs.map((tab) => { const params = new URLSearchParams({ q: query }); if (tab.type !== "all") params.set("type", tab.type); return <Link href={`${basePath}?${params}`} aria-current={type === tab.type ? "page" : undefined} key={tab.type}>{tab.label}<span>{counts.get(tab.type) ?? 0}</span></Link>; })}</nav>}
  {query.length < 2 ? <div className="empty-state"><Search /><h2>Search across TCGRec</h2><p>Enter at least two characters to begin.</p></div> : visible.length ? <><div className="search-page-summary"><p><strong>{visible.length}</strong> {type === "all" ? "results" : tabs.find((tab) => tab.type === type)?.label.toLocaleLowerCase()} for “{query}”</p>{results.unavailable.length > 0 && <p className="form-note">Some {results.unavailable.join(" and ")} results are temporarily unavailable.</p>}</div><div className="global-search-results">{visible.map((item) => { const Icon = icon(item); return <Link href={item.href} key={item.id}><span className="global-search-results__art">{item.imageUrl ? <img src={item.imageUrl} alt="" /> : <Icon aria-hidden="true" />}</span><span><small>{kindLabels[item.kind]}</small><strong>{item.title}</strong><p>{item.detail}</p></span><span aria-hidden="true">→</span></Link>; })}</div></> : <div className="empty-state"><Search /><h2>No results for “{query}”</h2><p>Check the spelling, use a shorter phrase, or browse the card catalog directly.</p><Link className="button button--small" href={game ? `/${game.slug}/cards` : "/cards"}>Browse cards</Link></div>}
    </div></section>
  </>;
}
