import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Layers3,
  ListPlus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Store,
  Tag,
} from "lucide-react";
import { FeaturedGear } from "@/components/gear-catalog";
import { BestOfferAction } from "@/components/marketplace-offers";
import { SellerOfferCard } from "@/components/seller-storefront";
import type { PublicOfferDto } from "@repo/marketplace-contracts";
import { AddToShoppingListButton } from "@/components/add-to-shopping-list-button";
import { searchCards, type TcgCard } from "@/lib/card-search-client";
import {
  cardPath,
  gameToolPath,
  shopMassEntryPath,
  shoppingListPath,
} from "@/lib/game-routes";
import { shoppingItemFromCard } from "@/lib/shopping-list-item";
import { getGame, type Game } from "@/lib/site-data";
import { listPublicOffers } from "@/lib/marketplace-public";

export const metadata: Metadata = {
  title: "Shop Magic Cards and Accessories",
  description:
    "Find Magic: The Gathering printings, hobby accessories, and verified TCGRec seller listings.",
};

export const dynamic = "force-dynamic";

type ShopSearchParams = {
  q?: string;
  page?: string;
  category?: string;
};

function shopPageHref(basePath: string, query: string, page: number) {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (page > 1) params.set("page", String(page));
  const suffix = params.toString();
  return suffix ? `${basePath}?${suffix}` : basePath;
}

function formatPrice(value?: string | null, currency = "$") {
  if (!value) return "Not listed";
  const amount = Number.parseFloat(value);
  return Number.isFinite(amount)
    ? `${currency}${amount.toFixed(2)}`
    : "Not listed";
}

function ShopCard({
  card,
  game,
  bestOffer,
}: {
  card: TcgCard;
  game: Game;
  bestOffer?: PublicOfferDto;
}) {
  const detailsHref = cardPath(game, card.name);
  const image = card.previewImageUrl ?? card.imageUrl;

  return (
    <article className="shop-card">
      <Link
        className="shop-card__image"
        href={detailsHref}
        aria-label={`View ${card.name} card details`}
      >
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt={`${card.name} Magic card`} loading="lazy" />
        ) : (
          <span aria-hidden="true">✦</span>
        )}
      </Link>

      <div className="shop-card__content">
        <div className="shop-card__heading">
          <div>
            <p className="shop-card__set">
              {card.setName ?? card.set.toUpperCase()} · {card.rarity}
            </p>
            <h2>
              <Link href={detailsHref}>{card.name}</Link>
            </h2>
            <p>{card.type}</p>
          </div>
          <div className="shop-card__price">
            <span>Reference</span>
            <strong>{formatPrice(card.prices?.usd)}</strong>
          </div>
        </div>

        <dl className="shop-card__prices">
          <div>
            <dt>Regular</dt>
            <dd>{formatPrice(card.prices?.usd)}</dd>
          </div>
          <div>
            <dt>Foil</dt>
            <dd>{formatPrice(card.prices?.usd_foil)}</dd>
          </div>
          <div>
            <dt>EUR</dt>
            <dd>{formatPrice(card.prices?.eur, "€")}</dd>
          </div>
        </dl>

        <div className="shop-card__actions">
          <div className="shop-card__primary-actions">
            <AddToShoppingListButton item={shoppingItemFromCard(card, game)} />
            <Link className="shop-card__details" href={detailsHref}>
              Card details <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
          <BestOfferAction offer={bestOffer} />
        </div>
      </div>
    </article>
  );
}

function OtherGameShop({ game }: { game: Game }) {
  return (
    <section className="content-section content-section--tint">
      <div className="shell shop-empty">
        <span className="shop-empty__icon">
          <ShoppingBag aria-hidden="true" />
        </span>
        <p className="eyebrow">Card catalog in progress</p>
        <h2>{game.name} single-card shopping is not connected yet.</h2>
        <p>
          We are keeping unverified card prices and inventory out of the
          results. You can still explore cards, prepare a deck list, and shop
          sleeves, deck boxes, and playmats below while the card catalog is
          being built.
        </p>
        <div className="shop-empty__actions">
          <Link className="button" href={gameToolPath(game, "cards")}>
            Browse cards
          </Link>
          <Link
            className="button button--outline"
            href={gameToolPath(game, "deck-builder")}
          >
            Build a deck
          </Link>
          <Link
            className="button button--outline"
            href={shoppingListPath(game)}
          >
            View shopping list
          </Link>
        </div>
      </div>
    </section>
  );
}

async function SellerAccessoryOffers({ query }: { query: string }) {
  const result = await listPublicOffers({
    q: query || undefined,
    itemType: "ACCESSORY",
    sort: "landed",
    limit: 12,
  });
  if (!result.offers.length) return null;
  return (
    <section className="content-section content-section--tint">
      <div className="shell">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Seller accessories</p>
            <h2>
              {query
                ? `Hobby items matching “${query}”`
                : "Accessories from TCGRec sellers"}
            </h2>
            <p>
              {result.count} live seller offer{result.count === 1 ? "" : "s"}{" "}
              with item-specific condition and fulfillment.
            </p>
          </div>
          <Link href="/shop/sellers">Browse seller shops</Link>
        </div>
        <div className="seller-product-grid">
          {result.offers.map((offer) => (
            <SellerOfferCard offer={offer} key={offer.id} />
          ))}
        </div>
      </div>
    </section>
  );
}

export default async function ShopPage({
  searchParams,
  game,
}: {
  searchParams?: ShopSearchParams;
  game?: Game;
}) {
  const activeGame = game ?? getGame("magic-the-gathering")!;
  const isMtg = activeGame.slug === "magic-the-gathering";
  const query = (searchParams?.q ?? "").trim();
  const category = (searchParams?.category ?? "").trim();
  const requestedPage = Number.parseInt(searchParams?.page ?? "1", 10);
  const currentPage = Number.isFinite(requestedPage)
    ? Math.max(1, requestedPage)
    : 1;

  if (!isMtg) {
    return (
      <>
        <section className="page-hero shop-hero">
          <div className="shell">
            <p className="eyebrow eyebrow--mint">{activeGame.name} shop</p>
            <h1>Buy with the card list in front of you.</h1>
            <p>
              Find the exact card first, then compare the printing and seller
              that fit.
            </p>
          </div>
        </section>
        <OtherGameShop game={activeGame} />
        <SellerAccessoryOffers query={query} />
        <FeaturedGear game={activeGame} />
      </>
    );
  }

  const showCards = category !== "accessories";
  const result = showCards
    ? await searchCards({
        q: query || undefined,
        page: currentPage,
        pageSize: 12,
      })
    : { items: [], total: 0, page: 1, pageSize: 12, totalPages: 0 };
  const normalizedQuery = query.toLocaleLowerCase();
  const cards = query
    ? result.items
        .filter((card) =>
          card.name.toLocaleLowerCase().includes(normalizedQuery),
        )
        .sort((a, b) => {
          const aExact = a.name.toLocaleLowerCase() === normalizedQuery ? 1 : 0;
          const bExact = b.name.toLocaleLowerCase() === normalizedQuery ? 1 : 0;
          return bExact - aExact;
        })
    : result.items;
  const matchCount = query ? cards.length : result.total;
  const pricedCards = cards.filter((card) => card.prices?.usd).length;
  const lowestPrice = cards.reduce<number | null>((lowest, card) => {
    const price = Number.parseFloat(card.prices?.usd ?? "");
    if (!Number.isFinite(price)) return lowest;
    return lowest === null || price < lowest ? price : lowest;
  }, null);
  const offerResults = await Promise.all(
    cards.map((card) =>
      listPublicOffers({
        game: activeGame.slug,
        printingId: card.scryfallId,
        sort: "landed",
        limit: 1,
      }),
    ),
  );
  const bestOfferByPrinting = new Map(
    cards.map((card, index) => [
      card.scryfallId,
      offerResults[index]?.offers[0],
    ]),
  );

  return (
    <>
      <section className="page-hero shop-hero">
        <div className="shell shop-hero__grid">
          <div>
            <p className="eyebrow eyebrow--mint">Magic: The Gathering shop</p>
            <h1>Cards, sellers, and table gear in one shop.</h1>
            <p>
              Search exact Magic printings, live TCGRec seller offers, and
              platform-owned accessories without leaving the TCGRec storefront.
            </p>

            <form
              className="shop-search"
              action={gameToolPath(activeGame, "shop")}
              role="search"
            >
              <Search size={20} aria-hidden="true" />
              <label className="sr-only" htmlFor="shop-card-search">
                {category === "accessories"
                  ? "Search accessories to buy"
                  : "Search Magic cards and accessories to buy"}
              </label>
              {category && (
                <input type="hidden" name="category" value={category} />
              )}
              <input
                id="shop-card-search"
                name="q"
                defaultValue={query}
                placeholder={
                  category === "accessories"
                    ? "Search playmats, sleeves, dice…"
                    : "Search a card or hobby accessory…"
                }
              />
              <button type="submit">
                {category === "accessories" ? "Search accessories" : "Search"}
              </button>
            </form>

            <div className="shop-hero__trust" aria-label="Shop features">
              <span>
                <ShieldCheck size={16} aria-hidden="true" /> Card-linked results
              </span>
              <span>
                <Layers3 size={16} aria-hidden="true" /> Printing-aware
              </span>
              <span>
                <Tag size={16} aria-hidden="true" /> Reference prices
              </span>
              <Link href={shoppingListPath(activeGame)}>
                <ListPlus size={16} aria-hidden="true" /> View shopping list
              </Link>
              <Link href={shopMassEntryPath(activeGame)}>
                <ShoppingBag size={16} aria-hidden="true" /> Mass entry
              </Link>
            </div>
          </div>

          <aside
            className="shop-hero__summary"
            aria-label="Current search summary"
          >
            <p className="eyebrow">Current view</p>
            <strong>
              {query
                ? `“${query}”`
                : category === "accessories"
                  ? "All accessories"
                  : "All Magic cards"}
            </strong>
            {category === "accessories" ? (
              <p>
                Browse platform products and live seller listings across the
                seven supported hobby categories.
              </p>
            ) : (
              <dl>
                <div>
                  <dt>Matches</dt>
                  <dd>{matchCount.toLocaleString()}</dd>
                </div>
                <div>
                  <dt>Shown</dt>
                  <dd>{cards.length}</dd>
                </div>
                <div>
                  <dt>With USD price</dt>
                  <dd>{pricedCards}</dd>
                </div>
                <div>
                  <dt>From</dt>
                  <dd>
                    {lowestPrice === null ? "—" : `$${lowestPrice.toFixed(2)}`}
                  </dd>
                </div>
              </dl>
            )}
          </aside>
        </div>
      </section>

      <section className="shop-category-strip">
        <div className="shell">
          <nav className="gear-filters" aria-label="Shop categories">
            <Link
              href={gameToolPath(activeGame, "shop")}
              aria-current={!category ? "page" : undefined}
            >
              All
            </Link>
            <Link
              href={`${gameToolPath(activeGame, "shop")}?category=cards`}
              aria-current={category === "cards" ? "page" : undefined}
            >
              Cards
            </Link>
            <Link
              href={`${gameToolPath(activeGame, "shop")}?category=accessories`}
              aria-current={category === "accessories" ? "page" : undefined}
            >
              Accessories
            </Link>
            <Link href="/shop/sellers">Sellers</Link>
          </nav>
        </div>
      </section>

      {showCards && (
        <section className="content-section content-section--tint shop-results-section">
          <div className="shell shop-layout">
            <div>
              <div className="section-heading shop-results-heading">
                <div>
                  <p className="eyebrow">
                    {query ? "Search results" : "Browse the catalog"}
                  </p>
                  <h2>
                    {query
                      ? `Cards matching “${query}”`
                      : "Magic cards and printings"}
                  </h2>
                </div>
                {!query && result.total > cards.length && (
                  <Link
                    href={`${gameToolPath(activeGame, "cards")}${query ? `?q=${encodeURIComponent(query)}` : ""}`}
                  >
                    View all {result.total.toLocaleString()} cards
                    <ArrowRight aria-hidden="true" />
                  </Link>
                )}
              </div>

              {showCards && (
                <div className="shop-card-list" aria-live="polite">
                  {cards.length ? (
                    cards.map((card) => (
                      <ShopCard
                        key={card.scryfallId}
                        card={card}
                        game={activeGame}
                        bestOffer={bestOfferByPrinting.get(card.scryfallId)}
                      />
                    ))
                  ) : (
                    <div className="empty-state shop-results-empty">
                      <Search aria-hidden="true" />
                      <h2>
                        {query
                          ? "No matching cards"
                          : "The card catalog is unavailable"}
                      </h2>
                      <p>
                        {query
                          ? "Check the spelling or try a shorter card name."
                          : "MTGCubeRec did not return card data. Try again when the local card service is running."}
                      </p>
                      <Link
                        className="button button--small"
                        href={`${gameToolPath(activeGame, "shop")}?q=Sol%20Ring`}
                      >
                        Search for Sol Ring
                      </Link>
                    </div>
                  )}
                </div>
              )}

              {result.totalPages > 1 && (
                <nav className="shop-pagination" aria-label="Shop result pages">
                  {currentPage > 1 ? (
                    <Link
                      className="button button--outline button--small"
                      href={shopPageHref(
                        gameToolPath(activeGame, "shop"),
                        query,
                        currentPage - 1,
                      )}
                    >
                      Previous
                    </Link>
                  ) : (
                    <span />
                  )}
                  <span>
                    Page {Math.min(currentPage, result.totalPages)} of{" "}
                    {result.totalPages}
                  </span>
                  {currentPage < result.totalPages ? (
                    <Link
                      className="button button--outline button--small"
                      href={shopPageHref(
                        gameToolPath(activeGame, "shop"),
                        query,
                        currentPage + 1,
                      )}
                    >
                      Next
                    </Link>
                  ) : (
                    <span />
                  )}
                </nav>
              )}
            </div>

            <aside className="shop-guide">
              <p className="eyebrow">Before you buy</p>
              <h2>Turn a card name into the right order.</h2>
              <ol>
                <li>
                  <span>1</span>
                  <div>
                    <strong>Open card details</strong>
                    <p>
                      Confirm rules text, set, rarity, and the exact printing.
                    </p>
                  </div>
                </li>
                <li>
                  <span>2</span>
                  <div>
                    <strong>Compare conditions</strong>
                    <p>
                      Marketplace totals change with condition, language, foil,
                      and shipping.
                    </p>
                  </div>
                </li>
                <li>
                  <span>3</span>
                  <div>
                    <strong>Check the whole deck</strong>
                    <p>
                      Import your list before ordering so quantities and
                      sideboard cards are clear.
                    </p>
                  </div>
                </li>
              </ol>
              <Link className="button" href={shopMassEntryPath(activeGame)}>
                <ShoppingBag size={18} aria-hidden="true" /> Open Shop Bulk
                Search
              </Link>
              <Link
                className="button button--outline shop-guide__list"
                href={gameToolPath(activeGame, "deck-builder")}
              >
                <ListPlus size={18} aria-hidden="true" /> Open deck builder
              </Link>
              <Link
                className="button button--outline shop-guide__list"
                href={shoppingListPath(activeGame)}
              >
                <ShoppingBag size={18} aria-hidden="true" /> Review shopping
                list
              </Link>
              <p className="shop-guide__note">
                Reference prices come from the MTGCubeRec card cache and are not
                offers. Purchasable availability, condition, shipping, and final
                totals come only from verified TCGRec seller listings.
              </p>
              <div className="shop-guide__sell">
                <Store size={22} aria-hidden="true" />
                <div>
                  <strong>Have cards or accessories to sell?</strong>
                  <p>
                    Open a TCGRec seller workspace and list the exact cards or
                    supported hobby items you own.
                  </p>
                </div>
                <Link className="button button--outline" href="/sell">
                  Start selling
                </Link>
              </div>
            </aside>
          </div>
        </section>
      )}

      {category !== "cards" && <SellerAccessoryOffers query={query} />}
      {category !== "cards" && <FeaturedGear game={activeGame} />}
    </>
  );
}
