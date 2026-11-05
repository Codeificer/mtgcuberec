"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Check,
  Image as ImageIcon,
  PackageCheck,
  Share2,
  Truck,
} from "lucide-react";
import type { PublicOfferDto } from "@repo/marketplace-contracts";
import { AddOfferToCart, ReportOffer } from "@/components/marketplace-offers";
import { GearArt } from "@/components/gear-art";
import { cardPrintingPath } from "@/lib/game-routes";

const conditionNames: Record<string, string> = {
  NEAR_MINT: "Near mint",
  LIGHTLY_PLAYED: "Lightly played",
  MODERATELY_PLAYED: "Moderately played",
  HEAVILY_PLAYED: "Heavily played",
  DAMAGED: "Damaged",
};

const finishNames: Record<string, string> = {
  NONFOIL: "Nonfoil",
  FOIL: "Foil",
  ETCHED: "Etched",
};

function money(minor: number, currency: string) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
  }).format(minor / 100);
}

export function ShareStorefrontButton({ sellerName }: { sellerName: string }) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const shareData = {
      title: `${sellerName} on TCGRec`,
      text: `Shop ${sellerName}'s live cards and hobby accessories on TCGRec.`,
      url: window.location.href,
    };

    try {
      if (navigator.share) await navigator.share(shareData);
      else {
        await navigator.clipboard.writeText(window.location.href);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2500);
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
  }

  return (
    <button
      className="button button--outline seller-storefront-share"
      type="button"
      onClick={share}
    >
      {copied ? (
        <Check size={16} aria-hidden="true" />
      ) : (
        <Share2 size={16} aria-hidden="true" />
      )}
      {copied ? "Link copied" : "Share this shop"}
    </button>
  );
}

export function SellerOfferCard({ offer }: { offer: PublicOfferDto }) {
  const isAccessory = offer.itemType === "ACCESSORY";
  const detailsHref = isAccessory
    ? null
    : cardPrintingPath(
        { slug: offer.catalog.gameSlug },
        offer.catalog.cardName,
        offer.catalog.providerPrintingId,
      );
  const landed = offer.unitPriceMinor + offer.shippingFromMinor;
  const artwork = offer.catalog.imageUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={offer.catalog.imageUrl}
      alt={
        isAccessory ? offer.catalog.cardName : `${offer.catalog.cardName} card`
      }
      loading="lazy"
    />
  ) : isAccessory ? (
    <GearArt category={offer.accessoryCategory} />
  ) : (
    <ImageIcon aria-hidden="true" />
  );

  return (
    <article className="seller-product-card">
      {detailsHref ? (
        <Link
          className="seller-product-card__image"
          href={detailsHref}
          aria-label={`View ${offer.catalog.cardName} printing details`}
        >
          {artwork}
          <span>{conditionNames[offer.condition] ?? offer.condition}</span>
        </Link>
      ) : (
        <div className="seller-product-card__image">
          {artwork}
          <span>{conditionNames[offer.condition] ?? offer.condition}</span>
        </div>
      )}

      <div className="seller-product-card__body">
        <div className="seller-product-card__badges">
          {isAccessory ? (
            <span>Accessory</span>
          ) : (
            <>
              <span>{finishNames[offer.finish] ?? offer.finish}</span>
              <span>{offer.language.toUpperCase()}</span>
            </>
          )}
          {offer.availableQuantity <= 3 && (
            <span className="seller-product-card__stock">
              {offer.availableQuantity} left
            </span>
          )}
        </div>

        <p className="seller-product-card__set">
          {isAccessory ? (
            offer.catalog.setName
          ) : (
            <>
              {offer.catalog.setName} · {offer.catalog.setCode.toUpperCase()} #
              {offer.catalog.collectorNumber}
            </>
          )}
        </p>
        <h3>
          {detailsHref ? (
            <Link href={detailsHref}>{offer.catalog.cardName}</Link>
          ) : (
            offer.catalog.cardName
          )}
        </h3>
        {isAccessory && offer.description && (
          <p className="seller-product-card__notes">{offer.description}</p>
        )}
        {offer.conditionNotes && (
          <p className="seller-product-card__notes">{offer.conditionNotes}</p>
        )}

        <div className="seller-product-card__price">
          <div>
            <span>{isAccessory ? "Item price" : "Card price"}</span>
            <strong>{money(offer.unitPriceMinor, offer.currency)}</strong>
          </div>
          <div>
            <span>Estimated total</span>
            <strong>{money(landed, offer.currency)}</strong>
          </div>
        </div>

        <ul className="seller-product-card__fulfillment">
          <li>
            <Truck size={14} aria-hidden="true" /> From{" "}
            {money(offer.shippingFromMinor, offer.currency)} shipping
          </li>
          <li>
            <PackageCheck size={14} aria-hidden="true" /> Ships in{" "}
            {offer.handlingDays} day{offer.handlingDays === 1 ? "" : "s"}
            {offer.trackedShippingAvailable ? " · tracking available" : ""}
          </li>
        </ul>

        <div className="seller-product-card__actions">
          <AddOfferToCart offer={offer} compact />
          {detailsHref && (
            <Link className="text-button" href={detailsHref}>
              Printing details
            </Link>
          )}
        </div>
        <ReportOffer offer={offer} />
      </div>
    </article>
  );
}
