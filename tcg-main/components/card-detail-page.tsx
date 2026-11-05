import Link from "next/link";
import { ArrowLeft, Layers3, ShoppingBag } from "lucide-react";
import { notFound } from "next/navigation";
import { AddToShoppingListButton } from "@/components/add-to-shopping-list-button";
import { OfferPicker } from "@/components/marketplace-offers";
import {
  RestockAlertButton,
  WatchCardButton,
} from "@/components/marketplace-account-actions";
import { searchCards, type TcgCard } from "@/lib/card-search-client";
import {
  cardPath,
  cardPrintingPath,
  cardSlug,
  gameToolPath,
} from "@/lib/game-routes";
import { shoppingItemFromCard } from "@/lib/shopping-list-item";
import { getGame } from "@/lib/site-data";
import { listPublicOffers } from "@/lib/marketplace-public";

function printingLabel(card: TcgCard) {
  return `${card.setName ?? card.set.toUpperCase()} · ${card.set.toUpperCase()} #${card.collectorNumber ?? "—"}`;
}

export async function CardDetailPage({
  gameSlug,
  slug,
  printingId,
}: {
  gameSlug: string;
  slug: string;
  printingId?: string;
}) {
  const game = getGame(gameSlug);
  if (!game || game.slug !== "magic-the-gathering") notFound();
  const query = slug.replace(/-/g, " ");
  const selectedResult = printingId
    ? await searchCards({
        scryfallId: printingId,
        includePrintings: true,
        pageSize: 1,
      })
    : await searchCards({ q: query, includePrintings: true, pageSize: 100 });
  const selected = printingId
    ? selectedResult.items[0]
    : selectedResult.items.find((item) => cardSlug(item.name) === slug);
  if (!selected || cardSlug(selected.name) !== slug) notFound();

  const printingResult = printingId
    ? await searchCards({
        q: selected.name,
        includePrintings: true,
        pageSize: 100,
      })
    : selectedResult;
  const printings = printingResult.items.filter(
    (item) =>
      item.name.toLocaleLowerCase() === selected.name.toLocaleLowerCase(),
  );
  const image = selected.imageUrl ?? selected.previewImageUrl;
  const shopHref = `${gameToolPath(game, "shop")}?q=${encodeURIComponent(selected.name)}`;
  const marketplace = await listPublicOffers({
    game: game.slug,
    ...(printingId
      ? { printingId: selected.scryfallId }
      : { cardName: selected.name }),
    sort: "landed",
    limit: 50,
  });
  const allPrintingsPath = cardPath(game, selected.name);
  const exactPrintingPath = cardPrintingPath(
    game,
    selected.name,
    selected.scryfallId,
  );
  const marketplaceScope = printingId
    ? printingLabel(selected)
    : "all printings";
  const structuredData = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Product",
    name: `${selected.name} — ${marketplaceScope}`,
    image: image ? [image] : undefined,
    description: selected.oracleText ?? selected.type,
    sku: printingId ? selected.scryfallId : undefined,
    category: "Trading card",
    offers: marketplace.offers.length
      ? {
          "@type": "AggregateOffer",
          priceCurrency: marketplace.offers[0]?.currency,
          lowPrice:
            Math.min(
              ...marketplace.offers.map((offer) => offer.unitPriceMinor),
            ) / 100,
          offerCount: marketplace.offers.length,
          availability: "https://schema.org/InStock",
        }
      : undefined,
  }).replace(/</g, "\\u003c");

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: structuredData }}
      />
      <section className="page-hero card-detail-hero">
        <div className="shell">
          <Link
            className="card-detail__back"
            href={gameToolPath(game, "cards")}
          >
            <ArrowLeft size={16} aria-hidden="true" /> Back to Magic cards
          </Link>
          <p className="eyebrow eyebrow--mint">
            {printingLabel(selected)} · {selected.rarity}
          </p>
          <h1>{selected.name}</h1>
          <p>{selected.type}</p>
        </div>
      </section>
      <section className="content-section content-section--tint">
        <div className="shell card-detail">
          <div className="card-detail__image">
            {image ? (
              <img
                src={image}
                alt={`${selected.name}, ${printingLabel(selected)}`}
              />
            ) : (
              <span aria-hidden="true">✦</span>
            )}
          </div>
          <div className="card-detail__content">
            <p className="eyebrow">
              {printingId ? "Exact printing" : "Featured printing"}
            </p>
            <h2>{selected.name}</h2>
            <dl className="card-detail__facts">
              <div>
                <dt>Set</dt>
                <dd>{selected.setName ?? selected.set.toUpperCase()}</dd>
              </div>
              <div>
                <dt>Collector number</dt>
                <dd>{selected.collectorNumber ?? "—"}</dd>
              </div>
              <div>
                <dt>Mana cost</dt>
                <dd>{selected.manaCost || "None"}</dd>
              </div>
              <div>
                <dt>Mana value</dt>
                <dd>{selected.cmc}</dd>
              </div>
              <div>
                <dt>Rarity</dt>
                <dd>{selected.rarity}</dd>
              </div>
              <div>
                <dt>Finish availability</dt>
                <dd>
                  {[
                    selected.prices?.usd && "nonfoil",
                    selected.prices?.usd_foil && "foil",
                    selected.prices?.usd_etched && "etched",
                  ]
                    .filter(Boolean)
                    .join(", ") || "Not reported"}
                </dd>
              </div>
            </dl>
            {selected.oracleText && (
              <p className="card-detail__oracle">{selected.oracleText}</p>
            )}
            <div className="card-detail__price-row">
              <div>
                <span>Regular reference</span>
                <strong>
                  {selected.prices?.usd
                    ? `$${selected.prices.usd}`
                    : "Not listed"}
                </strong>
              </div>
              <div>
                <span>Foil reference</span>
                <strong>
                  {selected.prices?.usd_foil
                    ? `$${selected.prices.usd_foil}`
                    : "Not listed"}
                </strong>
              </div>
              <div>
                <span>EUR reference</span>
                <strong>
                  {selected.prices?.eur
                    ? `€${selected.prices.eur}`
                    : "Not listed"}
                </strong>
              </div>
            </div>
            <div className="card-detail__actions">
              <AddToShoppingListButton
                item={shoppingItemFromCard(selected, game)}
              />
              <WatchCardButton
                item={{
                  gameSlug: game.slug,
                  catalogId: selected.scryfallId,
                  cardName: selected.name,
                  setName: selected.setName ?? selected.set.toUpperCase(),
                  collectorNumber: selected.collectorNumber ?? "",
                  imageUrl: image,
                  exactPrinting: Boolean(printingId),
                }}
              />
              <Link className="button" href={shopHref}>
                <ShoppingBag size={17} aria-hidden="true" /> Compare buying
                options
              </Link>
              {marketplace.offers.length === 0 && (
                <RestockAlertButton
                  alert={{
                    targetType: printingId ? "PRINTING" : "CARD",
                    targetId: printingId ? selected.scryfallId : slug,
                    gameSlug: game.slug,
                    label: printingId
                      ? `${selected.name} · ${printingLabel(selected)}`
                      : selected.name,
                    path: printingId ? exactPrintingPath : allPrintingsPath,
                  }}
                />
              )}
            </div>
            <p className="card-detail__note">
              Watchlists are account-saved research and stay separate from your
              shopping list. Reference prices are not offers. The purchasable
              rows below identify seller, condition, finish, language, quantity,
              card price, and starting shipping.{" "}
              {printingId
                ? "Only this exact printing is shown below."
                : "The marketplace below includes every printing with a live offer."}
            </p>
          </div>
        </div>
      </section>
      {printings.length > 1 && (
        <section className="content-section card-printings">
          <div className="shell">
            <details open={!printingId}>
              <summary>
                <span>
                  <Layers3 aria-hidden="true" />
                  <strong>
                    {printingId
                      ? "Choose another printing"
                      : "Browse printings"}
                  </strong>
                </span>
                <small>
                  {printings.length} catalog printing
                  {printings.length === 1 ? "" : "s"}
                </small>
              </summary>
              <div className="card-printing-grid">
                <Link
                  className="card-printing-grid__all"
                  href={allPrintingsPath}
                  aria-current={!printingId ? "page" : undefined}
                >
                  <span aria-hidden="true">
                    <Layers3 />
                  </span>
                  <span>
                    <strong>All printings</strong>
                    <small>Compare every live marketplace offer</small>
                    <em>Group offers by set and collector number</em>
                  </span>
                </Link>
                {printings.map((printing) => (
                  <Link
                    href={cardPrintingPath(
                      game,
                      printing.name,
                      printing.scryfallId,
                    )}
                    aria-current={
                      printingId && printing.scryfallId === selected.scryfallId
                        ? "page"
                        : undefined
                    }
                    key={printing.scryfallId}
                  >
                    {(printing.previewImageUrl ?? printing.imageUrl) ? (
                      <img
                        src={printing.previewImageUrl ?? printing.imageUrl}
                        alt=""
                      />
                    ) : (
                      <span aria-hidden="true">✦</span>
                    )}
                    <span>
                      <strong>
                        {printing.setName ?? printing.set.toUpperCase()}
                      </strong>
                      <small>
                        {printing.set.toUpperCase()} #
                        {printing.collectorNumber ?? "—"} · {printing.rarity}
                      </small>
                      <em>
                        {[
                          printing.prices?.usd && "nonfoil",
                          printing.prices?.usd_foil && "foil",
                          printing.prices?.usd_etched && "etched",
                        ]
                          .filter(Boolean)
                          .join(" · ") || "finish not reported"}
                      </em>
                    </span>
                  </Link>
                ))}
              </div>
            </details>
          </div>
        </section>
      )}
      <section className="content-section marketplace-card-offers">
        <div className="shell">
          <OfferPicker
            offers={marketplace.offers}
            title={
              printingId
                ? `Available ${printingLabel(selected)} offers from TCGRec sellers`
                : `Available ${selected.name} offers across all printings`
            }
            cardPath={allPrintingsPath}
            groupByPrinting={!printingId}
          />
        </div>
      </section>
    </>
  );
}
