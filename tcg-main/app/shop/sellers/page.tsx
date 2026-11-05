import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Boxes,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Globe2,
  PackageCheck,
  Search,
  ShieldCheck,
  Star,
  Store,
  Truck,
} from "lucide-react";
import { listPublicSellers } from "@/lib/marketplace-public";
import {
  normalizeSellerDirectoryFilters,
  SELLER_DIRECTORY_PAGE_SIZE,
  SELLER_DIRECTORY_SORTS,
  sellerDirectoryHref,
} from "@/lib/seller-directory";

export const metadata: Metadata = {
  title: "Find Card Sellers",
  description:
    "Find active TCGRec card sellers and compare live inventory, ratings, location, fulfillment, and starting totals.",
};

export const dynamic = "force-dynamic";

type SellerDirectoryPageProps = {
  searchParams?: Record<string, string | string[] | undefined>;
};

function sellerInitials(displayName: string) {
  return displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toLocaleUpperCase();
}

function countryName(code: string) {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

function money(minor: number, currency: string) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
  }).format(minor / 100);
}

export default async function SellerDirectoryPage({
  searchParams,
}: SellerDirectoryPageProps) {
  const filters = normalizeSellerDirectoryFilters(searchParams);
  const offset = (filters.page - 1) * SELLER_DIRECTORY_PAGE_SIZE;
  const result = await listPublicSellers({
    q: filters.q || undefined,
    country: filters.country || undefined,
    sort: filters.sort,
    limit: SELLER_DIRECTORY_PAGE_SIZE,
    offset,
  });
  const totalPages = Math.max(
    1,
    Math.ceil(result.count / SELLER_DIRECTORY_PAGE_SIZE),
  );
  const currentPage = Math.min(filters.page, totalPages);
  const firstShown = result.sellers.length ? offset + 1 : 0;
  const lastShown = Math.min(offset + result.sellers.length, result.count);
  const filtersActive = Boolean(filters.q || filters.country);

  return (
    <>
      <section className="page-hero seller-directory-hero">
        <div className="shell seller-directory-hero__grid">
          <div>
            <Link className="seller-directory-back" href="/shop">
              <ArrowLeft size={15} aria-hidden="true" /> Back to the shop
            </Link>
            <p className="eyebrow eyebrow--mint">
              <Store size={15} aria-hidden="true" /> Seller directory
            </p>
            <h1>Find a card seller you&apos;ll return to.</h1>
            <p>
              Compare active TCGRec shops by live inventory, buyer ratings,
              location, and fulfillment—then browse every exact printing in one
              place.
            </p>

            <form
              className="seller-directory-search"
              action="/shop/sellers"
              role="search"
            >
              <label className="seller-directory-search__query">
                <span className="sr-only">Search sellers</span>
                <Search size={19} aria-hidden="true" />
                <input
                  name="q"
                  defaultValue={filters.q}
                  placeholder="Search by shop name"
                  maxLength={100}
                />
              </label>
              <label>
                <span className="sr-only">Seller location</span>
                <Globe2 size={18} aria-hidden="true" />
                <select name="country" defaultValue={filters.country}>
                  <option value="">All locations</option>
                  {result.countries.map((country) => (
                    <option value={country} key={country}>
                      {countryName(country)}
                    </option>
                  ))}
                </select>
              </label>
              {filters.sort !== "rating" && (
                <input type="hidden" name="sort" value={filters.sort} />
              )}
              <button type="submit">Find sellers</button>
            </form>
          </div>

          <aside className="seller-directory-hero__card">
            <span className="seller-directory-hero__icon">
              <BadgeCheck aria-hidden="true" />
            </span>
            <p className="eyebrow">Compare at a glance</p>
            <h2>Choose with the order in mind.</h2>
            <ul>
              <li>
                <PackageCheck aria-hidden="true" /> Live, available listings
              </li>
              <li>
                <Star aria-hidden="true" /> Verified buyer feedback
              </li>
              <li>
                <Truck aria-hidden="true" /> Fulfillment shown up front
              </li>
            </ul>
          </aside>
        </div>
      </section>

      <section
        className="seller-directory-assurances"
        aria-label="Marketplace assurances"
      >
        <div className="shell">
          <span>
            <ShieldCheck aria-hidden="true" /> Active TCGRec sellers
          </span>
          <span>
            <Boxes aria-hidden="true" /> Exact-printing inventory
          </span>
          <span>
            <Globe2 aria-hidden="true" /> Location-aware browsing
          </span>
          <span>
            <PackageCheck aria-hidden="true" /> One seller per shipment
          </span>
        </div>
      </section>

      <section className="content-section content-section--tint seller-directory-section">
        <div className="shell seller-directory-layout">
          <main>
            <div className="seller-directory-heading">
              <div>
                <p className="eyebrow">
                  {filtersActive ? "Matching shops" : "Active shops"}
                </p>
                <h2>
                  {filters.q
                    ? `Sellers matching “${filters.q}”`
                    : filters.country
                      ? `Sellers in ${countryName(filters.country)}`
                      : "Browse marketplace sellers"}
                </h2>
                <p>
                  {result.count
                    ? `Showing ${firstShown}–${lastShown} of ${result.count} seller${result.count === 1 ? "" : "s"}.`
                    : "No active sellers match these filters."}
                </p>
              </div>

              <form className="seller-directory-sort" action="/shop/sellers">
                {filters.q && (
                  <input type="hidden" name="q" value={filters.q} />
                )}
                {filters.country && (
                  <input type="hidden" name="country" value={filters.country} />
                )}
                <label>
                  <span>Sort by</span>
                  <select name="sort" defaultValue={filters.sort}>
                    {SELLER_DIRECTORY_SORTS.map(([value, label]) => (
                      <option value={value} key={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <button className="button button--small" type="submit">
                  Apply
                </button>
              </form>
            </div>

            {result.sellers.length ? (
              <div className="seller-directory-grid" aria-live="polite">
                {result.sellers.map((seller, index) => {
                  const href = `/shop/sellers/${encodeURIComponent(seller.slug)}`;
                  return (
                    <article
                      className={`seller-directory-card seller-directory-card--tone-${index % 4}`}
                      key={seller.slug}
                    >
                      <div className="seller-directory-card__top">
                        <span
                          className="seller-directory-card__avatar"
                          aria-hidden="true"
                        >
                          {sellerInitials(seller.displayName)}
                        </span>
                        <span className="seller-directory-card__status">
                          <BadgeCheck size={14} aria-hidden="true" /> Active
                          seller
                        </span>
                      </div>

                      <div className="seller-directory-card__identity">
                        <h3>
                          <Link href={href}>{seller.displayName}</Link>
                        </h3>
                        <p>
                          <Globe2 size={14} aria-hidden="true" /> Ships from{" "}
                          {countryName(seller.countryCode)}
                        </p>
                      </div>

                      <div className="seller-directory-card__rating">
                        <Star size={17} aria-hidden="true" />
                        <strong>
                          {seller.ratingCount
                            ? seller.ratingAverage.toFixed(1)
                            : "New"}
                        </strong>
                        <span>
                          {seller.ratingCount
                            ? `${seller.ratingCount} verified rating${seller.ratingCount === 1 ? "" : "s"}`
                            : "No ratings yet"}
                        </span>
                      </div>

                      <dl className="seller-directory-card__stats">
                        <div>
                          <dt>Live listings</dt>
                          <dd>{seller.activeListingCount.toLocaleString()}</dd>
                        </div>
                        <div>
                          <dt>Items available</dt>
                          <dd>{seller.availableItemCount.toLocaleString()}</dd>
                        </div>
                        <div>
                          <dt>Starting total</dt>
                          <dd>
                            {money(seller.startingTotalMinor, seller.currency)}
                          </dd>
                        </div>
                      </dl>

                      <div className="seller-directory-card__fulfillment">
                        <span>
                          <Clock3 size={14} aria-hidden="true" /> Ships in as
                          few as {seller.handlingDays} business day
                          {seller.handlingDays === 1 ? "" : "s"}
                        </span>
                        {seller.trackedShippingAvailable && (
                          <span>
                            <Truck size={14} aria-hidden="true" /> Tracked
                            option available
                          </span>
                        )}
                      </div>

                      <Link className="seller-directory-card__link" href={href}>
                        Visit storefront <ArrowRight aria-hidden="true" />
                      </Link>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="empty-state seller-directory-empty">
                <Search aria-hidden="true" />
                <h2>
                  {filtersActive
                    ? "No sellers found"
                    : "No seller shops are live yet"}
                </h2>
                <p>
                  {filtersActive
                    ? "Try a different shop name or clear the location filter."
                    : "Active sellers with available listings will appear here."}
                </p>
                {filtersActive ? (
                  <Link className="button button--small" href="/shop/sellers">
                    Clear filters
                  </Link>
                ) : (
                  <Link className="button button--small" href="/shop">
                    Browse the card shop
                  </Link>
                )}
              </div>
            )}

            {totalPages > 1 && (
              <nav
                className="seller-storefront-pagination"
                aria-label="Seller directory pages"
              >
                {currentPage > 1 ? (
                  <Link
                    className="button button--outline button--small"
                    href={sellerDirectoryHref(filters, currentPage - 1)}
                  >
                    <ChevronLeft size={15} aria-hidden="true" /> Previous
                  </Link>
                ) : (
                  <span />
                )}
                <span>
                  Page {currentPage} of {totalPages}
                </span>
                {currentPage < totalPages ? (
                  <Link
                    className="button button--outline button--small"
                    href={sellerDirectoryHref(filters, currentPage + 1)}
                  >
                    Next <ChevronRight size={15} aria-hidden="true" />
                  </Link>
                ) : (
                  <span />
                )}
              </nav>
            )}
          </main>

          <aside className="seller-directory-sidebar">
            <section className="seller-directory-guide">
              <p className="eyebrow eyebrow--mint">A better match</p>
              <h2>Look past the first card price.</h2>
              <ol>
                <li>
                  <span>1</span>
                  <div>
                    <strong>Start with inventory</strong>
                    <p>A broader shop can make one shipment go further.</p>
                  </div>
                </li>
                <li>
                  <span>2</span>
                  <div>
                    <strong>Check the whole total</strong>
                    <p>Compare card price and starting shipping together.</p>
                  </div>
                </li>
                <li>
                  <span>3</span>
                  <div>
                    <strong>Read the storefront</strong>
                    <p>Review handling, returns, and feedback before buying.</p>
                  </div>
                </li>
              </ol>
              <Link href="/help/buying/exact-printings-and-seller-offers">
                How seller offers work <ChevronRight aria-hidden="true" />
              </Link>
            </section>

            <section className="seller-directory-cta">
              <Store aria-hidden="true" />
              <p className="eyebrow">Your cards, your shop</p>
              <h2>Want to appear here?</h2>
              <p>
                Open a seller workspace, add exact-printing inventory, and
                publish your first listing.
              </p>
              <Link className="button" href="/sell">
                Start selling
              </Link>
            </section>
          </aside>
        </div>
      </section>
    </>
  );
}
