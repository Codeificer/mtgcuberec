import { TCG_AD_SLOTS, normalizeTcgImageAd } from "@repo/tcg-config";
import { selectTcgAdAction } from "@/app/actions";
import { PageHeader } from "@/components/page-header";
import { ShopAdBuilder } from "@/components/shop-ad-builder";
import { ShopAdPreview } from "@/components/shop-ad-preview";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata = { title: "Advertising" };

export default async function AdvertisingPage() {
  await requireAdmin("/advertising");
  const slotKeys = TCG_AD_SLOTS.map((slot) => slot.key);
  const [imageAds, placements] = await Promise.all([
    db.adUnit.findMany({
      where: {
        OR: [
          { adType: "custom_image", imageUrl: { not: null } },
          { adType: "shop_cards" },
        ],
      },
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        adType: true,
        imageUrl: true,
        linkUrl: true,
        altText: true,
        creativeData: true,
        isActive: true,
      },
    }),
    db.adPlacement.findMany({
      where: { slotKey: { in: slotKeys }, isActive: true },
      orderBy: [{ position: "asc" }, { id: "asc" }],
      select: { slotKey: true, adUnitId: true },
    }),
  ]);

  return (
    <>
      <PageHeader
        eyebrow="Publishing"
        title="Advertising"
        description="Choose which image ad appears in each registered TCGRec slot. Changes apply to the public site on its next request."
      />
      <section
        className="ad-slot-grid"
        aria-label="TCGRec advertising placements"
      >
        {TCG_AD_SLOTS.map((slot) => {
          const selectedId =
            placements.find((placement) => placement.slotKey === slot.key)
              ?.adUnitId ?? "";
          const selected = imageAds.find((ad) => ad.id === selectedId);
          return (
            <article className="panel ad-slot-card" key={slot.key}>
              <div className="panel__header">
                <div>
                  <p className="eyebrow">Public slot</p>
                  <h2>{slot.label}</h2>
                </div>
                <code>{slot.key}</code>
              </div>
              <p className="panel__description">{slot.description}</p>
              <div className="ad-current">
                <span>Currently displayed</span>
                <strong>{selected?.name ?? "TCGRec Gear house ad"}</strong>
                {selected && !selected.isActive ? (
                  <small>
                    Ad is paused; the house ad is currently serving.
                  </small>
                ) : null}
              </div>
              <form action={selectTcgAdAction} className="settings-form">
                <input type="hidden" name="slotKey" value={slot.key} />
                <label>
                  Ad creative
                  <select name="adUnitId" defaultValue={selectedId}>
                    <option value="">TCGRec Gear house ad (default)</option>
                    {imageAds.map((ad) => (
                      <option value={ad.id} key={ad.id} disabled={!ad.isActive}>
                        {ad.name}
                        {ad.isActive ? "" : " (paused)"}
                      </option>
                    ))}
                  </select>
                  <small>
                    Uploaded images and shop-card ads are eligible. Selecting
                    the default removes the database placement.
                  </small>
                </label>
                <button className="button" type="submit">
                  Save placement
                </button>
              </form>
            </article>
          );
        })}
      </section>
      <section className="panel shop-ad-creator">
        <div className="panel__header">
          <div>
            <p className="eyebrow">New partner creative</p>
            <h2>Create a shop showcase ad</h2>
          </div>
          <span>11 responsive layouts</span>
        </div>
        <p className="panel__description">
          Choose a card or product layout, add the shop&apos;s name, logo,
          message, and destination, then select exact card printings or provide
          product images. The finished creative joins the shared library below
          and can be assigned to any compatible slot.
        </p>
        <ShopAdBuilder />
      </section>
      <section className="panel ad-library">
        <div className="panel__header">
          <div>
            <p className="eyebrow">Available creatives</p>
            <h2>Image ad library</h2>
          </div>
          <span>
            {imageAds.length} ad{imageAds.length === 1 ? "" : "s"}
          </span>
        </div>
        <p className="panel__description">
          This picker uses the shared ad-unit library. Script and raw-HTML ads
          are intentionally excluded from TCGRec.
        </p>
        {imageAds.length ? (
          <div className="ad-library__list">
            {imageAds.map((ad) => (
              <div className="ad-library__entry" key={ad.id}>
                {(() => {
                  const renderable = normalizeTcgImageAd({
                    ...ad,
                    isActive: true,
                  });
                  return renderable?.creative ? (
                    <ShopAdPreview {...renderable.creative} />
                  ) : ad.imageUrl ? (
                    <img
                      className="ad-library__image-preview"
                      src={ad.imageUrl}
                      alt={ad.altText || ""}
                    />
                  ) : (
                    <div className="ad-library__invalid">
                      Creative data is incomplete.
                    </div>
                  );
                })()}
                <div className="ad-library__item">
                  <div>
                    <strong>{ad.name}</strong>
                    <span>{ad.altText || "No alternate text"}</span>
                  </div>
                  <div>
                    <code>
                      {ad.adType === "shop_cards"
                        ? "Structured shop card ad"
                        : ad.imageUrl}
                    </code>
                    {ad.linkUrl ? (
                      <small>Links to {ad.linkUrl}</small>
                    ) : (
                      <small>No click-through link</small>
                    )}
                  </div>
                  <span
                    className={`status-pill ${ad.isActive ? "status-pill--active" : ""}`}
                  >
                    {ad.isActive ? "Active" : "Paused"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            No image ad units are available yet. The built-in TCGRec Gear ad
            remains active.
          </div>
        )}
      </section>
    </>
  );
}
