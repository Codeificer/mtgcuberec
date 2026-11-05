import { canUseCapability } from "@repo/moderation-policy";
import {
  MarketplaceAction,
  MarketplaceFilters,
  QueueEmpty,
  QueueMeta,
} from "@/components/marketplace-queue";
import { PageHeader } from "@/components/page-header";
import { Pagination } from "@/components/pagination";
import { StatusPill } from "@/components/status-pill";
import { moderationActor, requireMarketplaceCapability } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import {
  formatMarketplaceMoney,
  marketplacePages,
  marketplaceQueueState,
  type MarketplaceSearchParams,
} from "@/lib/marketplace-admin";
import {
  adminMarketplaceActor,
  adminMarketplaceClient,
} from "@/lib/marketplace";

export const metadata = { title: "Marketplace orders" };
export const dynamic = "force-dynamic";

const statuses = [
  "ALL",
  "PENDING",
  "PAID",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
  "DISPUTED",
  "CANCELLED",
  "REFUNDED",
] as const;
type Order = {
  id: string;
  order_number: string;
  marketplace_order_id: string;
  seller_id: string;
  state: string;
  total_minor: number;
  currency?: string;
  shipping_service: string;
  carrier?: string | null;
  tracking_number?: string | null;
  shipped_at?: string | null;
  packingVideo?: {
    url: string;
    created_at: string;
    share_with_buyer: boolean;
  } | null;
  updated_at: string;
};
type Result = { items: Order[]; count: number; unavailable?: boolean };

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: MarketplaceSearchParams;
}) {
  const actor = await requireMarketplaceCapability(
    "VIEW_MARKETPLACE",
    "/marketplace/orders",
  );
  const state = marketplaceQueueState(searchParams, statuses);
  const result = await adminMarketplaceClient()
    .admin<Result>(adminMarketplaceActor(actor), "orders", state.params)
    .catch(() => ({ items: [], count: 0, unavailable: true }));
  const canManage = canUseCapability(
    moderationActor(actor),
    "TCGREC",
    "RESOLVE_ORDERS",
  );

  return (
    <>
      <PageHeader
        eyebrow="Marketplace · Sales"
        title="Orders"
        description="Investigate seller-order fulfillment and customer exceptions from a sales-focused workspace."
      />
      <section className="panel">
        <MarketplaceFilters
          action="/marketplace/orders"
          query={state.query}
          status={state.status}
          statuses={statuses}
          placeholder="Order number, tracking number, seller ID, or order ID"
        />
        <QueueMeta
          count={result.count}
          label="order"
          unavailable={result.unavailable}
        />
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Order</th>
                <th>Seller</th>
                <th>State</th>
                <th>Fulfillment</th>
                <th>Total</th>
                <th>Updated</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {result.items.map((order) => (
                <tr key={order.id}>
                  <td>
                    <strong>{order.order_number}</strong>
                    <small className="block-id">{order.id}</small>
                  </td>
                  <td>
                    <span className="block-id">{order.seller_id}</span>
                  </td>
                  <td>
                    <StatusPill value={order.state} />
                  </td>
                  <td>
                    {order.tracking_number ? (
                      <>
                        <strong>
                          {order.carrier ?? order.shipping_service}
                        </strong>
                        <small className="block-id">
                          {order.tracking_number}
                        </small>
                      </>
                    ) : (
                      order.shipping_service
                    )}
                    {order.packingVideo && (
                      <small>
                        <a
                          href={order.packingVideo.url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Review packing evidence
                        </a>
                        {order.packingVideo.share_with_buyer
                          ? " · shared with buyer"
                          : " · private"}
                      </small>
                    )}
                  </td>
                  <td>
                    {formatMarketplaceMoney(
                      order.total_minor,
                      order.currency ?? "USD",
                    )}
                  </td>
                  <td>{formatDate(order.updated_at)}</td>
                  <td>
                    {canManage && (
                      <div className="marketplace-action-stack">
                        {order.state === "DISPUTED" && (
                          <MarketplaceAction
                            resource="orders"
                            id={order.id}
                            action="resolve"
                            label="Resume"
                          />
                        )}
                        <MarketplaceAction
                          resource="orders"
                          id={order.id}
                          action={order.shipped_at ? "refund" : "cancel"}
                          label={order.shipped_at ? "Refund" : "Cancel"}
                          danger
                        />
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!result.items.length && !result.unavailable && (
          <QueueEmpty>No orders match these filters.</QueueEmpty>
        )}
        <Pagination
          page={state.page}
          pages={marketplacePages(result.count)}
          path="/marketplace/orders"
          params={{ q: state.query, status: state.status }}
        />
      </section>
    </>
  );
}
