import Link from "next/link";
import { SellNav } from "@/components/seller-workspace";
import { SellerOperationsConsole } from "@/components/seller-operations-console";
import { requireSellerPage } from "@/lib/seller-data";

export const metadata = { title: "Seller operations" };
export const dynamic = "force-dynamic";

export default async function SellerOperationsPage() {
  const { actor, client, state } = await requireSellerPage("/sell/operations");
  if (!state.seller)
    return (
      <main className="shell content-section">
        <Link href="/sell">Create a seller profile</Link>
      </main>
    );
  const tools = await client.sellerTools<any>(actor).catch(() => ({
    seller: state.seller,
    inventory: [],
    orders: [],
    tax: {
      grossMinor: 0,
      feesMinor: 0,
      refundsMinor: 0,
      payoutsMinor: 0,
      netMinor: 0,
      orderCount: 0,
    },
  }));
  return (
    <>
      <section className="page-hero">
        <div className="shell">
          <p className="eyebrow eyebrow--mint">Seller operations</p>
          <h1>Price, label, fulfill, and reconcile.</h1>
          <p>
            Run the back office from one place without disconnecting inventory
            from live listings and orders.
          </p>
        </div>
      </section>
      <section className="content-section content-section--tint">
        <div className="shell">
          <SellNav />
          <SellerOperationsConsole initial={tools} />
        </div>
      </section>
    </>
  );
}
