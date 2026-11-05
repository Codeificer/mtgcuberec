import { TCG_SHOP_AD_TEMPLATES } from "@repo/tcg-config";
import type { TcgShopAdItem, TcgShopAdTemplateKey } from "@repo/tcg-config";

type ShopAdPreviewProps = {
  template: TcgShopAdTemplateKey;
  shopName: string;
  logoUrl: string;
  headline: string;
  items: TcgShopAdItem[];
};

export function ShopAdPreview({
  template,
  shopName,
  logoUrl,
  headline,
  items,
}: ShopAdPreviewProps) {
  const templateDefinition = TCG_SHOP_AD_TEMPLATES.find(
    (candidate) => candidate.key === template,
  );
  const slotCount = templateDefinition?.maxItems ?? 1;
  const mediaKind = templateDefinition?.mediaKind ?? "cards";
  return (
    <div
      className={`shop-ad-preview shop-ad-preview--${template} shop-ad-preview--${mediaKind}`}
    >
      <div className="shop-ad-preview__copy">
        <span className="shop-ad-preview__shop">
          {logoUrl ? <img src={logoUrl} alt="" /> : <i aria-hidden="true">S</i>}
          <strong>{shopName || "Your shop"}</strong>
        </span>
        <b>{headline || "Put a featured message here."}</b>
        <small>Shop featured {mediaKind} →</small>
      </div>
      <div
        className="shop-ad-preview__cards"
        aria-label={`Selected ${mediaKind} slots`}
      >
        {Array.from({ length: slotCount }, (_, index) => {
          const item = items[index];
          return item ? (
            <img src={item.imageUrl} alt={item.name} key={item.id} />
          ) : (
            <span className="shop-ad-preview__empty" key={index}>
              <em>{index + 1}</em>
              {mediaKind === "cards" ? "Card" : "Product"} slot
            </span>
          );
        })}
      </div>
    </div>
  );
}
