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
  marketplacePages,
  marketplaceQueueState,
  type MarketplaceSearchParams,
} from "@/lib/marketplace-admin";
import {
  adminMarketplaceActor,
  adminMarketplaceClient,
} from "@/lib/marketplace";

export const metadata = { title: "Marketplace sellers" };
export const dynamic = "force-dynamic";

const statuses = [
  "ALL",
  "PENDING",
  "ACTIVE",
  "PAUSED",
  "SUSPENDED",
  "CLOSED",
] as const;
type Seller = {
  id: string;
  display_name: string;
  slug: string;
  user_id: string;
  customer_service_email: string;
  status: string;
  payout_onboarding_status: string;
  rating_average: number;
  rating_count: number;
  updated_at: string;
};
type Result = { items: Seller[]; count: number; unavailable?: boolean };

export default async function SellersPage({
  searchParams,
}: {
  searchParams: MarketplaceSearchParams;
}) {
  const actor = await requireMarketplaceCapability(
    "VIEW_MARKETPLACE",
    "/marketplace/sellers",
  );
  const state = marketplaceQueueState(searchParams, statuses);
  const result = await adminMarketplaceClient()
    .admin<Result>(adminMarketplaceActor(actor), "sellers", state.params)
    .catch(() => ({ items: [], count: 0, unavailable: true }));
  const canManage = canUseCapability(
    moderationActor(actor),
    "TCGREC",
    "SUSPEND_SELLERS",
  );

  return (
    <>
      <PageHeader
        eyebrow="Marketplace · Accounts"
        title="Sellers"
        description="Search and manage seller accounts independently from their listings, orders, and payouts."
      />
      <section className="panel">
        <MarketplaceFilters
          action="/marketplace/sellers"
          query={state.query}
          status={state.status}
          statuses={statuses}
          placeholder="Name, email, seller slug, user ID, or seller ID"
        />
        <QueueMeta
          count={result.count}
          label="seller"
          unavailable={result.unavailable}
        />
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Seller</th>
                <th>Status</th>
                <th>Payout setup</th>
                <th>Rating</th>
                <th>Updated</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {result.items.map((seller) => (
                <tr key={seller.id}>
                  <td>
                    <strong>{seller.display_name}</strong>
                    <small className="block-id">
                      {seller.slug} · {seller.customer_service_email}
                    </small>
                  </td>
                  <td>
                    <StatusPill value={seller.status} />
                  </td>
                  <td>
                    <StatusPill value={seller.payout_onboarding_status} />
                  </td>
                  <td>
                    {Number(seller.rating_average).toFixed(1)}{" "}
                    <small className="muted-inline">
                      ({seller.rating_count})
                    </small>
                  </td>
                  <td>{formatDate(seller.updated_at)}</td>
                  <td>
                    {canManage && (
                      <MarketplaceAction
                        resource="sellers"
                        id={seller.id}
                        action={
                          seller.status === "SUSPENDED" ? "activate" : "suspend"
                        }
                        label={
                          seller.status === "SUSPENDED" ? "Activate" : "Suspend"
                        }
                        danger={seller.status !== "SUSPENDED"}
                      />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!result.items.length && !result.unavailable && (
          <QueueEmpty>No sellers match these filters.</QueueEmpty>
        )}
        <Pagination
          page={state.page}
          pages={marketplacePages(result.count)}
          path="/marketplace/sellers"
          params={{ q: state.query, status: state.status }}
        />
      </section>
    </>
  );
}
