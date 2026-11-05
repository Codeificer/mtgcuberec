import Link from "next/link";
import { InventoryTable, SellNav } from "@/components/seller-workspace";
import SellerInventorySearch, {
  type SellerInventorySearchParams,
} from "@/components/seller-inventory-search";
import { requireSellerPage } from "@/lib/seller-data";

export const metadata = { title: "Sale inventory" };
export const dynamic = "force-dynamic";

export default async function SaleInventoryPage({
  searchParams,
}: {
  searchParams: SellerInventorySearchParams;
}) {
  const { actor, client, state } = await requireSellerPage("/sell/inventory");
  if (!state.seller)
    return (
      <main className="shell content-section">
        <p>Create a seller profile first.</p>
        <Link className="button" href="/sell">
          Start selling
        </Link>
      </main>
    );
  const data = await client
    .inventory<any>(actor, new URLSearchParams({ limit: "50" }))
    .catch(() => ({ items: [], count: 0 }));
  return (
    <>
      <section className="page-hero">
        <div className="shell">
          <p className="eyebrow eyebrow--mint">Seller workspace</p>
          <h1>Sale inventory</h1>
          <p>
            {data.count} inventory row{data.count === 1 ? "" : "s"} across exact
            card printings and hobby accessories.
          </p>
        </div>
      </section>
      <section className="content-section content-section--tint">
        <div className="shell">
          <SellNav />
          <SellerInventorySearch
            basePath="/sell/inventory"
            searchParams={searchParams}
          />
          <div className="section-heading seller-owned-inventory-heading">
            <div>
              <p className="eyebrow">Owned items selected for sale</p>
              <h2>Inventory and listing status</h2>
            </div>
            <div className="seller-quick-actions">
              <Link
                className="button button--outline button--small"
                href="/sell/inventory/add/accessory"
              >
                Add accessory
              </Link>
              <Link
                className="button button--outline button--small"
                href="/sell/import"
              >
                Import cards
              </Link>
            </div>
          </div>
          <InventoryTable
            items={data.items}
            shippingProfileId={state.shippingProfiles[0]?.id}
          />
        </div>
      </section>
    </>
  );
}
