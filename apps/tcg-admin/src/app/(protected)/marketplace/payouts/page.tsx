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

export const metadata = { title: "Marketplace payouts" };
export const dynamic = "force-dynamic";

const statuses = [
  "ALL",
  "PENDING",
  "HELD",
  "READY",
  "PAID",
  "FAILED",
  "REVERSED",
] as const;
type Payout = {
  id: string;
  seller_order_id: string;
  seller_id: string;
  state: string;
  gross_minor: number;
  platform_fee_minor: number;
  net_minor: number;
  currency: string;
  provider_transfer_reference?: string | null;
  eligible_at?: string | null;
  updated_at: string;
};
type Result = { items: Payout[]; count: number; unavailable?: boolean };

export default async function PayoutsPage({
  searchParams,
}: {
  searchParams: MarketplaceSearchParams;
}) {
  const actor = await requireMarketplaceCapability(
    "VIEW_MARKETPLACE",
    "/marketplace/payouts",
  );
  const state = marketplaceQueueState(searchParams, statuses);
  const result = await adminMarketplaceClient()
    .admin<Result>(adminMarketplaceActor(actor), "payouts", state.params)
    .catch(() => ({ items: [], count: 0, unavailable: true }));
  const canManage = canUseCapability(
    moderationActor(actor),
    "TCGREC",
    "MANAGE_PAYOUTS",
  );

  return (
    <>
      <PageHeader
        eyebrow="Marketplace · Finance"
        title="Payouts"
        description="Keep financial review separate from customer-order handling, with a focused queue for held and failed seller payouts."
      />
      <section className="panel">
        <MarketplaceFilters
          action="/marketplace/payouts"
          query={state.query}
          status={state.status}
          statuses={statuses}
          placeholder="Seller order, seller ID, transfer reference, or payout ID"
        />
        <QueueMeta
          count={result.count}
          label="payout"
          unavailable={result.unavailable}
        />
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Seller order</th>
                <th>Seller</th>
                <th>State</th>
                <th>Gross</th>
                <th>Platform fee</th>
                <th>Net</th>
                <th>Eligible</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {result.items.map((payout) => (
                <tr key={payout.id}>
                  <td>
                    <strong>{payout.seller_order_id}</strong>
                    <small className="block-id">
                      {payout.provider_transfer_reference ?? payout.id}
                    </small>
                  </td>
                  <td>
                    <span className="block-id">{payout.seller_id}</span>
                  </td>
                  <td>
                    <StatusPill value={payout.state} />
                  </td>
                  <td>
                    {formatMarketplaceMoney(
                      payout.gross_minor,
                      payout.currency,
                    )}
                  </td>
                  <td>
                    {formatMarketplaceMoney(
                      payout.platform_fee_minor,
                      payout.currency,
                    )}
                  </td>
                  <td>
                    <strong>
                      {formatMarketplaceMoney(
                        payout.net_minor,
                        payout.currency,
                      )}
                    </strong>
                  </td>
                  <td>{formatDate(payout.eligible_at)}</td>
                  <td>
                    {canManage && (
                      <MarketplaceAction
                        resource="payouts"
                        id={payout.id}
                        action={payout.state === "HELD" ? "ready" : "hold"}
                        label={payout.state === "HELD" ? "Mark ready" : "Hold"}
                        danger={payout.state !== "HELD"}
                      />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!result.items.length && !result.unavailable && (
          <QueueEmpty>No payouts match these filters.</QueueEmpty>
        )}
        <Pagination
          page={state.page}
          pages={marketplacePages(result.count)}
          path="/marketplace/payouts"
          params={{ q: state.query, status: state.status }}
        />
      </section>
    </>
  );
}
