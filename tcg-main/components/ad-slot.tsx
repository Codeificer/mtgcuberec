import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { TCG_SHOP_AD_TEMPLATES } from "@repo/tcg-config";
import type { TcgImageAd } from "@repo/tcg-config";

interface AdSlotProps {
  children: React.ReactNode;
  placement: string;
}

export function AdSlot({ children, placement }: AdSlotProps) {
  return (
    <aside
      className="ad-slot"
      aria-label="Advertisement"
      data-ad-slot={placement}
    >
      <span className="ad-slot__label">Advertisement</span>
      {children}
    </aside>
  );
}

export function GearHouseAd() {
  return (
    <AdSlot placement="tcgrec_homepage_banner">
      <Link
        className="house-ad"
        href="/shop"
        aria-label="Shop TCGRec card sleeves, deck boxes, playmats, and accessories"
      >
        <Image
          className="house-ad__image"
          src="/ads/tcgrec-gear-house-ad.webp"
          alt=""
          fill
          sizes="(max-width: 560px) calc(100vw - 28px), (max-width: 860px) calc(100vw - 36px), min(1440px, calc(100vw - 64px))"
        />
        <span className="house-ad__content">
          <span className="house-ad__brand">TCGRec Gear</span>
          <strong>
            Protect the deck
            <br />
            you perfected.
          </strong>
          <span className="house-ad__copy">
            Sleeves, deck boxes, playmats, and table essentials for every game
            you play.
          </span>
          <span className="house-ad__cta">
            Shop accessories <ArrowRight aria-hidden="true" />
          </span>
        </span>
      </Link>
    </AdSlot>
  );
}

function SelectedImageAd({ ad }: { ad: TcgImageAd }) {
  const creative = ad.creative;
  const template = creative
    ? TCG_SHOP_AD_TEMPLATES.find(
        (candidate) => candidate.key === creative.template,
      )
    : null;
  const mediaKind = template?.mediaKind ?? "cards";
  const content = creative ? (
    <span
      className={`shop-card-ad shop-card-ad--${creative.template} shop-card-ad--${mediaKind}`}
      aria-hidden="true"
    >
      <span className="shop-card-ad__copy">
        <span className="shop-card-ad__brand">
          <img src={creative.logoUrl} alt="" />
          <b>{creative.shopName}</b>
        </span>
        <strong>{creative.headline}</strong>
        <span className="shop-card-ad__cta">
          Shop featured {mediaKind} <ArrowRight />
        </span>
      </span>
      <span className="shop-card-ad__cards">
        {creative.items.map((item) => (
          <img src={item.imageUrl} alt="" key={item.id} />
        ))}
      </span>
    </span>
  ) : (
    <img
      className="selected-image-ad__image"
      src={ad.imageUrl}
      alt={ad.altText}
    />
  );
  if (!ad.linkUrl) return <div className="selected-image-ad">{content}</div>;
  const external = ad.linkUrl.startsWith("https://");
  return (
    <a
      className="selected-image-ad"
      href={ad.linkUrl}
      aria-label={ad.altText}
      {...(external
        ? { target: "_blank", rel: "noopener noreferrer sponsored" }
        : { rel: "sponsored" })}
    >
      {content}
    </a>
  );
}

export function HomepageBannerAd({ ad }: { ad: TcgImageAd | null }) {
  if (!ad) return <GearHouseAd />;
  return (
    <AdSlot placement="tcgrec_homepage_banner">
      <SelectedImageAd ad={ad} />
    </AdSlot>
  );
}
