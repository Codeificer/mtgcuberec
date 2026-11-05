import Link from "next/link";
import { PackageCheck, Truck } from "lucide-react";
import { SellerOrders, SellNav } from "@/components/seller-workspace";
import { requireSellerPage, sellerShipFromAddress } from "@/lib/seller-data";
import { fulfillmentChecklist } from "@/lib/seller-program";

export const metadata = { title: "Seller orders" };
export const dynamic = "force-dynamic";

export default async function SellerOrdersPage() {
  const { actor, client, state } = await requireSellerPage("/sell/orders");
  if (!state.seller)
    return (
      <main className="shell content-section">
        <Link href="/sell">Create a seller profile</Link>
      </main>
    );
  const [data, caseData] = await Promise.all([
    client
      .orders<any>(actor, new URLSearchParams({ role: "seller", limit: "50" }))
      .catch(() => ({ orders: [], count: 0 })),
    client
      .cases<any>(actor, new URLSearchParams({ role: "seller", limit: "50" }))
      .catch(() => ({ cases: [], count: 0 })),
  ]);
  return (
    <>
      <section className="page-hero">
        <div className="shell">
          <p className="eyebrow eyebrow--mint">Fulfillment</p>
          <h1>Seller orders</h1>
          <p>
            Compare carrier rates, buy and print postage, record tracking, and
            keep optional packing-video evidence with each order. Sandbox orders
            never trigger a real payout, but configured label purchases use the
            shipping provider account.
          </p>
        </div>
      </section>
      <section className="content-section content-section--tint">
        <div className="shell">
          <SellNav />
          <aside className="seller-order-readiness">
            <div>
              <PackageCheck />
              <span>
                <strong>Pack accurately</strong>
                <small>
                  Verify printing, finish, language, condition, and quantity
                  before sealing.
                </small>
              </span>
            </div>
            <div>
              <Truck />
              <span>
                <strong>Buy a label or record tracking</strong>
                <small>
                  Protect cards from bending and moisture, meet the handling
                  window, and retain the acceptance receipt.
                </small>
              </span>
            </div>
            <details>
              <summary>Six-step fulfillment checklist</summary>
              <ol>
                {fulfillmentChecklist.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ol>
              <Link href="/sell/guide#fulfillment">
                Open the complete seller guide
              </Link>
            </details>
          </aside>
          <SellerOrders
            orders={data.orders}
            cases={caseData.cases}
            defaultShipFromAddress={sellerShipFromAddress(state.seller)}
          />
        </div>
      </section>
    </>
  );
}
