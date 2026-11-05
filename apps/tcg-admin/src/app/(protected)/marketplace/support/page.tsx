import Link from "next/link";
import {
  ArrowRight,
  ClipboardList,
  FileWarning,
  MessageSquareWarning,
  PackageSearch,
  Search,
  Users,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { StatusPill } from "@/components/status-pill";
import { requireMarketplaceCapability } from "@/lib/auth";
import { formatMarketplaceMoney } from "@/lib/marketplace-admin";
import {
  adminMarketplaceActor,
  adminMarketplaceClient,
} from "@/lib/marketplace";

export const metadata = { title: "Marketplace support lookup" };
export const dynamic = "force-dynamic";

type SearchParams = { q?: string };
type Seller = {
  id: string;
  display_name: string;
  slug: string;
  customer_service_email: string;
  status: string;
};
type Offer = {
  id: string;
  slug: string;
  seller_id: string;
  status: string;
  unit_price_minor: number;
  currency: string;
  catalog_snapshot?: { cardName?: string; name?: string; title?: string };
};
type Order = {
  id: string;
  order_number: string;
  seller_id: string;
  state: string;
  total_minor: number;
  currency?: string;
  tracking_number?: string | null;
};
type Report = {
  id: string;
  target_type: string;
  target_id: string;
  reason: string;
  status: string;
};
type MarketplaceCase = {
  id: string;
  case_number: string;
  subject: string;
  status: string;
  priority: string;
  seller_order_id: string;
};
type Result<T> = { items: T[]; count: number; unavailable?: boolean };

export default async function MarketplaceSupportPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const actor = await requireMarketplaceCapability(
    "VIEW_MARKETPLACE",
    "/marketplace/support",
  );
  const query = searchParams.q?.trim().slice(0, 120) ?? "";
  const canSearch = query.length >= 2;
  const client = adminMarketplaceClient();
  const serviceActor = adminMarketplaceActor(actor);
  const params = new URLSearchParams({ limit: "10", q: query });
  const empty: Result<never> = { items: [], count: 0, unavailable: false };
  const [cases, sellers, offers, orders, reports] = canSearch
    ? await Promise.all([
        client
          .admin<Result<MarketplaceCase>>(serviceActor, "cases", params)
          .catch(() => ({ ...empty, unavailable: true })),
        client
          .admin<Result<Seller>>(serviceActor, "sellers", params)
          .catch(() => ({ ...empty, unavailable: true })),
        client
          .admin<Result<Offer>>(serviceActor, "offers", params)
          .catch(() => ({ ...empty, unavailable: true })),
        client
          .admin<Result<Order>>(serviceActor, "orders", params)
          .catch(() => ({ ...empty, unavailable: true })),
        client
          .admin<Result<Report>>(serviceActor, "reports", params)
          .catch(() => ({ ...empty, unavailable: true })),
      ])
    : [empty, empty, empty, empty, empty];
  const total =
    cases.count + sellers.count + offers.count + orders.count + reports.count;

  return (
    <>
      <PageHeader
        eyebrow="Marketplace · Customer assistance"
        title="Support lookup"
        description="Start with whatever the customer has. One search checks cases and the commerce records most commonly needed to investigate them."
      />
      <section className="marketplace-support-search">
        <form action="/marketplace/support">
          <Search />
          <label htmlFor="support-query" className="sr-only">
            Search marketplace records
          </label>
          <input
            id="support-query"
            name="q"
            defaultValue={query}
            minLength={2}
            maxLength={120}
            autoFocus
            placeholder="Order number, seller, email, listing, tracking, or ID"
            required
          />
          <button className="button">Search</button>
        </form>
        <p>
          Searches are bounded to ten results per area. Open an area to continue
          with its filters and pagination.
        </p>
      </section>
      {!canSearch ? (
        <div className="marketplace-support-prompt">
          <Search />
          <h2>Search connected commerce records</h2>
          <p>
            Use at least two characters. Exact identifiers return the fastest,
            narrowest result.
          </p>
        </div>
      ) : (
        <>
          <div className="marketplace-support-summary">
            <strong>{total.toLocaleString()}</strong>
            <span>matching records across five operational areas</span>
          </div>
          {(cases.unavailable ||
            sellers.unavailable ||
            offers.unavailable ||
            orders.unavailable ||
            reports.unavailable) && (
            <div className="alert alert--error">
              Some marketplace areas could not be searched. Available results
              are shown below.
            </div>
          )}
          <div className="marketplace-support-results">
            <SupportGroup
              title="Customer cases"
              icon={<MessageSquareWarning />}
              count={cases.count}
              href={`/marketplace/cases?q=${encodeURIComponent(query)}&status=ALL`}
            >
              {cases.items.map((item) => (
                <Link
                  className="support-result"
                  href={`/marketplace/cases/${item.id}`}
                  key={item.id}
                >
                  <span>
                    <strong>{item.subject}</strong>
                    <small>
                      {item.case_number} · {item.seller_order_id}
                    </small>
                  </span>
                  <span className="pill-row">
                    <StatusPill value={item.priority} />
                    <StatusPill value={item.status} />
                  </span>
                </Link>
              ))}
            </SupportGroup>
            <SupportGroup
              title="Sellers"
              icon={<Users />}
              count={sellers.count}
              href={`/marketplace/sellers?q=${encodeURIComponent(query)}`}
            >
              {sellers.items.map((seller) => (
                <div className="support-result" key={seller.id}>
                  <span>
                    <strong>{seller.display_name}</strong>
                    <small>
                      {seller.customer_service_email} · {seller.slug}
                    </small>
                  </span>
                  <StatusPill value={seller.status} />
                </div>
              ))}
            </SupportGroup>
            <SupportGroup
              title="Listings"
              icon={<PackageSearch />}
              count={offers.count}
              href={`/marketplace/listings?q=${encodeURIComponent(query)}`}
            >
              {offers.items.map((offer) => (
                <div className="support-result" key={offer.id}>
                  <span>
                    <strong>
                      {offer.catalog_snapshot?.cardName ??
                        offer.catalog_snapshot?.name ??
                        offer.catalog_snapshot?.title ??
                        offer.slug}
                    </strong>
                    <small>
                      {offer.slug} ·{" "}
                      {formatMarketplaceMoney(
                        offer.unit_price_minor,
                        offer.currency,
                      )}
                    </small>
                  </span>
                  <StatusPill value={offer.status} />
                </div>
              ))}
            </SupportGroup>
            <SupportGroup
              title="Orders"
              icon={<ClipboardList />}
              count={orders.count}
              href={`/marketplace/orders?q=${encodeURIComponent(query)}`}
            >
              {orders.items.map((order) => (
                <div className="support-result" key={order.id}>
                  <span>
                    <strong>{order.order_number}</strong>
                    <small>
                      {order.tracking_number ?? order.seller_id} ·{" "}
                      {formatMarketplaceMoney(
                        order.total_minor,
                        order.currency ?? "USD",
                      )}
                    </small>
                  </span>
                  <StatusPill value={order.state} />
                </div>
              ))}
            </SupportGroup>
            <SupportGroup
              title="Reports"
              icon={<FileWarning />}
              count={reports.count}
              href={`/marketplace/reports?q=${encodeURIComponent(query)}&status=ALL`}
            >
              {reports.items.map((report) => (
                <div className="support-result" key={report.id}>
                  <span>
                    <strong>{report.reason}</strong>
                    <small>
                      {report.target_type} · {report.target_id}
                    </small>
                  </span>
                  <StatusPill value={report.status} />
                </div>
              ))}
            </SupportGroup>
          </div>
        </>
      )}
    </>
  );
}

function SupportGroup({
  title,
  icon,
  count,
  href,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  count: number;
  href: string;
  children: React.ReactNode;
}) {
  return (
    <section className="panel support-group">
      <header>
        <span className="support-group__title">
          {icon}
          <span>
            <strong>{title}</strong>
            <small>
              {count.toLocaleString()} match{count === 1 ? "" : "es"}
            </small>
          </span>
        </span>
        <Link href={href}>
          Open queue <ArrowRight />
        </Link>
      </header>
      <div className="support-group__results">
        {children}
        {count === 0 && <p>No matching {title.toLowerCase()}.</p>}
      </div>
    </section>
  );
}
