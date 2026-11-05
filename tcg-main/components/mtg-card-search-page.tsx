/**
 * Magic: The Gathering card search
 *
 * Server Component: fetches real MTG card data from mtg-main's CardCache
 * via lib/card-search-client.ts and renders results using TCGRec's plain-CSS
 * design system. No client JS required for basic search (progressive enhancement).
 *
 * The CardSearchFilters sub-component (below) adds live filter UX via
 * useRouter/useSearchParams for browsers with JS enabled.
 */

import Link from "next/link";
import { Suspense } from "react";
import { searchCards } from "@/lib/card-search-client";
import { cardPath, cardPrintingPath } from "@/lib/game-routes";
import CardSearchFilters from "@/app/cards/filters";
import CardResultsView from "@/components/card-results-view";

// Color symbol → display helpers
const COLOR_NAMES: Record<string, string> = {
  W: "White",
  U: "Blue",
  B: "Black",
  R: "Red",
  G: "Green",
};

const RARITY_COLORS: Record<string, string> = {
  common: "#9ca3af",
  uncommon: "#6ee7b7",
  rare: "#fbbf24",
  mythic: "#f97316",
  special: "#c084fc",
  bonus: "#c084fc",
};

function ColorDot({ color }: { color: string }) {
  const SWATCH: Record<string, string> = {
    W: "#f8f0d8",
    U: "#4b9cd3",
    B: "#2d2d2d",
    R: "#e53935",
    G: "#388e3c",
  };
  return (
    <span
      title={COLOR_NAMES[color] ?? color}
      style={{
        display: "inline-block",
        width: 14,
        height: 14,
        borderRadius: "50%",
        background: SWATCH[color] ?? "#888",
        border: "1px solid rgba(0,0,0,.2)",
        verticalAlign: "middle",
        marginRight: 2,
      }}
    />
  );
}

function RarityBadge({ rarity }: { rarity: string }) {
  return (
    <span
      style={{
        display: "inline-block",
        padding: "2px 7px",
        borderRadius: 999,
        fontSize: ".66rem",
        fontWeight: 800,
        letterSpacing: ".04em",
        textTransform: "capitalize",
        color: "#fff",
        background: RARITY_COLORS[rarity.toLowerCase()] ?? "#6b7280",
      }}
    >
      {rarity}
    </span>
  );
}

type SearchParams = {
  q?: string;
  colors?: string;
  exactColors?: string;
  supertypes?: string;
  types?: string;
  subtypes?: string;
  rarities?: string;
  oracleText?: string;
  keywords?: string;
  formats?: string;
  set?: string;
  collectorNumber?: string;
  finish?: string;
  cmcMin?: string;
  cmcMax?: string;
  powerMin?: string;
  powerMax?: string;
  toughnessMin?: string;
  toughnessMax?: string;
  priceMin?: string;
  priceMax?: string;
  includeTokens?: string;
  includeArtCards?: string;
  includeNumberedCards?: string;
  page?: string;
};

export default async function MtgCardSearchPage({
  searchParams,
  basePath = "/magic-the-gathering/cards",
  advanced = false,
}: {
  searchParams?: SearchParams;
  basePath?: string;
  advanced?: boolean;
}) {
  const q = (searchParams?.q ?? "").trim() || undefined;
  const colors = searchParams?.colors
    ? searchParams.colors.split(",").filter(Boolean)
    : undefined;
  const exactColors = searchParams?.exactColors === "true";
  const supertypes = searchParams?.supertypes
    ? searchParams.supertypes.split(",").filter(Boolean)
    : undefined;
  const types = searchParams?.types
    ? searchParams.types.split(",").filter(Boolean)
    : undefined;
  const subtypes = searchParams?.subtypes
    ? searchParams.subtypes.split(",").filter(Boolean)
    : undefined;
  const rarities = searchParams?.rarities
    ? searchParams.rarities.split(",").filter(Boolean)
    : undefined;
  const oracleText = (searchParams?.oracleText ?? "").trim() || undefined;
  const keywords = searchParams?.keywords
    ? searchParams.keywords
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean)
    : undefined;
  const formats = searchParams?.formats
    ? searchParams.formats
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean)
    : undefined;
  const set = (searchParams?.set ?? "").trim() || undefined;
  const collectorNumber =
    (searchParams?.collectorNumber ?? "").trim().replace(/^#/, "") || undefined;
  const finish = ["nonfoil", "foil", "etched"].includes(
    searchParams?.finish ?? "",
  )
    ? (searchParams?.finish as "nonfoil" | "foil" | "etched")
    : undefined;
  const cmcMin = searchParams?.cmcMin
    ? parseInt(searchParams.cmcMin, 10)
    : undefined;
  const cmcMax = searchParams?.cmcMax
    ? parseInt(searchParams.cmcMax, 10)
    : undefined;
  const numberParam = (value: string | undefined, integer = true) => {
    if (!value) return undefined;
    const parsed = integer
      ? Number.parseInt(value, 10)
      : Number.parseFloat(value);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
  };
  const powerMin = numberParam(searchParams?.powerMin);
  const powerMax = numberParam(searchParams?.powerMax);
  const toughnessMin = numberParam(searchParams?.toughnessMin);
  const toughnessMax = numberParam(searchParams?.toughnessMax);
  const priceMin = numberParam(searchParams?.priceMin, false);
  const priceMax = numberParam(searchParams?.priceMax, false);
  const includeTokens = searchParams?.includeTokens === "true";
  const includeArtCards = searchParams?.includeArtCards === "true";
  const includeNumberedCards = searchParams?.includeNumberedCards === "true";
  const page = Math.max(1, parseInt(searchParams?.page ?? "1", 10));
  const pageSize = 20;

  const result = await searchCards({
    q,
    colors,
    exactColors,
    supertypes,
    types,
    subtypes,
    rarities,
    oracleText,
    keywords,
    formats,
    set,
    collectorNumber,
    finish,
    includePrintings: Boolean(set || collectorNumber || finish),
    cmcMin: !isNaN(cmcMin as number) ? cmcMin : undefined,
    cmcMax: !isNaN(cmcMax as number) ? cmcMax : undefined,
    powerMin,
    powerMax,
    toughnessMin,
    toughnessMax,
    priceMin,
    priceMax,
    includeTokens,
    includeArtCards,
    includeNumberedCards,
    page,
    pageSize,
  });

  const { items, total, totalPages } = result;

  // Build pagination URL helper
  function pageUrl(p: number) {
    const sp = new URLSearchParams();
    if (q) sp.set("q", q);
    if (colors?.length) sp.set("colors", colors.join(","));
    if (exactColors) sp.set("exactColors", "true");
    if (supertypes?.length) sp.set("supertypes", supertypes.join(","));
    if (types?.length) sp.set("types", types.join(","));
    if (subtypes?.length) sp.set("subtypes", subtypes.join(","));
    if (rarities?.length) sp.set("rarities", rarities.join(","));
    if (oracleText) sp.set("oracleText", oracleText);
    if (keywords?.length) sp.set("keywords", keywords.join(","));
    if (formats?.length) sp.set("formats", formats.join(","));
    if (set) sp.set("set", set);
    if (collectorNumber) sp.set("collectorNumber", collectorNumber);
    if (finish) sp.set("finish", finish);
    if (cmcMin !== undefined) sp.set("cmcMin", String(cmcMin));
    if (cmcMax !== undefined) sp.set("cmcMax", String(cmcMax));
    if (powerMin !== undefined) sp.set("powerMin", String(powerMin));
    if (powerMax !== undefined) sp.set("powerMax", String(powerMax));
    if (toughnessMin !== undefined)
      sp.set("toughnessMin", String(toughnessMin));
    if (toughnessMax !== undefined)
      sp.set("toughnessMax", String(toughnessMax));
    if (priceMin !== undefined) sp.set("priceMin", String(priceMin));
    if (priceMax !== undefined) sp.set("priceMax", String(priceMax));
    if (includeTokens) sp.set("includeTokens", "true");
    if (includeArtCards) sp.set("includeArtCards", "true");
    if (includeNumberedCards) sp.set("includeNumberedCards", "true");
    sp.set("page", String(p));
    return `${basePath}?${sp.toString()}`;
  }

  return (
    <>
      {/* Page hero */}
      <section className="page-hero">
        <div className="shell">
          <p className="eyebrow eyebrow--mint">
            {advanced ? "Advanced Magic search" : "Magic card database"}
          </p>
          <h1>
            {advanced
              ? "Combine the details you know."
              : "Find the card your deck needs."}
          </h1>
          <p>
            Search the Magic: The Gathering card database by name, type, color,
            rarity, mana value, rules text, set, collector number, or finish
            availability.
          </p>
        </div>
      </section>

      <section className="content-section content-section--tint">
        <div className="shell">
          {/* Filter form — progressive enhancement (works without JS) */}
          <Suspense>
            <CardSearchFilters
              basePath={basePath}
              defaults={{
                q: q ?? "",
                colors: colors ?? [],
                exactColors,
                supertypes: supertypes ?? [],
                types: types ?? [],
                subtypes: subtypes ?? [],
                rarities: rarities ?? [],
                oracleText: oracleText ?? "",
                keywords: keywords ?? [],
                formats: formats ?? [],
                set: set ?? "",
                collectorNumber: collectorNumber ?? "",
                finish: finish ?? "",
                cmcMin: cmcMin ?? "",
                cmcMax: cmcMax ?? "",
                powerMin: powerMin ?? "",
                powerMax: powerMax ?? "",
                toughnessMin: toughnessMin ?? "",
                toughnessMax: toughnessMax ?? "",
                priceMin: priceMin ?? "",
                priceMax: priceMax ?? "",
                includeTokens,
                includeArtCards,
                includeNumberedCards,
              }}
              initialOpen={advanced}
            />
          </Suspense>

          {/* Results */}
          {items.length > 0 ? (
            <CardResultsView
              summary={
                <p>
                  {total} card{total !== 1 ? "s" : ""} found
                  {totalPages > 1 ? ` — page ${page} of ${totalPages}` : ""}
                </p>
              }
            >
              {items.map((card) => {
                const usd = (card.prices as any)?.usd;
                const hasImage = !!card.imageUrl || !!card.previewImageUrl;
                const magic = { slug: "magic-the-gathering" };
                const detailsHref =
                  set || collectorNumber || finish
                    ? cardPrintingPath(magic, card.name, card.scryfallId)
                    : cardPath(magic, card.name);

                return (
                  <article className="card-result" key={card.scryfallId}>
                    {/* Card thumbnail */}
                    {hasImage ? (
                      <Link className="card-result__image" href={detailsHref}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={card.previewImageUrl ?? card.imageUrl}
                          alt={card.name}
                          width={42}
                          height={58}
                          loading="lazy"
                        />
                      </Link>
                    ) : (
                      <div
                        className="card-result__icon"
                        style={
                          {
                            "--card-accent": "#ef6a4c",
                          } as React.CSSProperties
                        }
                      >
                        ✦
                      </div>
                    )}

                    {/* Card info */}
                    <div className="card-result__details">
                      <h2 style={{ marginBottom: 4 }}>
                        <Link href={detailsHref}>{card.name}</Link>
                      </h2>
                      <p style={{ margin: "0 0 4px" }}>
                        {card.type}
                        {card.manaCost && (
                          <>
                            {" "}
                            &middot;{" "}
                            <span
                              style={{
                                fontFamily: "monospace",
                                fontSize: ".78rem",
                                color: "var(--ink)",
                              }}
                            >
                              {card.manaCost}
                            </span>
                          </>
                        )}
                      </p>
                      {/* Colors + rarity row */}
                      <p
                        style={{
                          margin: "2px 0",
                          display: "flex",
                          alignItems: "center",
                          gap: 6,
                          flexWrap: "wrap",
                        }}
                      >
                        {card.colors.map((c) => (
                          <ColorDot key={c} color={c} />
                        ))}
                        <RarityBadge rarity={card.rarity} />
                        <span
                          style={{ color: "var(--muted)", fontSize: ".72rem" }}
                        >
                          {card.setName ?? card.set.toUpperCase()}
                        </span>
                      </p>
                      {/* Oracle text preview */}
                      {card.oracleText && (
                        <p
                          style={{
                            margin: "4px 0 0",
                            color: "var(--muted)",
                            fontSize: ".75rem",
                            lineHeight: 1.4,
                            display: "-webkit-box",
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: "vertical",
                            overflow: "hidden",
                          }}
                        >
                          {card.oracleText}
                        </p>
                      )}
                    </div>

                    {/* CMC score */}
                    <div className="score">
                      <strong>{card.cmc}</strong>
                      <span>CMC</span>
                    </div>

                    {/* Price */}
                    <div className="price">
                      {usd ? `$${parseFloat(usd).toFixed(2)}` : "—"}
                    </div>
                  </article>
                );
              })}
            </CardResultsView>
          ) : (
            <div className="empty-state card-results-empty">
              <h2>No cards found</h2>
              <p>
                Try a different name, remove some filters, or{" "}
                <a
                  href={basePath}
                  style={{ color: "var(--mint-dark)", fontWeight: 700 }}
                >
                  clear all
                </a>
                .
              </p>
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <nav
              aria-label="Pagination"
              style={{
                display: "flex",
                gap: 8,
                justifyContent: "center",
                marginTop: 32,
              }}
            >
              {page > 1 && (
                <a
                  href={pageUrl(page - 1)}
                  className="button button--outline button--small"
                >
                  ← Previous
                </a>
              )}
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  padding: "10px 16px",
                  color: "var(--muted)",
                  fontSize: ".88rem",
                }}
              >
                {page} / {totalPages}
              </span>
              {page < totalPages && (
                <a
                  href={pageUrl(page + 1)}
                  className="button button--outline button--small"
                >
                  Next →
                </a>
              )}
            </nav>
          )}
        </div>
      </section>
    </>
  );
}
