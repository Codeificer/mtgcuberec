import { redirect } from "next/navigation";
import { BuyerMarketplaceOrders } from "@/components/seller-workspace";
import {
  getMarketplaceIdentity,
  marketplaceActor,
  marketplaceClient,
} from "@/lib/marketplace-server";

export const metadata = { title: "Marketplace orders" };
export const dynamic = "force-dynamic";

export default async function MarketplaceOrdersPage() {
  const identity = await getMarketplaceIdentity();
  if (!identity) redirect("/auth/signin?returnTo=/orders");
  const actor = marketplaceActor(identity);
  const [data, caseData] = await Promise.all([
    marketplaceClient()
      .orders<any>(actor, new URLSearchParams({ role: "buyer", limit: "50" }))
      .catch(() => ({ orders: [] })),
    marketplaceClient()
      .cases<any>(actor, new URLSearchParams({ role: "buyer", limit: "50" }))
      .catch(() => ({ cases: [] })),
  ]);
  return (
    <>
      <section className="page-hero">
        <div className="shell">
          <p className="eyebrow eyebrow--mint">Your purchases</p>
          <h1>Marketplace orders</h1>
          <p>
            Track seller shipments, confirm receipt, leave verified feedback, or
            attach an unpacking video and request order help. Feedback is tied
            to completed purchases so seller ratings stay trustworthy.
          </p>
        </div>
      </section>
      <section className="content-section content-section--tint">
        <div className="shell">
          <BuyerMarketplaceOrders orders={data.orders} cases={caseData.cases} />
        </div>
      </section>
    </>
  );
}
