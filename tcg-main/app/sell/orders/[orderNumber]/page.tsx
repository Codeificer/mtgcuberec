import { notFound } from "next/navigation";
import { SellerOrders, SellNav } from "@/components/seller-workspace";
import { requireSellerPage, sellerShipFromAddress } from "@/lib/seller-data";

export const dynamic = "force-dynamic";
export default async function SellerOrderDetail({
  params,
}: {
  params: { orderNumber: string };
}) {
  const { actor, client, state } = await requireSellerPage(
    `/sell/orders/${params.orderNumber}`,
  );
  const [data, caseData] = await Promise.all([
    client
      .orders<any>(actor, new URLSearchParams({ role: "seller", limit: "100" }))
      .catch(() => ({ orders: [] })),
    client
      .cases<any>(actor, new URLSearchParams({ role: "seller", limit: "100" }))
      .catch(() => ({ cases: [] })),
  ]);
  const order = data.orders.find(
    (item: any) => item.order_number === params.orderNumber,
  );
  if (!order) notFound();
  return (
    <>
      <section className="page-hero">
        <div className="shell">
          <p className="eyebrow eyebrow--mint">Seller order</p>
          <h1>{order.order_number}</h1>
        </div>
      </section>
      <section className="content-section content-section--tint">
        <div className="shell">
          <SellNav />
          <SellerOrders
            orders={[order]}
            cases={caseData.cases}
            defaultShipFromAddress={sellerShipFromAddress(state.seller)}
          />
        </div>
      </section>
    </>
  );
}
