import Link from "next/link";
import { PackageSearch, Search, Store } from "lucide-react";
import { GearArt } from "@/components/gear-art";
import { gearPath, gearProductPath } from "@/lib/game-routes";
import {
  isStoreConfigured,
  listCategories,
  listProducts,
  type GearCategory,
  type GearProduct,
} from "@/lib/medusa-store";
import { formatMoney } from "@/lib/storefront.mjs";
import type { Game } from "@/lib/site-data";

const PAGE_SIZE = 12;

type GearSearchParams = { q?: string; category?: string; page?: string };

function gearHref(
  basePath: string,
  params: { q?: string; category?: string; page?: number },
) {
  const query = new URLSearchParams();
  if (params.q) query.set("q", params.q);
  if (params.category) query.set("category", params.category);
  if (params.page && params.page > 1) query.set("page", String(params.page));
  const suffix = query.toString();
  return suffix ? `${basePath}?${suffix}` : basePath;
}

export function GearCard({
  product,
  game,
}: {
  product: GearProduct;
  game?: Game;
}) {
  const href = gearProductPath(product.handle, game);
  return (
    <article className="gear-card">
      <Link
        className="gear-card__art"
        href={href}
        aria-label={`View ${product.title}`}
      >
        <GearArt category={product.category?.handle} />
      </Link>
      <div className="gear-card__body">
        {product.category && (
          <p className="gear-card__category">{product.category.name}</p>
        )}
        <h3>
          <Link href={href}>{product.title}</Link>
        </h3>
        {product.subtitle && (
          <p className="gear-card__subtitle">{product.subtitle}</p>
        )}
        <div className="gear-card__foot">
          <strong>
            {product.variants.length > 1 ? "From " : ""}
            {formatMoney(product.fromPrice, product.currency)}
          </strong>
          <span
            className={
              product.inStock
                ? "gear-stock gear-stock--in"
                : "gear-stock gear-stock--out"
            }
          >
            {product.inStock ? "In stock" : "Sold out"}
          </span>
        </div>
      </div>
    </article>
  );
}

export function GearUnavailable({ configured }: { configured: boolean }) {
  return (
    <div className="empty-state gear-empty">
      <Store aria-hidden="true" />
      <h2>
        {configured
          ? "The gear shop is unavailable"
          : "The gear shop isn't connected yet"}
      </h2>
      <p>
        {configured
          ? "We couldn't reach the store service. Try again in a moment."
          : "The store service hasn't been configured for this environment."}
      </p>
    </div>
  );
}

/** Accessories storefront (sleeves, deck boxes, playmats…). Works for every game. */
export async function GearCatalog({
  searchParams,
  game,
}: {
  searchParams?: GearSearchParams;
  game?: Game;
}) {
  const query = (searchParams?.q ?? "").trim().slice(0, 100);
  const categoryHandle = (searchParams?.category ?? "").trim();
  const requestedPage = Number.parseInt(searchParams?.page ?? "1", 10);
  const currentPage = Number.isFinite(requestedPage)
    ? Math.max(1, requestedPage)
    : 1;
  const basePath = gearPath(game);
  const configured = isStoreConfigured();

  let categories: GearCategory[] = [];
  let products: GearProduct[] = [];
  let count = 0;
  let failed = !configured;

  if (configured) {
    try {
      categories = await listCategories();
      const category = categories.find(
        (item) => item.handle === categoryHandle,
      );
      const result = await listProducts({
        q: query || undefined,
        categoryId: category?.id,
        limit: PAGE_SIZE,
        offset: (currentPage - 1) * PAGE_SIZE,
      });
      // An unknown category handle yields no filter, so show nothing instead of everything.
      products = categoryHandle && !category ? [] : result.products;
      count = categoryHandle && !category ? 0 : result.count;
    } catch {
      failed = true;
    }
  }

  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const gameName = game?.name;

  return (
    <>
      <section className="page-hero shop-hero">
        <div className="shell">
          <p className="eyebrow eyebrow--mint">
            {gameName ? `${gameName} gear` : "TCG gear"}
          </p>
          <h1>Protect the deck. Own the table.</h1>
          <p>
            Playmats, card sleeves, deck boxes, life counters, storage binders,
            protective pages, and dice for every trading card game
            {gameName ? `, including ${gameName}` : ""}.
          </p>
          <form className="shop-search" action={basePath} role="search">
            <Search size={20} aria-hidden="true" />
            <label className="sr-only" htmlFor="gear-search">
              Search gear
            </label>
            <input
              id="gear-search"
              name="q"
              defaultValue={query}
              placeholder="Search sleeves, binders, counters…"
            />
            {categoryHandle && (
              <input type="hidden" name="category" value={categoryHandle} />
            )}
            <button type="submit">Search gear</button>
          </form>
        </div>
      </section>

      <section className="content-section content-section--tint">
        <div className="shell">
          {categories.length > 0 && (
            <nav className="gear-filters" aria-label="Gear categories">
              <Link
                href={gearHref(basePath, { q: query })}
                aria-current={!categoryHandle ? "page" : undefined}
              >
                All gear
              </Link>
              {categories.map((category) => (
                <Link
                  key={category.id}
                  href={gearHref(basePath, {
                    q: query,
                    category: category.handle,
                  })}
                  aria-current={
                    categoryHandle === category.handle ? "page" : undefined
                  }
                >
                  {category.name}
                </Link>
              ))}
            </nav>
          )}

          {failed ? (
            <GearUnavailable configured={configured} />
          ) : products.length ? (
            <div className="gear-grid" aria-live="polite">
              {products.map((product) => (
                <GearCard key={product.id} product={product} game={game} />
              ))}
            </div>
          ) : (
            <div className="empty-state gear-empty">
              <PackageSearch aria-hidden="true" />
              <h2>No gear matches that search</h2>
              <p>Try a different word or browse every category.</p>
              <Link className="button button--small" href={basePath}>
                Show all gear
              </Link>
            </div>
          )}

          {!failed && totalPages > 1 && (
            <nav className="shop-pagination" aria-label="Gear result pages">
              {currentPage > 1 ? (
                <Link
                  className="button button--outline button--small"
                  href={gearHref(basePath, {
                    q: query,
                    category: categoryHandle,
                    page: currentPage - 1,
                  })}
                >
                  Previous
                </Link>
              ) : (
                <span />
              )}
              <span>
                Page {Math.min(currentPage, totalPages)} of {totalPages}
              </span>
              {currentPage < totalPages ? (
                <Link
                  className="button button--outline button--small"
                  href={gearHref(basePath, {
                    q: query,
                    category: categoryHandle,
                    page: currentPage + 1,
                  })}
                >
                  Next
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}
        </div>
      </section>
    </>
  );
}

/** Compact gear strip shown on the shop landing pages. */
export async function FeaturedGear({ game }: { game?: Game }) {
  let products: GearProduct[] = [];
  if (isStoreConfigured()) {
    try {
      products = (await listProducts({ limit: 4 })).products;
    } catch {
      products = [];
    }
  }

  return (
    <section
      className="content-section featured-gear"
      aria-labelledby="featured-gear-heading"
    >
      <div className="shell">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Accessories for every game</p>
            <h2 id="featured-gear-heading">Gear for the table</h2>
          </div>
          <Link href={gearPath(game)}>Shop all gear</Link>
        </div>
        {products.length ? (
          <div className="gear-grid">
            {products.map((product) => (
              <GearCard key={product.id} product={product} game={game} />
            ))}
          </div>
        ) : (
          <GearUnavailable configured={isStoreConfigured()} />
        )}
      </div>
    </section>
  );
}
