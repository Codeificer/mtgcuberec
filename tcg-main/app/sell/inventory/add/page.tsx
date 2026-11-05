import Link from "next/link";
import { SellNav } from "@/components/seller-workspace";
import SellerInventorySearch, {
  type SellerInventorySearchParams,
} from "@/components/seller-inventory-search";
import { requireSellerPage } from "@/lib/seller-data";

export const metadata = { title: "Add sale inventory" };
export const dynamic = "force-dynamic";

export default async function AddInventoryPage({
  searchParams,
}: {
  searchParams: SellerInventorySearchParams;
}) {
  const { state } = await requireSellerPage("/sell/inventory/add");
  if (!state.seller)
    return (
      <main className="shell content-section">
        <Link href="/sell">Create a seller profile</Link>
      </main>
    );
  return (
    <>
      <section className="page-hero">
        <div className="shell">
          <p className="eyebrow eyebrow--mint">Exact printing inventory</p>
          <h1>Add cards for sale</h1>
          <p>
            Search the authoritative Magic catalog by name or printing details,
            then record the physical copy you own.
          </p>
        </div>
      </section>
      <section className="content-section content-section--tint">
        <div className="shell">
          <SellNav />
          <div className="seller-context-note">
            <strong>Adding a non-card hobby item?</strong>{" "}
            <Link href="/sell/inventory/add/accessory">
              Add an accessory by category
            </Link>
            . For cards, inspect the front, back, edges, corners, and surface
            under good light before choosing a condition.{" "}
            <Link href="/sell/guide#condition">Open the condition guide</Link>.
          </div>
          <SellerInventorySearch
            basePath="/sell/inventory/add"
            searchParams={searchParams}
          />
        </div>
      </section>
    </>
  );
}
