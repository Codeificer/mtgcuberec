import Link from "next/link";
import {
  ArrowRight,
  BadgeDollarSign,
  ClipboardList,
  MessagesSquare,
  MessageSquareWarning,
  FileWarning,
  History,
  PackageSearch,
  Search,
  Store,
  Users,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { requireMarketplaceCapability } from "@/lib/auth";
import {
  adminMarketplaceActor,
  adminMarketplaceClient,
} from "@/lib/marketplace";

export const metadata = { title: "Marketplace operations" };
export const dynamic = "force-dynamic";

type CountResult = { count: number };

const areas = [
  {
    href: "/marketplace/cases",
    label: "Cases",
    description:
      "Work buyer-seller conversations, participant histories, and advisory scam-risk signals.",
    icon: MessageSquareWarning,
    countKey: "cases",
  },
  {
    href: "/marketplace/support",
    label: "Support lookup",
    description:
      "Find connected seller, listing, order, and report records from one identifier.",
    icon: Search,
    countKey: null,
  },
  {
    href: "/marketplace/cases",
    label: "Customer cases",
    description:
      "Own buyer and seller conversations from first contact through resolution.",
    icon: MessagesSquare,
    countKey: "cases",
  },
  {
    href: "/marketplace/sellers",
    label: "Sellers",
    description:
      "Review onboarding, account status, ratings, and seller restrictions.",
    icon: Users,
    countKey: "sellers",
  },
  {
    href: "/marketplace/listings",
    label: "Listings",
    description:
      "Search the catalog-scale offer queue and apply moderation holds.",
    icon: PackageSearch,
    countKey: "offers",
  },
  {
    href: "/marketplace/orders",
    label: "Orders",
    description:
      "Investigate fulfillment, delivery, cancellation, refund, and dispute cases.",
    icon: ClipboardList,
    countKey: "orders",
  },
  {
    href: "/marketplace/payouts",
    label: "Payouts",
    description:
      "Control held and ready seller disbursements without mixing them into orders.",
    icon: BadgeDollarSign,
    countKey: "payouts",
  },
  {
    href: "/marketplace/reports",
    label: "Reports",
    description:
      "Triage buyer and seller reports through a dedicated exception queue.",
    icon: FileWarning,
    countKey: "reports",
  },
  {
    href: "/marketplace/audit",
    label: "Audit history",
    description:
      "Trace marketplace changes independently from day-to-day work queues.",
    icon: History,
    countKey: "audit",
  },
] as const;

export default async function MarketplaceAdminPage() {
  const actor = await requireMarketplaceCapability("VIEW_MARKETPLACE");
  const client = adminMarketplaceClient();
  const serviceActor = adminMarketplaceActor(actor);
  const resources = [
    "cases",
    "sellers",
    "offers",
    "orders",
    "cases",
    "payouts",
    "reports",
    "audit",
  ] as const;
  const results = await Promise.all(
    resources.map((resource) =>
      client
        .admin<CountResult>(
          serviceActor,
          resource,
          new URLSearchParams({ limit: "1" }),
        )
        .catch(() => ({ count: 0 })),
    ),
  );
  const counts = Object.fromEntries(
    resources.map((resource, index) => [resource, results[index].count]),
  ) as Record<(typeof resources)[number], number>;

  const [openReports, openCases, heldPayouts] = await Promise.all([
    client
      .admin<CountResult>(
        serviceActor,
        "reports",
        new URLSearchParams({ limit: "1", status: "OPEN" }),
      )
      .catch(() => ({ count: 0 })),
    client
      .admin<CountResult>(
        serviceActor,
        "cases",
        new URLSearchParams({ limit: "1", status: "OPEN" }),
      )
      .catch(() => ({ count: 0 })),
    client
      .admin<CountResult>(
        serviceActor,
        "payouts",
        new URLSearchParams({ limit: "1", status: "HELD" }),
      )
      .catch(() => ({ count: 0 })),
  ]);

  return (
    <>
      <PageHeader
        eyebrow="Trust and commerce"
        title="Marketplace operations"
        description="Separate, searchable workspaces for high-volume commerce operations and customer support. Start with a customer case, an urgent queue, or a specific operational area."
      />

      <section
        className="marketplace-priority"
        aria-labelledby="priority-heading"
      >
        <div className="marketplace-priority__intro">
          <p className="eyebrow">Needs attention</p>
          <h2 id="priority-heading">Priority work</h2>
          <p>
            Exception queues stay visible without mixing routine seller,
            listing, and sales records together.
          </p>
        </div>
        <Link href="/marketplace/reports?status=OPEN">
          <strong>{openReports.count.toLocaleString()}</strong>
          <span>Open reports</span>
          <ArrowRight />
        </Link>
        <Link href="/marketplace/cases?status=OPEN">
          <strong>{openCases.count.toLocaleString()}</strong>
          <span>Open cases</span>
          <ArrowRight />
        </Link>
        <Link href="/marketplace/payouts?status=HELD">
          <strong>{heldPayouts.count.toLocaleString()}</strong>
          <span>Held payouts</span>
          <ArrowRight />
        </Link>
      </section>

      <section className="panel marketplace-support-entry">
        <div>
          <span className="marketplace-support-entry__icon">
            <Search />
          </span>
          <div>
            <p className="eyebrow">Customer assistance</p>
            <h2>Find a marketplace case</h2>
            <p>
              Search across sellers, listings, orders, and reports using an
              order number, seller name, email, listing slug, tracking number,
              or record ID.
            </p>
          </div>
        </div>
        <form action="/marketplace/support" className="marketplace-lookup-form">
          <label htmlFor="marketplace-lookup" className="sr-only">
            Marketplace identifier
          </label>
          <input
            id="marketplace-lookup"
            name="q"
            minLength={2}
            maxLength={120}
            placeholder="Order, seller, email, listing, tracking, or ID"
            required
          />
          <button className="button">Search records</button>
        </form>
      </section>

      <div className="marketplace-area-grid">
        {areas.map((area) => {
          const Icon = area.icon;
          const count = area.countKey ? counts[area.countKey] : null;
          return (
            <Link
              className="marketplace-area-card"
              href={area.href}
              key={area.href}
            >
              <span className="marketplace-area-card__icon">
                <Icon />
              </span>
              <span className="marketplace-area-card__copy">
                <strong>{area.label}</strong>
                <small>{area.description}</small>
              </span>
              {count !== null && (
                <span className="marketplace-area-card__count">
                  {count.toLocaleString()}
                </span>
              )}
              <ArrowRight className="marketplace-area-card__arrow" />
            </Link>
          );
        })}
      </div>
      <div className="marketplace-scale-note">
        <Store />
        <span>
          <strong>Built for operational volume.</strong> Each area has its own
          URL, filters, search state, pagination, and permission-aware controls
          so teams can work independently and share a durable case link.
        </span>
      </div>
    </>
  );
}
