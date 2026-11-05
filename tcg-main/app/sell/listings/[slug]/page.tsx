import { notFound } from "next/navigation";
import { ListingsTable, SellNav } from "@/components/seller-workspace";
import { ListingPhotoManager } from "@/components/listing-photo-manager";
import { requireSellerPage } from "@/lib/seller-data";

export const dynamic = "force-dynamic";
export default async function ListingDetailPage({
  params,
}: {
  params: { slug: string };
}) {
  const { actor, client } = await requireSellerPage(
    `/sell/listings/${params.slug}`,
  );
  const data = await client
    .offers<any>(actor, new URLSearchParams({ limit: "100" }))
    .catch(() => ({ offers: [] }));
  const offer = data.offers.find((item: any) => item.slug === params.slug);
  if (!offer) notFound();
  const cardName =
    offer.inventory?.card_name ?? offer.catalog_snapshot?.cardName ?? "Item";
  const isAccessory = offer.inventory?.item_type === "ACCESSORY";
  const catalogImageUrl =
    offer.inventory?.image_url ?? offer.catalog_snapshot?.imageUrl ?? null;
  return (
    <>
      <section className="page-hero">
        <div className="shell">
          <p className="eyebrow eyebrow--mint">Listing details</p>
          <h1>{cardName}</h1>
          <p>{offer.slug}</p>
        </div>
      </section>
      <section className="content-section content-section--tint">
        <div className="shell">
          <SellNav />
          <ListingPhotoManager
            inventoryId={offer.inventory.id}
            cardName={cardName}
            catalogImageUrl={catalogImageUrl}
            initialPhotoUrls={offer.inventory.photo_urls}
            initialVersion={Number(offer.inventory.version)}
          />
          <ListingsTable offers={[offer]} />
          <section className="info-card">
            <h2>
              {isAccessory
                ? "Immutable item snapshot"
                : "Immutable printing snapshot"}
            </h2>
            <p>
              {isAccessory
                ? "The item description and category captured when this offer was created."
                : "The exact catalog printing captured when this offer was created."}
            </p>
            <pre>{JSON.stringify(offer.catalog_snapshot, null, 2)}</pre>
          </section>
        </div>
      </section>
    </>
  );
}
