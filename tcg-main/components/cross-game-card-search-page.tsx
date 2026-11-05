import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import { gameToolPath } from "@/lib/game-routes";
import { games, type Game } from "@/lib/site-data";
import CardResultsView from "@/components/card-results-view";
import { WatchCardButton } from "@/components/marketplace-account-actions";
import { searchMultiGameCatalog } from "@/lib/multi-game-catalog";
import { listPublicOffers } from "@/lib/marketplace-public";

type CrossGameSearchParams = { q?: string };

export default async function CrossGameCardSearchPage({
  searchParams,
  game,
}: {
  searchParams?: CrossGameSearchParams;
  game?: Game;
}) {
  const query = (searchParams?.q ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 100);
  const basePath = game ? gameToolPath(game, "cards") : "/cards";
  const canSearch = query.length >= 2;
  const [result, internalOffers] = canSearch
    ? await Promise.all([
        searchMultiGameCatalog({ q: query, game, pageSize: 36 }),
        listPublicOffers({
          q: query,
          game: game?.slug,
          itemType: "CARD",
          limit: 100,
        }),
      ])
    : [
        {
          items: [],
          total: 0,
          page: 1,
          hasMore: false,
          configured: Boolean(process.env.TCGAPI_KEY),
          provider: "TCG API" as const,
        },
        { offers: [], count: 0 },
      ];
  const total = result.total;
  const offersByPrinting = new Map<
    string,
    { count: number; lowestDeliveredMinor: number; currency: string }
  >();
  for (const offer of internalOffers.offers) {
    const printingId = offer.catalog.providerPrintingId;
    const deliveredMinor = offer.unitPriceMinor + offer.shippingFromMinor;
    const current = offersByPrinting.get(printingId);
    offersByPrinting.set(printingId, {
      count: (current?.count ?? 0) + 1,
      lowestDeliveredMinor: Math.min(
        current?.lowestDeliveredMinor ?? Number.POSITIVE_INFINITY,
        deliveredMinor,
      ),
      currency: offer.currency,
    });
  }

  return (
    <>
      <section className="page-hero card-directory-hero">
        <div className="shell">
          <p className="eyebrow eyebrow--mint">
            {game ? `${game.name} cards` : "All-game card search"}
          </p>
          <h1>
            {game
              ? `Search ${game.shortName} cards.`
              : "Search every connected card catalog."}
          </h1>
          <p>
            {game
              ? `Results stay inside ${game.name}; switch games below whenever you need another catalog.`
              : "Start broad across TCGRec, or choose a game for its dedicated card filters and catalog tools."}
          </p>
          <form className="search-page-form" action={basePath} role="search">
            <Search aria-hidden="true" />
            <label className="sr-only" htmlFor="card-directory-query">
              {game
                ? `Search ${game.name} cards`
                : "Search cards across all games"}
            </label>
            <input
              id="card-directory-query"
              name="q"
              defaultValue={query}
              minLength={2}
              maxLength={100}
              placeholder={
                game
                  ? `Search ${game.shortName} cards…`
                  : "Search a card name, type, role, or game…"
              }
              required
            />
            <button className="button">Search cards</button>
          </form>
        </div>
      </section>

      <section className="content-section content-section--tint">
        <div className="shell card-directory">
          <nav className="card-game-picker" aria-label="Choose a card game">
            <Link
              href={query ? `/cards?q=${encodeURIComponent(query)}` : "/cards"}
              aria-current={!game ? "page" : undefined}
            >
              <span aria-hidden="true">⌘</span>
              <strong>All games</strong>
              <small>Search every connected catalog</small>
            </Link>
            {games.map((item) => (
              <Link
                href={`${gameToolPath(item, "cards")}${query ? `?q=${encodeURIComponent(query)}` : ""}`}
                aria-current={game?.slug === item.slug ? "page" : undefined}
                key={item.slug}
              >
                <span aria-hidden="true" style={{ color: item.accent }}>
                  {item.symbol}
                </span>
                <strong>{item.shortName}</strong>
                <small>{item.formats.slice(0, 2).join(" · ")}</small>
              </Link>
            ))}
          </nav>

          {!canSearch ? (
            <div className="empty-state card-directory__prompt">
              <Search aria-hidden="true" />
              <h2>
                {game ? `Search ${game.shortName}` : "One search, every game"}
              </h2>
              <p>
                Enter at least two characters, or choose a game to open its
                dedicated catalog.
              </p>
              {!game && (
                <Link
                  className="button button--small"
                  href={gameToolPath(games[0]!, "cards")}
                >
                  Open advanced Magic search <ArrowRight size={15} />
                </Link>
              )}
            </div>
          ) : !result.configured ? (
            <div className="empty-state">
              <Search aria-hidden="true" />
              <h2>Live multi-game catalog needs a provider key</h2>
              <p>
                Set the server-only TCGAPI_KEY value to search current card and
                printing metadata across every supported game. Prices come only
                from active TCGRec seller inventory; external catalog prices are
                not used.
              </p>
            </div>
          ) : total ? (
            <CardResultsView
              summary={
                <div className="search-page-summary">
                  <p>
                    <strong>{total}</strong> card{total === 1 ? "" : "s"} for “
                    {query}”
                  </p>
                  <small>
                    Card identity from {result.provider}; prices only from
                    TCGRec sellers
                  </small>
                </div>
              }
            >
              {result.items.map((card) => {
                const offer = offersByPrinting.get(card.id);
                return (
                  <article
                    className="card-result card-result--directory live-catalog-result"
                    key={`${card.gameSlug}:${card.id}`}
                  >
                    {card.imageUrl ? (
                      <span className="card-result__image">
                        <img
                          src={card.imageUrl}
                          alt=""
                          width={42}
                          height={58}
                          loading="lazy"
                        />
                      </span>
                    ) : (
                      <span className="card-result__icon">✦</span>
                    )}
                    <span className="card-result__details">
                      <small>{card.gameName}</small>
                      <strong>{card.name}</strong>
                      <p>
                        {card.setName}
                        {card.number ? ` · #${card.number}` : ""} ·{" "}
                        {card.printing}
                      </p>
                      <em>
                        {offer
                          ? `${new Intl.NumberFormat(undefined, {
                              style: "currency",
                              currency: offer.currency,
                            }).format(
                              offer.lowestDeliveredMinor / 100,
                            )} lowest delivered from ${offer.count} TCGRec ${offer.count === 1 ? "seller" : "sellers"}`
                          : "No active TCGRec seller offers"}
                      </em>
                    </span>
                    <WatchCardButton
                      item={{
                        gameSlug: game?.slug ?? card.gameSlug,
                        catalogId: card.id,
                        cardName: card.name,
                        setName: card.setName,
                        collectorNumber: card.number,
                        imageUrl: card.imageUrl,
                        exactPrinting: true,
                      }}
                    />
                  </article>
                );
              })}
            </CardResultsView>
          ) : (
            <div className="empty-state">
              <Search aria-hidden="true" />
              <h2>No cards found for “{query}”</h2>
              <p>Try a shorter card name, a card type, or search all games.</p>
              {game && (
                <Link
                  className="button button--small"
                  href={`/cards?q=${encodeURIComponent(query)}`}
                >
                  Search all games
                </Link>
              )}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
