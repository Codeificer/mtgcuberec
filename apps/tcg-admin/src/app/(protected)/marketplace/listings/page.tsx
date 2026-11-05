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

export const metadata = { title: "Marketplace listings" };
export const dynamic = "force-dynamic";

const statuses = [
  "ALL",
  "DRAFT",
  "ACTIVE",
  "PAUSED",
  "SOLD_OUT",
  "MODERATION_HOLD",
  "REMOVED",
] as const;
type Offer = {
  id: string;
  seller_id: string;
  slug: string;
  status: string;
  unit_price_minor: number;
  currency: string;
  updated_at: string;
  catalog_snapshot?: { cardName?: string; name?: string; title?: string };
};
type Result = { items: Offer[]; count: number; unavailable?: boolean };

export default async function ListingsPage({
  searchParams,
}: {
  searchParams: MarketplaceSearchParams;
}) {
  const actor = await requireMarketplaceCapability(
    "VIEW_MARKETPLACE",
    "/marketplace/listings",
  );
  const state = marketplaceQueueState(searchParams, statuses);
  const result = await adminMarketplaceClient()
    .admin<Result>(adminMarketplaceActor(actor), "offers", state.params)
    .catch(() => ({ items: [], count: 0, unavailable: true }));
  const canManage = canUseCapability(
    moderationActor(actor),
    "TCGREC",
    "MODERATE_LISTINGS",
  );

  return (
    <>
      <PageHeader
        eyebrow="Marketplace · Catalog"
        title="Listings"
        description="A dedicated, paginated moderation queue built to search a large offer catalog without loading seller or sales data."
      />
      <section className="panel">
        <MarketplaceFilters
          action="/marketplace/listings"
          query={state.query}
          status={state.status}
          statuses={statuses}
        placeholder="Listing slug, seller ID, or listing ID"
        />
        <QueueMeta
          count={result.count}
          label="listing"
          unavailable={result.unavailable}
        />
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Listing</th>
                <th>Seller</th>
                <th>Status</th>
                <th>Price</th>
                <th>Updated</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {result.items.map((offer) => (
                <tr key={offer.id}>
                  <td>
                    <strong>
                      {offer.catalog_snapshot?.cardName ??
                        offer.catalog_snapshot?.name ??
                        offer.catalog_snapshot?.title ??
                        offer.slug}
                    </strong>
                    <small className="block-id">
                      {offer.slug} · {offer.id}
                    </small>
                  </td>
                  <td>
                    <span className="block-id">{offer.seller_id}</span>
                  </td>
                  <td>
                    <StatusPill value={offer.status} />
                  </td>
                  <td>
                    {formatMarketplaceMoney(
                      offer.unit_price_minor,
                      offer.currency,
                    )}
                  </td>
                  <td>{formatDate(offer.updated_at)}</td>
                  <td>
                    {canManage && (
                      <MarketplaceAction
                        resource="offers"
                        id={offer.id}
                        action={
                          offer.status === "MODERATION_HOLD"
                            ? "release"
                            : "hold"
                        }
                        label={
                          offer.status === "MODERATION_HOLD"
                            ? "Release to paused"
                            : "Place hold"
                        }
                        danger={offer.status !== "MODERATION_HOLD"}
                      />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!result.items.length && !result.unavailable && (
          <QueueEmpty>No listings match these filters.</QueueEmpty>
        )}
        <Pagination
          page={state.page}
          pages={marketplacePages(result.count)}
          path="/marketplace/listings"
          params={{ q: state.query, status: state.status }}
        />
      </section>
    </>
  );
}
