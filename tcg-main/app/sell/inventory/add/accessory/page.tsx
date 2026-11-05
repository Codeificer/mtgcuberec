import Link from "next/link";
import {
  AccessoryInventoryAddForm,
  SellNav,
} from "@/components/seller-workspace";
import { requireSellerPage } from "@/lib/seller-data";

export const metadata = { title: "Add an accessory" };
export const dynamic = "force-dynamic";

export default async function AddAccessoryInventoryPage() {
  const { state } = await requireSellerPage("/sell/inventory/add/accessory");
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
          <p className="eyebrow eyebrow--mint">Accessory inventory</p>
          <h1>Add a hobby item for sale</h1>
          <p>
            List playmats, sleeves, deck boxes, counters, binders, protective
            pages, or dice that you physically own.
          </p>
        </div>
      </section>
      <section className="content-section content-section--tint">
        <div className="shell">
          <SellNav />
          <div className="seller-context-note">
            <strong>Adding a card instead?</strong> Use the authoritative
            catalog so buyers receive the exact printing.{" "}
            <Link href="/sell/inventory/add">Search cards</Link>.
          </div>
          <AccessoryInventoryAddForm />
        </div>
      </section>
    </>
  );
}
