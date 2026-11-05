import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  Globe2,
  PackageCheck,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  Truck,
} from "lucide-react";
import {
  SellerOfferCard,
  ShareStorefrontButton,
} from "@/components/seller-storefront";
import { FollowSellerButton } from "@/components/marketplace-account-actions";
import { sellerMarketplaceExtension } from "@/lib/marketplace-account";
import { getPublicSeller } from "@/lib/marketplace-public";
import {
  hasSellerStorefrontFilters,
  normalizeSellerStorefrontFilters,
  SELLER_CONDITIONS,
  SELLER_ACCESSORY_CATEGORIES,
  SELLER_FINISHES,
  SELLER_ITEM_TYPES,
  SELLER_SORTS,
  SELLER_STOREFRONT_PAGE_SIZE,
  sellerStorefrontHref,
} from "@/lib/seller-storefront";

export const dynamic = "force-dynamic";

type SellerPageProps = {
  params: { slug: string };
  searchParams?: Record<string, string | string[] | undefined>;
};

function money(minor: number, currency: string) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
  }).format(minor / 100);
}

function countryName(code: string) {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

function sellerInitials(displayName: string) {
  return displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toLocaleUpperCase();
}

export async function generateMetadata({
  params,
}: SellerPageProps): Promise<Metadata> {
  const result = await getPublicSeller(params.slug, { limit: 1 });
  if (!result) return { title: "Seller not found" };
  return {
    title: `${result.seller.displayName} · TCG shop`,
    description: `Shop active card and hobby-accessory listings from ${result.seller.displayName} on TCGRec. Review item details, condition, shipping, and returns before adding an offer to your cart.`,
  };
}

export default async function SellerStorefrontPage({
  params,
  searchParams,
}: SellerPageProps) {
  const filters = normalizeSellerStorefrontFilters(searchParams);
  const offset = (filters.page - 1) * SELLER_STOREFRONT_PAGE_SIZE;
  const [result, overview, extension] = await Promise.all([
    getPublicSeller(params.slug, {
      q: filters.q || undefined,
      condition: filters.condition || undefined,
      finish: filters.finish || undefined,
      language: filters.language || undefined,
      itemType: filters.itemType || undefined,
      category: filters.category || undefined,
      sort: filters.sort,
      limit: SELLER_STOREFRONT_PAGE_SIZE,
      offset,
    }),
    getPublicSeller(params.slug, { sort: "landed", limit: 1 }),
    sellerMarketplaceExtension(params.slug),
  ]);
  if (!result || !overview) notFound();

  const { seller } = result;
  const totalPages = Math.max(
    1,
    Math.ceil(result.count / SELLER_STOREFRONT_PAGE_SIZE),
  );
  const firstShown = result.offers.length ? offset + 1 : 0;
  const lastShown = Math.min(offset + result.offers.length, result.count);
  const lowestOffer = overview.offers[0];
  const filtersActive = hasSellerStorefrontFilters(filters);
  const shopHref = `/shop/sellers/${encodeURIComponent(seller.slug)}`;
  const region = countryName(seller.countryCode);

  return (
    <>
      <section className="page-hero seller-storefront-hero">
        <div className="shell">
          <Link className="seller-storefront-back" href="/shop">
            <ArrowLeft size={15} aria-hidden="true" /> Back to the TCGRec shop
          </Link>
          <div className="seller-storefront-hero__grid">
            <div className="seller-storefront-identity">
              <span className="seller-storefront-avatar" aria-hidden="true">
                {sellerInitials(seller.displayName)}
              </span>
              <div>
                <p className="eyebrow eyebrow--mint">
                  <BadgeCheck size={15} aria-hidden="true" /> Active TCGRec
                  seller
                </p>
                <h1>{seller.displayName}</h1>
                {extension.badges.length > 0 && (
                  <div
                    className="badge-row"
                    aria-label="Seller verification badges"
                  >
                    {extension.badges.map((badge) => (
                      <span key={String(badge.key)}>
                        {String(badge.label ?? badge.key).replaceAll("_", " ")}
                      </span>
                    ))}
                  </div>
                )}
                <p>
                  Shop this seller&apos;s live cards and hobby accessories, then
                  add the offers you want to your shared TCGRec cart.
                </p>
              </div>
            </div>

            <div className="seller-storefront-hero__actions">
              <Link className="button" href="#inventory">
                <ShoppingBag size={16} aria-hidden="true" /> Shop inventory
              </Link>
              <ShareStorefrontButton sellerName={seller.displayName} />
              <FollowSellerButton
                sellerSlug={seller.slug}
                sellerName={seller.displayName}
              />
            </div>
          </div>

          {seller.vacationEnabled && (
            <div className="seller-vacation-notice" role="status">
              <strong>This seller is on vacation.</strong>{" "}
              {seller.vacationMessage ||
                "Their storefront is available to browse, but new orders are paused."}
            </div>
          )}

          <dl className="seller-storefront-stats">
            <div>
              <dt>Live listings</dt>
              <dd>{overview.count.toLocaleString()}</dd>
            </div>
            <div>
              <dt>Starting total</dt>
              <dd>
                {lowestOffer
                  ? money(
                      lowestOffer.unitPriceMinor +
                        lowestOffer.shippingFromMinor,
                      lowestOffer.currency,
                    )
                  : "—"}
              </dd>
            </div>
            <div>
              <dt>Seller rating</dt>
              <dd>
                {seller.ratingCount
                  ? `${seller.ratingAverage.toFixed(1)} / 5`
                  : "New seller"}
              </dd>
            </div>
            <div>
              <dt>Ships from</dt>
              <dd>{region}</dd>
            </div>
          </dl>
        </div>
      </section>

      {(extension.announcements.length > 0 ||
        extension.bundles.length > 0 ||
        extension.buylistEntries.length > 0) && (
        <section className="content-section seller-programs-public">
          <div className="shell">
            {extension.announcements.length > 0 && (
              <div className="seller-announcement-strip">
                <div>
                  <p className="eyebrow">Storefront update</p>
                  <h2>
                    {String(extension.announcements[0]?.title ?? "Shop update")}
                  </h2>
                  <p>{String(extension.announcements[0]?.message ?? "")}</p>
                </div>
                {Boolean(extension.announcements[0]?.promotion) && (
                  <span>Promotion</span>
                )}
              </div>
            )}
            <div className="seller-program-public-grid">
              {extension.bundles.length > 0 && (
                <section>
                  <p className="eyebrow">Seller-created bundles</p>
                  <h2>Ready-made lots</h2>
                  <div className="public-program-list">
                    {extension.bundles.slice(0, 6).map((bundle) => (
                      <article key={String(bundle.id)}>
                        <span>
                          {String(bundle.kind)
                            .replaceAll("_", " ")
                            .toLowerCase()}
                        </span>
                        <h3>{String(bundle.name)}</h3>
                        <p>{String(bundle.description)}</p>
                        <strong>
                          {money(
                            Number(bundle.priceMinor),
                            String(bundle.currency ?? "USD"),
                          )}{" "}
                          · {Number(bundle.itemCount)} items
                        </strong>
                      </article>
                    ))}
                  </div>
                </section>
              )}
              {extension.buylistEntries.length > 0 && (
                <section>
                  <p className="eyebrow">Marketplace buylist</p>
                  <h2>This seller is actively buying</h2>
                  <div className="buylist-table" role="table">
                    <div role="row">
                      <strong role="columnheader">Card</strong>
                      <strong role="columnheader">Buy price</strong>
                      <strong role="columnheader">Wanted</strong>
                    </div>
                    {extension.buylistEntries.slice(0, 12).map((entry) => (
                      <div role="row" key={String(entry.id)}>
                        <span role="cell">{String(entry.cardName)}</span>
                        <strong role="cell">
                          {money(
                            Number(entry.priceMinor),
                            String(entry.currency ?? "USD"),
                          )}
                        </strong>
                        <span role="cell">{Number(entry.quantityWanted)}</span>
                      </div>
                    ))}
                  </div>
                  <Link
                    className="button button--outline button--small"
                    href="/marketplace"
                  >
                    Start a trade-in
                  </Link>
                </section>
              )}
            </div>
          </div>
        </section>
      )}

      <section
        className="seller-storefront-assurances"
        aria-label="Shop details"
      >
        <div className="shell">
          <span>
            <ShieldCheck aria-hidden="true" /> Active listings only
          </span>
          <span>
            <PackageCheck aria-hidden="true" /> Item-specific details
          </span>
          <span>
            <Truck aria-hidden="true" /> Seller-specific fulfillment
          </span>
          <span>
            <RotateCcw aria-hidden="true" /> Returns disclosed before purchase
          </span>
        </div>
      </section>

      <section
        className="content-section content-section--tint seller-storefront-section"
        id="inventory"
      >
        <div className="shell seller-storefront-page">
          <main>
            <div className="section-heading seller-storefront-heading">
              <div>
                <p className="eyebrow">Live inventory</p>
                <h2>
                  {filters.q
                    ? `Items matching “${filters.q}”`
                    : `Shop ${seller.displayName}`}
                </h2>
                <p>
                  {result.count
                    ? `Showing ${firstShown}–${lastShown} of ${result.count} matching offer${result.count === 1 ? "" : "s"}.`
                    : "No live offers match these filters."}
                </p>
              </div>
            </div>

            <form className="seller-storefront-filters" action={shopHref}>
              <label className="seller-storefront-filters__search">
                <span>Search this shop</span>
                <span className="seller-storefront-search-field">
                  <Search size={17} aria-hidden="true" />
                  <input
                    name="q"
                    defaultValue={filters.q}
                    placeholder="Card, set, accessory, or category"
                    maxLength={100}
                  />
                </span>
              </label>
              <label>
                <span>Item type</span>
                <select name="itemType" defaultValue={filters.itemType}>
                  <option value="">All items</option>
                  {SELLER_ITEM_TYPES.map(([value, label]) => (
                    <option value={value} key={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Accessory category</span>
                <select name="category" defaultValue={filters.category}>
                  <option value="">All categories</option>
                  {SELLER_ACCESSORY_CATEGORIES.map((category) => (
                    <option value={category.handle} key={category.handle}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Condition</span>
                <select name="condition" defaultValue={filters.condition}>
                  <option value="">Any condition</option>
                  {SELLER_CONDITIONS.map(([value, label]) => (
                    <option value={value} key={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Finish</span>
                <select name="finish" defaultValue={filters.finish}>
                  <option value="">Any finish</option>
                  {SELLER_FINISHES.map(([value, label]) => (
                    <option value={value} key={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Language</span>
                <select name="language" defaultValue={filters.language}>
                  <option value="">Any language</option>
                  <option value="en">English</option>
                  <option value="ja">Japanese</option>
                  <option value="de">German</option>
                  <option value="fr">French</option>
                  <option value="it">Italian</option>
                  <option value="es">Spanish</option>
                  <option value="pt">Portuguese</option>
                  <option value="ko">Korean</option>
                  <option value="ru">Russian</option>
                  <option value="zhs">Simplified Chinese</option>
                  <option value="zht">Traditional Chinese</option>
                </select>
              </label>
              <label>
                <span>Sort by</span>
                <select name="sort" defaultValue={filters.sort}>
                  {SELLER_SORTS.map(([value, label]) => (
                    <option value={value} key={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="seller-storefront-filters__actions">
                <button className="button button--small" type="submit">
                  Apply filters
                </button>
                {filtersActive && (
                  <Link className="text-button" href={shopHref}>
                    Clear all
                  </Link>
                )}
              </div>
            </form>

            {result.offers.length ? (
              <div className="seller-product-grid">
                {result.offers.map((offer) => (
                  <SellerOfferCard offer={offer} key={offer.id} />
                ))}
              </div>
            ) : (
              <div className="empty-state seller-storefront-empty">
                <Store aria-hidden="true" />
                <h2>
                  {filtersActive
                    ? "No items match these filters"
                    : "This seller has no live listings"}
                </h2>
                <p>
                  {filtersActive
                    ? "Try a broader search or clear one of the filters."
                    : "Check back later or browse all currently available items in the TCGRec shop."}
                </p>
                <Link
                  className="button button--small"
                  href={filtersActive ? shopHref : "/shop"}
                >
                  {filtersActive ? "Clear filters" : "Browse the Shop"}
                </Link>
              </div>
            )}

            {totalPages > 1 && (
              <nav
                className="seller-storefront-pagination"
                aria-label="Seller inventory pages"
              >
                {filters.page > 1 ? (
                  <Link
                    className="button button--outline button--small"
                    href={sellerStorefrontHref(
                      seller.slug,
                      filters,
                      filters.page - 1,
                    )}
                  >
                    <ChevronLeft size={15} aria-hidden="true" /> Previous
                  </Link>
                ) : (
                  <span />
                )}
                <span>
                  Page {Math.min(filters.page, totalPages)} of {totalPages}
                </span>
                {filters.page < totalPages ? (
                  <Link
                    className="button button--outline button--small"
                    href={sellerStorefrontHref(
                      seller.slug,
                      filters,
                      filters.page + 1,
                    )}
                  >
                    Next <ChevronRight size={15} aria-hidden="true" />
                  </Link>
                ) : (
                  <span />
                )}
              </nav>
            )}
          </main>

          <aside className="seller-storefront-sidebar">
            <section className="seller-profile-card">
              <span className="seller-profile-card__icon" aria-hidden="true">
                {sellerInitials(seller.displayName)}
              </span>
              <p className="eyebrow">About this seller</p>
              <h2>{seller.displayName}</h2>
              <dl>
                <div>
                  <dt>
                    <Globe2 aria-hidden="true" /> Ships from
                  </dt>
                  <dd>{region}</dd>
                </div>
                <div>
                  <dt>
                    <Star aria-hidden="true" /> Rating
                  </dt>
                  <dd>
                    {seller.ratingCount
                      ? `${seller.ratingAverage.toFixed(1)} from ${seller.ratingCount} rating${seller.ratingCount === 1 ? "" : "s"}`
                      : "New seller — no ratings yet"}
                  </dd>
                </div>
              </dl>
            </section>

            <section className="seller-policy-card">
              <RotateCcw aria-hidden="true" />
              <div>
                <p className="eyebrow">Return policy</p>
                <h2>Know before you order</h2>
              </div>
              <p>{seller.returnPolicy}</p>
              <small>
                Contact and return addresses remain private until an order
                requires them.
              </small>
            </section>

            <section className="seller-buying-guide">
              <p className="eyebrow">Buying from this shop</p>
              <h2>One seller, one fulfillment group.</h2>
              <ol>
                <li>
                  <span>1</span> Confirm the item identity, details, and
                  condition.
                </li>
                <li>
                  <span>2</span> Add offers from this seller to your TCGRec
                  cart.
                </li>
                <li>
                  <span>3</span> Review shipping and authoritative totals at
                  checkout.
                </li>
              </ol>
              <Link href="/help/buying/exact-printings-and-seller-offers">
                How seller offers work <ChevronRight aria-hidden="true" />
              </Link>
              <Link href="/help/orders-shipping/shipping-rates-and-destinations">
                Shipping help <ChevronRight aria-hidden="true" />
              </Link>
            </section>
          </aside>
        </div>
      </section>
    </>
  );
}
