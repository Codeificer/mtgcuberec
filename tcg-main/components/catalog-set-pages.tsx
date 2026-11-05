import Link from "next/link";
import { ArrowRight, CalendarDays, Layers3, PackageSearch } from "lucide-react";
import {
  cardPrintingPath,
  gameToolPath,
  setDirectoryPath,
  setPath,
} from "@/lib/game-routes";
import {
  searchCards,
  searchSets,
  type CatalogSet,
} from "@/lib/card-search-client";
import type { Game } from "@/lib/site-data";
import { ReleaseWaitlistButton } from "@/components/marketplace-account-actions";
import { listPublicOffers } from "@/lib/marketplace-public";

type DirectoryParams = { q?: string; sort?: string; page?: string };

function dateLabel(value: string | null) {
  if (!value) return "Release date unavailable";
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

function typeLabel(value: string | null) {
  return value
    ? value
        .replaceAll("_", " ")
        .replace(/\b\w/g, (letter) => letter.toUpperCase())
    : "Magic set";
}

function SetTile({ set, game }: { set: CatalogSet; game: Game }) {
  const image = set.topCard?.previewImageUrl ?? set.topCard?.imageUrl;
  return (
    <Link className="catalog-set-card" href={setPath(game, set.code)}>
      <span className="catalog-set-card__art">
        {image ? <img src={image} alt="" /> : <Layers3 aria-hidden="true" />}
      </span>
      <span className="catalog-set-card__copy">
        <small>
          {typeLabel(set.setType)} · {set.code.toUpperCase()}
        </small>
        <strong>{set.name}</strong>
        <span>
          <CalendarDays size={14} aria-hidden="true" />{" "}
          {dateLabel(set.releasedAt)}
        </span>
        <span>
          {set.cardCount} catalog printing{set.cardCount === 1 ? "" : "s"}
        </span>
      </span>
      <ArrowRight aria-hidden="true" />
    </Link>
  );
}

export async function SetDirectoryPage({
  game,
  searchParams,
}: {
  game: Game;
  searchParams?: DirectoryParams;
}) {
  const query =
    typeof searchParams?.q === "string"
      ? searchParams.q.trim().slice(0, 100)
      : "";
  const sort = searchParams?.sort === "release" ? "release" : "name";
  const page = Math.max(1, Number.parseInt(searchParams?.page ?? "1", 10) || 1);
  const result = await searchSets({
    q: query || undefined,
    sort,
    page,
    pageSize: 24,
  });
  const pageUrl = (nextPage: number) => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (sort !== "name") params.set("sort", sort);
    params.set("page", String(nextPage));
    return `${setDirectoryPath(game)}?${params}`;
  };
  return (
    <>
      <section className="page-hero">
        <div className="shell">
          <p className="eyebrow eyebrow--mint">Magic release archive</p>
          <h1>Browse sets and editions.</h1>
          <p>
            Search real catalog releases by name or set code, then explore exact
            printings and available TCGRec seller offers.
          </p>
        </div>
      </section>
      <section className="content-section content-section--tint">
        <div className="shell catalog-sets-page">
          <form
            className="catalog-set-controls"
            action={setDirectoryPath(game)}
          >
            <label>
              <span>Find a set</span>
              <input
                name="q"
                defaultValue={query}
                placeholder="Commander Masters or CMM"
                maxLength={100}
              />
            </label>
            <label>
              <span>Order</span>
              <select name="sort" defaultValue={sort}>
                <option value="name">A–Z</option>
                <option value="release">Newest first</option>
              </select>
            </label>
            <button className="button">Browse sets</button>
          </form>
          <div className="section-heading">
            <div>
              <p className="eyebrow">Catalog releases</p>
              <h2>
                {result.total} set{result.total === 1 ? "" : "s"}
                {query ? ` matching “${query}”` : ""}
              </h2>
            </div>
            <div className="catalog-release-links">
              <Link href={`/${game.slug}/releases/new`}>New releases</Link>
              <Link href={`/${game.slug}/releases/upcoming`}>Upcoming</Link>
            </div>
          </div>
          {result.items.length ? (
            <div className="catalog-set-grid">
              {result.items.map((set) => (
                <SetTile set={set} game={game} key={set.code} />
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <PackageSearch />
              <h2>No sets found</h2>
              <p>Try a broader release name or a short set code.</p>
              <Link
                className="button button--small"
                href={setDirectoryPath(game)}
              >
                Clear search
              </Link>
            </div>
          )}
          {result.totalPages > 1 && (
            <nav className="catalog-pagination" aria-label="Set pages">
              {page > 1 && (
                <Link
                  className="button button--outline button--small"
                  href={pageUrl(page - 1)}
                >
                  ← Previous
                </Link>
              )}
              <span>
                Page {page} of {result.totalPages}
              </span>
              {page < result.totalPages && (
                <Link
                  className="button button--outline button--small"
                  href={pageUrl(page + 1)}
                >
                  Next →
                </Link>
              )}
            </nav>
          )}
        </div>
      </section>
    </>
  );
}

export async function SetLandingPage({
  game,
  code,
  searchParams,
}: {
  game: Game;
  code: string;
  searchParams?: { page?: string };
}) {
  const normalizedCode = code.trim().toLowerCase();
  const metadata = await searchSets({ q: normalizedCode, pageSize: 12 });
  const set = metadata.items.find(
    (item) => item.code.toLowerCase() === normalizedCode,
  );
  if (!set) return null;
  const page = Math.max(1, Number.parseInt(searchParams?.page ?? "1", 10) || 1);
  const cards = await searchCards({
    set: normalizedCode,
    includePrintings: true,
    page,
    pageSize: 24,
  });
  return (
    <>
      <section className="page-hero set-landing-hero">
        <div className="shell">
          <Link className="card-detail__back" href={setDirectoryPath(game)}>
            ← All Magic sets
          </Link>
          <p className="eyebrow eyebrow--mint">
            {typeLabel(set.setType)} · {set.code.toUpperCase()}
          </p>
          <h1>{set.name}</h1>
          <p>
            {dateLabel(set.releasedAt)} · {set.cardCount} catalog printings
            {set.digital ? " · Digital release" : ""}
          </p>
        </div>
      </section>
      <section className="content-section content-section--tint">
        <div className="shell">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Exact printings</p>
              <h2>Cards in {set.name}</h2>
            </div>
            <Link
              href={`/${game.slug}/cards/advanced?set=${encodeURIComponent(set.code)}`}
            >
              Refine this set search
            </Link>
          </div>
          {cards.items.length ? (
            <div className="set-card-grid">
              {cards.items.map((card) => (
                <Link
                  href={cardPrintingPath(game, card.name, card.scryfallId)}
                  key={card.scryfallId}
                >
                  {(card.previewImageUrl ?? card.imageUrl) ? (
                    <img
                      src={card.previewImageUrl ?? card.imageUrl}
                      alt={`${card.name} card`}
                    />
                  ) : (
                    <span className="set-card-grid__placeholder">✦</span>
                  )}
                  <span>
                    <strong>{card.name}</strong>
                    <small>
                      #{card.collectorNumber ?? "—"} · {card.rarity}
                    </small>
                    <em>
                      {card.prices?.usd
                        ? `$${card.prices.usd} reference`
                        : "Reference unavailable"}
                    </em>
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <Layers3 />
              <h2>No printings are currently available.</h2>
              <p>The catalog may still be importing this release.</p>
            </div>
          )}
          {cards.totalPages > 1 && (
            <nav className="catalog-pagination" aria-label="Card pages">
              {page > 1 && (
                <Link
                  className="button button--outline button--small"
                  href={`${setPath(game, set.code)}?page=${page - 1}`}
                >
                  ← Previous
                </Link>
              )}
              <span>
                Page {page} of {cards.totalPages}
              </span>
              {page < cards.totalPages && (
                <Link
                  className="button button--outline button--small"
                  href={`${setPath(game, set.code)}?page=${page + 1}`}
                >
                  Next →
                </Link>
              )}
            </nav>
          )}
        </div>
      </section>
    </>
  );
}

export async function ReleaseHubPage({
  game,
  mode,
}: {
  game: Game;
  mode: "new" | "upcoming";
}) {
  const upcoming = mode === "upcoming";
  const result = await searchSets({
    sort: "release",
    release: upcoming ? "upcoming" : "released",
    pageSize: 24,
  });
  const preorderCounts = upcoming
    ? new Map(
        await Promise.all(
          result.items.map(
            async (set) =>
              [
                set.code,
                (
                  await listPublicOffers({
                    game: game.slug,
                    q: set.name,
                    limit: 3,
                  })
                ).count,
              ] as const,
          ),
        ),
      )
    : new Map<string, number>();
  return (
    <>
      <section className="page-hero">
        <div className="shell">
          <p className="eyebrow eyebrow--mint">
            {upcoming ? "Release calendar" : "Recently released"}
          </p>
          <h1>
            {upcoming ? "Upcoming Magic releases." : "New Magic releases."}
          </h1>
          <p>
            {upcoming
              ? "Catalog-backed future release dates with account waitlists and verified exact-printing preorder inventory from active TCGRec sellers."
              : "Explore the latest released sets, exact printings, reference prices, and internal TCGRec seller inventory."}
          </p>
        </div>
      </section>
      <section className="content-section content-section--tint">
        <div className="shell">
          <div className="section-heading">
            <div>
              <p className="eyebrow">
                {upcoming ? "Coming soon" : "Latest first"}
              </p>
              <h2>
                {result.total} catalog release{result.total === 1 ? "" : "s"}
              </h2>
            </div>
            <Link href={setDirectoryPath(game)}>Browse A–Z</Link>
          </div>
          {result.items.length ? (
            <div className="catalog-set-grid">
              {result.items.map((set) => (
                <div className="preorder-release-card" key={set.code}>
                  <SetTile set={set} game={game} />
                  {upcoming && (
                    <div className="preorder-release-card__actions">
                      <span>
                        {preorderCounts.get(set.code)
                          ? `${preorderCounts.get(set.code)} verified preorder listing${preorderCounts.get(set.code) === 1 ? "" : "s"}`
                          : "No verified preorder inventory yet"}
                      </span>
                      <ReleaseWaitlistButton
                        releaseId={set.code}
                        releaseName={set.name}
                        gameSlug={game.slug}
                      />
                      {Boolean(preorderCounts.get(set.code)) && (
                        <Link
                          href={`${gameToolPath(game, "shop")}?q=${encodeURIComponent(set.name)}`}
                        >
                          Review preorder inventory
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <CalendarDays />
              <h2>
                {upcoming
                  ? "No upcoming releases are imported yet."
                  : "No released sets are available."}
              </h2>
              <p>
                TCGRec will show releases here when the catalog provides a
                verified date and card inventory.
              </p>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
