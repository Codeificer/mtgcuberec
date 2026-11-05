"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, ShoppingCart, Store } from "lucide-react";
import type { PublicOfferDto } from "@repo/marketplace-contracts";
import {
  ALL_OFFER_CONDITIONS,
  filterOffersByCondition,
  groupOffersByPrinting,
  OFFER_CONDITION_OPTIONS,
  sortMarketplaceOffers,
  type OfferConditionFilter,
  type OfferSort,
} from "@/lib/marketplace-offer-view";
import { CART_CHANGED_EVENT } from "@/lib/storefront.mjs";

function money(minor: number, currency: string) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
  }).format(minor / 100);
}

const conditionNames: Record<string, string> = {
  NEAR_MINT: "Near mint",
  LIGHTLY_PLAYED: "Lightly played",
  MODERATELY_PLAYED: "Moderately played",
  HEAVILY_PLAYED: "Heavily played",
  DAMAGED: "Damaged",
};

export type MarketplaceAttribution = {
  source: "CMS_AFFILIATE";
  code: string;
  landingPath: string;
};

export function ReportOffer({ offer }: { offer: PublicOfferDto }) {
  const [details, setDetails] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit() {
    if (details.trim().length < 10)
      return setStatus("Add at least 10 characters of detail.");
    setBusy(true);
    setStatus("");
    try {
      const response = await fetch("/api/marketplace/reports", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-idempotency-key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          targetType: "OFFER",
          targetId: offer.id,
          reason: "OTHER",
          details,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      setStatus(
        response.ok
          ? "Report sent to marketplace moderation."
          : (data.error ?? "Report could not be sent."),
      );
      if (response.ok) setDetails("");
    } catch {
      setStatus("Report could not be sent.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="offer-report">
      <summary>Report offer</summary>
      <label>
        <span className="sr-only">
          Report details for {offer.catalog.cardName}
        </span>
        <textarea
          value={details}
          onChange={(event) => setDetails(event.target.value)}
          maxLength={2000}
          placeholder="Describe the listing concern"
        />
      </label>
      <button
        type="button"
        className="text-button"
        disabled={busy}
        onClick={submit}
      >
        {busy ? "Sending…" : "Send report"}
      </button>
      <small role="status">{status}</small>
    </details>
  );
}

export function AddOfferToCart({
  offer,
  compact = false,
  attribution,
}: {
  offer: PublicOfferDto;
  compact?: boolean;
  attribution?: MarketplaceAttribution;
}) {
  const [quantity, setQuantity] = useState(offer.minimumQuantity);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  async function add() {
    setBusy(true);
    setStatus("");
    try {
      const response = await fetch("/api/cart/marketplace-items", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-idempotency-key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          offerId: offer.id,
          quantity,
          expectedVersion: offer.version,
          attribution,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok)
        setStatus(data.error ?? "This offer could not be added.");
      else {
        setStatus(
          `${offer.catalog.cardName} from ${offer.seller.displayName} is in your cart.`,
        );
        window.dispatchEvent(new Event(CART_CHANGED_EVENT));
      }
    } catch {
      setStatus("The marketplace is unavailable. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={compact ? "offer-add offer-add--compact" : "offer-add"}>
      <label>
        <span className="sr-only">Quantity for {offer.catalog.cardName}</span>
        <select
          value={quantity}
          onChange={(event) => setQuantity(Number(event.target.value))}
        >
          {Array.from(
            { length: offer.maximumQuantity - offer.minimumQuantity + 1 },
            (_, index) => index + offer.minimumQuantity,
          )
            .slice(0, 20)
            .map((value) => (
              <option value={value} key={value}>
                {value}
              </option>
            ))}
        </select>
      </label>
      <button
        className="button button--small"
        type="button"
        onClick={add}
        disabled={busy}
      >
        <ShoppingCart size={15} aria-hidden="true" />{" "}
        {busy ? "Adding…" : compact ? "Add offer" : "Add exact offer"}
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {status}
      </span>
      {status && !status.includes("is in your cart") && (
        <p className="offer-error" role="alert">
          {status}
        </p>
      )}
    </div>
  );
}

export function OfferSummary({
  offer,
  compact = false,
  attribution,
  printingHref,
}: {
  offer: PublicOfferDto;
  compact?: boolean;
  attribution?: MarketplaceAttribution;
  printingHref?: string;
}) {
  const landed = offer.unitPriceMinor + offer.shippingFromMinor;
  return (
    <article
      className={
        compact ? "offer-summary offer-summary--compact" : "offer-summary"
      }
    >
      <div className="offer-summary__identity">
        {printingHref ? (
          <Link className="offer-summary__printing" href={printingHref}>
            {offer.catalog.setCode.toUpperCase()} #
            {offer.catalog.collectorNumber} · {offer.finish.toLowerCase()}
          </Link>
        ) : (
          <p>
            {offer.catalog.setCode.toUpperCase()} #
            {offer.catalog.collectorNumber} · {offer.finish.toLowerCase()}
          </p>
        )}
        <strong>
          {conditionNames[offer.condition] ?? offer.condition} ·{" "}
          {offer.language.toUpperCase()}
        </strong>
        <Link href={`/shop/sellers/${offer.seller.slug}`}>
          <Store size={13} aria-hidden="true" /> {offer.seller.displayName}
        </Link>
      </div>
      <div className="offer-summary__seller">
        <span>
          {offer.seller.ratingCount
            ? `★ ${offer.seller.ratingAverage.toFixed(1)} (${offer.seller.ratingCount})`
            : "New seller"}
        </span>
        <small>
          {offer.seller.countryCode} · ships in {offer.handlingDays} day
          {offer.handlingDays === 1 ? "" : "s"}
        </small>
      </div>
      <div className="offer-summary__price">
        <strong>{money(offer.unitPriceMinor, offer.currency)}</strong>
        <span>
          from {money(offer.shippingFromMinor, offer.currency)} shipping
        </span>
        <small>{money(landed, offer.currency)} estimated landed</small>
      </div>
      <AddOfferToCart
        offer={offer}
        compact={compact}
        attribution={attribution}
      />
      {!compact && <ReportOffer offer={offer} />}
    </article>
  );
}

export function OfferPicker({
  offers,
  title = "Choose printing or seller",
  cardPath,
  groupByPrinting = false,
}: {
  offers: PublicOfferDto[];
  title?: string;
  cardPath?: string;
  groupByPrinting?: boolean;
}) {
  const [sort, setSort] = useState<OfferSort>("landed");
  const [condition, setCondition] =
    useState<OfferConditionFilter>(ALL_OFFER_CONDITIONS);
  const sorted = useMemo(
    () =>
      sortMarketplaceOffers(filterOffersByCondition(offers, condition), sort),
    [condition, offers, sort],
  );
  const printingGroups = useMemo(
    () => (groupByPrinting ? groupOffersByPrinting(sorted) : []),
    [groupByPrinting, sorted],
  );
  const copiesAvailable = sorted.reduce(
    (sum, offer) => sum + offer.availableQuantity,
    0,
  );
  const printingHref = (printingId: string) =>
    cardPath ? `${cardPath}/${encodeURIComponent(printingId)}` : undefined;
  if (!offers.length)
    return (
      <div className="offer-empty">
        <Store aria-hidden="true" />
        <p>
          No live TCGRec seller offers match this{" "}
          {groupByPrinting ? "card" : "printing"}.
        </p>
      </div>
    );
  return (
    <section className="offer-picker" aria-labelledby="offer-picker-heading">
      <header>
        <div>
          <p className="eyebrow">Live marketplace</p>
          <h2 id="offer-picker-heading">{title}</h2>
          <p>
            {condition === ALL_OFFER_CONDITIONS
              ? `${sorted.length} offer${sorted.length === 1 ? "" : "s"}`
              : `${sorted.length} of ${offers.length} offers`}{" "}
            · {copiesAvailable} {copiesAvailable === 1 ? "copy" : "copies"}{" "}
            available
          </p>
        </div>
        <div className="offer-picker__controls">
          <label>
            Condition
            <span>
              <select
                value={condition}
                onChange={(event) =>
                  setCondition(event.target.value as OfferConditionFilter)
                }
              >
                {OFFER_CONDITION_OPTIONS.map((option) => (
                  <option value={option.value} key={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <ChevronDown size={14} />
            </span>
          </label>
          <label>
            Sort offers
            <span>
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value as OfferSort)}
              >
                <option value="landed">Landed price</option>
                <option value="card">Card price</option>
                <option value="rating">Seller rating</option>
                <option value="handling">Handling time</option>
              </select>
              <ChevronDown size={14} />
            </span>
          </label>
        </div>
      </header>
      {sorted.length === 0 ? (
        <div className="offer-empty">
          <Store aria-hidden="true" />
          <p>No live offers match that condition.</p>
        </div>
      ) : groupByPrinting ? (
        <div className="offer-printing-groups">
          {printingGroups.map((group) => {
            const href = printingHref(group.printingId);
            return (
              <section
                className="offer-printing-group"
                aria-labelledby={`printing-${group.printingId}`}
                key={group.printingId}
              >
                <header>
                  <div>
                    <h3 id={`printing-${group.printingId}`}>{group.setName}</h3>
                    <p>
                      {group.setCode.toUpperCase()} #{group.collectorNumber} ·{" "}
                      {group.offers.length} offer
                      {group.offers.length === 1 ? "" : "s"}
                    </p>
                  </div>
                  {href && <Link href={href}>View this printing</Link>}
                </header>
                <div className="offer-list">
                  {group.offers.map((offer) => (
                    <OfferSummary
                      offer={offer}
                      printingHref={href}
                      key={offer.id}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="offer-list">
          {sorted.map((offer) => (
            <OfferSummary
              offer={offer}
              printingHref={printingHref(offer.catalog.providerPrintingId)}
              key={offer.id}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export function BestOfferAction({ offer }: { offer?: PublicOfferDto }) {
  if (!offer)
    return (
      <span className="offer-unavailable">
        No TCGRec seller offer is available.
      </span>
    );
  return (
    <details className="best-offer">
      <summary>
        Add best available <ChevronDown size={14} />
      </summary>
      <div>
        <p>
          <Check size={14} /> Confirm this exact offer before adding
        </p>
        <OfferSummary offer={offer} compact />
      </div>
    </details>
  );
}

export function LiveBestOfferAction({
  printingId,
  gameSlug = "magic-the-gathering",
}: {
  printingId: string;
  gameSlug?: string;
}) {
  const [offer, setOffer] = useState<PublicOfferDto | undefined>();
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const query = new URLSearchParams({
      game: gameSlug,
      printingId,
      sort: "landed",
      limit: "1",
    });
    fetch(`/api/marketplace/offers?${query}`)
      .then((response) => response.json())
      .then((data: { offers?: PublicOfferDto[] }) => setOffer(data.offers?.[0]))
      .catch(() => undefined)
      .finally(() => setLoaded(true));
  }, [gameSlug, printingId]);
  if (!loaded)
    return <span className="offer-unavailable">Checking live offers…</span>;
  return <BestOfferAction offer={offer} />;
}

export function AddRecommendedCardsToCart({
  offers,
}: {
  offers: PublicOfferDto[];
}) {
  const [open, setOpen] = useState(false);
  const groups = useMemo(() => {
    const grouped = new Map<string, PublicOfferDto[]>();
    for (const offer of offers)
      grouped.set(offer.seller.slug, [
        ...(grouped.get(offer.seller.slug) ?? []),
        offer,
      ]);
    return grouped;
  }, [offers]);
  return (
    <div className="recommendation-cart-review">
      <button
        className="button"
        type="button"
        onClick={() => setOpen((value) => !value)}
      >
        Review selected upgrades
      </button>
      {open && (
        <div
          className="recommendation-review"
          role="region"
          aria-label="Review recommendation offers"
        >
          <h3>Review seller shipping groups</h3>
          {[...groups.entries()].map(([seller, group]) => (
            <section key={seller}>
              <h4>{group[0]?.seller.displayName}</h4>
              {group.map((offer) => (
                <OfferSummary offer={offer} compact key={offer.id} />
              ))}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
