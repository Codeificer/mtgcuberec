import Link from "next/link";
import { Search, SlidersHorizontal } from "lucide-react";
import CardScanPanel from "@/components/card-scan-panel";
import { InventoryAddForm } from "@/components/seller-workspace";
import { searchCards } from "@/lib/card-search-client";

export type SellerInventorySearchParams = {
  q?: string;
  set?: string;
  collectorNumber?: string;
  finish?: string;
  colors?: string;
  types?: string;
  rarities?: string;
  oracleText?: string;
  cmcMin?: string;
  cmcMax?: string;
  catalogPage?: string;
  scanSession?: string;
  scanCard?: string;
};

function text(value: string | undefined, limit = 100) {
  return value?.trim().slice(0, limit) ?? "";
}

function optionalNumber(value: string) {
  if (!value) return undefined;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : undefined;
}

function finishValue(value: string): "nonfoil" | "foil" | "etched" | undefined {
  return value === "nonfoil" || value === "foil" || value === "etched" ? value : undefined;
}

export default async function SellerInventorySearch({
  searchParams = {},
  basePath,
}: {
  searchParams?: SellerInventorySearchParams;
  basePath: "/sell/inventory" | "/sell/inventory/add";
}) {
  const filters = {
    q: text(searchParams.q),
    set: text(searchParams.set, 80),
    collectorNumber: text(searchParams.collectorNumber, 40).replace(/^#/, ""),
    finish: text(searchParams.finish, 12),
    colors: text(searchParams.colors, 5).toUpperCase(),
    types: text(searchParams.types, 80),
    rarities: text(searchParams.rarities, 20).toLowerCase(),
    oracleText: text(searchParams.oracleText, 160),
    cmcMin: text(searchParams.cmcMin, 8),
    cmcMax: text(searchParams.cmcMax, 8),
  };
  const hasSearch = Object.values(filters).some(Boolean);
  const page = Math.max(1, Number.parseInt(searchParams.catalogPage ?? "1", 10) || 1);
  const pageSize = 24;
  const confirmedScanSession = /^[0-9a-f-]{36}$/i.test(searchParams.scanSession ?? "") ? searchParams.scanSession : undefined;
  const confirmedScanCard = /^[0-9a-f-]{36}$/i.test(searchParams.scanCard ?? "") ? searchParams.scanCard : undefined;
  const result = hasSearch
    ? await searchCards({
        q: filters.q || undefined,
        set: filters.set || undefined,
        collectorNumber: filters.collectorNumber || undefined,
        finish: finishValue(filters.finish),
        colors: filters.colors ? [filters.colors] : undefined,
        types: filters.types ? filters.types.split(",").map((value) => value.trim()).filter(Boolean) : undefined,
        rarities: filters.rarities ? [filters.rarities] : undefined,
        oracleText: filters.oracleText || undefined,
        cmcMin: optionalNumber(filters.cmcMin),
        cmcMax: optionalNumber(filters.cmcMax),
        includePrintings: true,
        page,
        pageSize,
      })
    : { items: [], total: 0, totalPages: 0, page: 1, pageSize };

  function pageUrl(nextPage: number) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) if (value) query.set(key, value);
    if (confirmedScanSession) query.set("scanSession", confirmedScanSession);
    if (confirmedScanCard) query.set("scanCard", confirmedScanCard);
    query.set("catalogPage", String(nextPage));
    return `${basePath}?${query.toString()}#catalog-results`;
  }

  return (
    <section className="seller-catalog-search" aria-labelledby="seller-catalog-heading">
      <header>
        <div>
          <p className="eyebrow">Exact-printing finder</p>
          <h2 id="seller-catalog-heading">Search the card catalog</h2>
          <p>Search a broad name such as Sol Ring to see every matching printing, or combine facets to identify one exact version.</p>
        </div>
        <SlidersHorizontal />
      </header>

      <form className="seller-catalog-filters" action={basePath} method="get">
        <label className="seller-catalog-filters__name">Card name
          <input name="q" defaultValue={filters.q} placeholder="Sol Ring" />
        </label>
        <CardScanPanel basePath={basePath} initialHints={{ q: filters.q, set: filters.set, collectorNumber: filters.collectorNumber }} resumeSessionId={!confirmedScanCard ? confirmedScanSession : undefined} />
        <label>Set code or name
          <input name="set" defaultValue={filters.set} placeholder="CMM or Commander Masters" />
        </label>
        <label>Collector number
          <input name="collectorNumber" defaultValue={filters.collectorNumber} placeholder="396" />
        </label>
        <label>Finish availability
          <select name="finish" defaultValue={filters.finish}>
            <option value="">Any finish</option>
            <option value="nonfoil">Nonfoil</option>
            <option value="foil">Foil</option>
            <option value="etched">Etched</option>
          </select>
        </label>
        <label>Color
          <select name="colors" defaultValue={filters.colors}>
            <option value="">Any color</option>
            <option value="W">White</option>
            <option value="U">Blue</option>
            <option value="B">Black</option>
            <option value="R">Red</option>
            <option value="G">Green</option>
          </select>
        </label>
        <label>Card type
          <input name="types" defaultValue={filters.types} placeholder="Artifact" />
        </label>
        <label>Rarity
          <select name="rarities" defaultValue={filters.rarities}>
            <option value="">Any rarity</option>
            <option value="common">Common</option>
            <option value="uncommon">Uncommon</option>
            <option value="rare">Rare</option>
            <option value="mythic">Mythic</option>
            <option value="special">Special</option>
            <option value="bonus">Bonus</option>
          </select>
        </label>
        <label>Rules text contains
          <input name="oracleText" defaultValue={filters.oracleText} placeholder="add two colorless mana" />
        </label>
        <fieldset>
          <legend>Mana value</legend>
          <input name="cmcMin" type="number" min="0" step="0.5" defaultValue={filters.cmcMin} placeholder="Min" aria-label="Minimum mana value" />
          <span>to</span>
          <input name="cmcMax" type="number" min="0" step="0.5" defaultValue={filters.cmcMax} placeholder="Max" aria-label="Maximum mana value" />
        </fieldset>
        <div className="seller-catalog-filters__actions">
          <button className="button button--small" type="submit"><Search size={16} /> Search printings</button>
          {hasSearch && <Link className="button button--outline button--small" href={basePath}>Clear</Link>}
        </div>
      </form>

      <div id="catalog-results" className="seller-catalog-results" aria-live="polite">
        {hasSearch && <div className="seller-catalog-results__heading"><p><strong>{result.total}</strong> exact printing{result.total === 1 ? "" : "s"} found{result.totalPages > 1 ? ` · page ${result.page} of ${result.totalPages}` : ""}</p><small>Each result is a distinct catalog printing. Choose the physical version you own.</small></div>}
        {result.items.map((card) => <InventoryAddForm card={card} scanSessionId={confirmedScanCard ? (card.scryfallId === confirmedScanCard ? confirmedScanSession : undefined) : confirmedScanSession} scanConfirmed={card.scryfallId === confirmedScanCard} key={card.scryfallId} />)}
        {hasSearch && result.items.length === 0 && <div className="empty-state"><Search /><h2>No printings matched every facet</h2><p>Remove one or more filters, or confirm the set code and collector number.</p></div>}
        {!hasSearch && <div className="seller-catalog-prompt"><Search /><div><strong>Start with a card name or any catalog facet.</strong><p>A name search returns all versions rather than collapsing them into one card.</p></div></div>}
      </div>

      {result.totalPages > 1 && <nav className="seller-catalog-pagination" aria-label="Catalog results pages">
        {result.page > 1 ? <Link href={pageUrl(result.page - 1)}>Previous</Link> : <span />}
        <span>Page {result.page} of {result.totalPages}</span>
        {result.page < result.totalPages ? <Link href={pageUrl(result.page + 1)}>Next</Link> : <span />}
      </nav>}
    </section>
  );
}
