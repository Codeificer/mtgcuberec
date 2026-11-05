import Link from "next/link";
import { ListingsTable, SellNav } from "@/components/seller-workspace";
import { requireSellerPage } from "@/lib/seller-data";

export const metadata = { title: "Seller listings" };
export const dynamic = "force-dynamic";

export default async function SellerListingsPage({
  searchParams,
}: {
  searchParams: { status?: string };
}) {
  const { actor, client, state } = await requireSellerPage("/sell/listings");
  if (!state.seller)
    return (
      <main className="shell content-section">
        <Link href="/sell">Create a seller profile</Link>
      </main>
    );
  const query = new URLSearchParams({ limit: "50" });
  if (searchParams.status) query.set("status", searchParams.status);
  const data = await client
    .offers<any>(actor, query)
    .catch(() => ({ offers: [], count: 0 }));
  return (
    <>
      <section className="page-hero">
        <div className="shell">
          <p className="eyebrow eyebrow--mint">Seller workspace</p>
          <h1>Listings</h1>
          <p>
            Price, publish, pause, and remove offers without changing their
            source lists.
          </p>
        </div>
      </section>
      <section className="content-section content-section--tint">
        <div className="shell">
          <SellNav />
          <nav className="gear-filters" aria-label="Listing states">
            {[
              "ALL",
              "DRAFT",
              "ACTIVE",
              "PAUSED",
              "SOLD_OUT",
              "MODERATION_HOLD",
              "REMOVED",
            ].map((status) => (
              <Link
                href={
                  status === "ALL"
                    ? "/sell/listings"
                    : `/sell/listings?status=${status}`
                }
                key={status}
              >
                {status.replaceAll("_", " ")}
              </Link>
            ))}
          </nav>
          <ListingsTable offers={data.offers} />
        </div>
      </section>
    </>
  );
}
