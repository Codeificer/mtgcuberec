import Link from "next/link";
import { CouponManager, SellNav } from "@/components/seller-workspace";
import { requireSellerPage } from "@/lib/seller-data";

export const metadata = { title: "Seller coupons" };
export const dynamic = "force-dynamic";

export default async function SellerCouponsPage() {
  const { actor, client, state } = await requireSellerPage("/sell/coupons");
  if (!state.seller)
    return (
      <main className="shell content-section">
        <Link href="/sell">Create a seller profile</Link>
      </main>
    );
  const [couponData, offerData] = await Promise.all([
    client
      .coupons<{ coupons: Array<Record<string, any>> }>(actor)
      .catch(() => ({ coupons: [] })),
    client
      .offers<{ offers: Array<Record<string, any>> }>(
        actor,
        new URLSearchParams({ limit: "50" }),
      )
      .catch(() => ({ offers: [] })),
  ]);
  return (
    <>
      <section className="page-hero">
        <div className="shell">
          <p className="eyebrow eyebrow--mint">Seller workspace</p>
          <h1>Coupons</h1>
          <p>
            Offer a shop-wide promotion or limit a code to selected card and
            accessory listings.
          </p>
        </div>
      </section>
      <section className="content-section content-section--tint">
        <div className="shell">
          <SellNav />
          <CouponManager
            coupons={couponData.coupons}
            offers={offerData.offers}
          />
        </div>
      </section>
    </>
  );
}
