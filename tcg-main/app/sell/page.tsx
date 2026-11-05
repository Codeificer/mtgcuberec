import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  BarChart3,
  Boxes,
  ClipboardList,
  FileUp,
  PackageCheck,
  PackagePlus,
  ShieldCheck,
  Store,
  Tags,
  Truck,
} from "lucide-react";
import { SellerOnboardingForm, SellNav } from "@/components/seller-workspace";
import { getSellerPageState } from "@/lib/seller-data";

export const metadata = { title: "Sell cards and accessories" };
export const dynamic = "force-dynamic";

export default async function SellPage() {
  const { identity, state } = await getSellerPageState();

  if (!identity) {
    return (
      <>
        <section className="page-hero sell-hero">
          <div className="shell sell-hero__grid">
            <div>
              <p className="eyebrow eyebrow--mint">Sell on TCGRec</p>
              <h1>Turn cards and hobby accessories into trusted listings.</h1>
              <p>
                Create a seller account, add exact Magic printings or supported
                accessories, and choose which items shoppers can buy from your
                TCGRec storefront.
              </p>
              <div className="sell-hero__actions">
                <Link className="button" href="/auth/signup?returnTo=%2Fsell">
                  Start selling <ArrowRight size={18} />
                </Link>
                <Link className="button button--outline" href="/sell/guide">
                  Read the seller guide
                </Link>
                <Link
                  className="button button--outline"
                  href="/auth/signin?returnTo=%2Fsell"
                >
                  Sign in
                </Link>
              </div>
            </div>
            <aside className="sell-hero__promise">
              <BadgeCheck />
              <strong>You stay in control</strong>
              <p>
                Your collection is never listed automatically. Only inventory
                you add and publish appears for sale.
              </p>
            </aside>
          </div>
        </section>
        <section className="content-section content-section--tint">
          <div className="shell">
            <div className="section-heading section-heading--split">
              <div>
                <p className="eyebrow">How it works</p>
                <h2>Open your seller workspace in three steps.</h2>
              </div>
              <p>
                One passwordless TCGRec account gives you a private workspace
                for inventory, listings, shipping, and orders.
              </p>
            </div>
            <ol className="seller-signup-steps">
              <li>
                <span>1</span>
                <div>
                  <strong>Create or sign in to your account</strong>
                  <p>
                    Verify your email with a one-time code. You will return here
                    automatically.
                  </p>
                </div>
              </li>
              <li>
                <span>2</span>
                <div>
                  <strong>Set up your seller profile</strong>
                  <p>
                    Choose your shop name, add the private ship-from address
                    used for labels, and set your return and shipping policies.
                  </p>
                </div>
              </li>
              <li>
                <span>3</span>
                <div>
                  <strong>Add items and publish</strong>
                  <p>
                    Select exact card printings or describe your accessories,
                    record condition and quantity, set your price, then publish.
                  </p>
                </div>
              </li>
            </ol>
          </div>
        </section>
        <section className="content-section seller-digital-tools">
          <div className="shell">
            <div className="section-heading section-heading--split">
              <div>
                <p className="eyebrow">Seller tools included</p>
                <h2>Digitize, price, sell, and fulfill in one workspace.</h2>
              </div>
              <p>
                TCGRec’s tools are built around internal marketplace inventory.
                No external seller account or marketplace handoff is required.
              </p>
            </div>
            <div className="seller-tool-grid">
              <article>
                <FileUp />
                <h3>Catalog listing and imports</h3>
                <p>
                  Search exact printings, add supported accessories, upload a
                  card CSV, or select cards from your saved lists.
                </p>
              </article>
              <article>
                <Tags />
                <h3>Bulk pricing controls</h3>
                <p>
                  Set exact prices or raise and lower selected listing prices by
                  a percentage.
                </p>
              </article>
              <article>
                <ShieldCheck />
                <h3>Live stock safeguards</h3>
                <p>
                  Reservations and atomic stock updates keep available,
                  reserved, and sold quantities synchronized.
                </p>
              </article>
              <article>
                <Truck />
                <h3>Fulfillment workflow</h3>
                <p>
                  Review seller orders, see shipping expectations, and record
                  carrier and tracking details.
                </p>
              </article>
              <article>
                <BarChart3 />
                <h3>Performance insights</h3>
                <p>
                  Track available stock, listing value, order volume, fees,
                  proceeds, fulfillment status, and top-selling items.
                </p>
              </article>
              <article>
                <Store />
                <h3>Your TCGRec storefront</h3>
                <p>
                  Publish active inventory to a descriptive seller page that
                  exposes offers without private account details.
                </p>
              </article>
            </div>
          </div>
        </section>
        <section className="content-section seller-readiness">
          <div className="shell seller-readiness__grid">
            <div>
              <p className="eyebrow">Before you begin</p>
              <h2>What you need to sell</h2>
              <ul className="seller-checklist">
                <li>
                  <BadgeCheck /> A verified TCGRec email address
                </li>
                <li>
                  <BadgeCheck /> Authentic Magic cards or supported accessories
                  you own and can ship
                </li>
                <li>
                  <BadgeCheck /> A US ship-from state or region
                </li>
                <li>
                  <BadgeCheck /> Packing supplies and a tracked shipping plan
                </li>
                <li>
                  <BadgeCheck /> Agreement to the seller terms and
                  prohibited-item policy
                </li>
              </ul>
              <Link
                className="text-button seller-guide-link"
                href="/sell/guide"
              >
                Review condition, pricing, packing, and fulfillment guidance{" "}
                <ArrowRight size={16} />
              </Link>
            </div>
            <div className="info-card seller-signup-card">
              <Store />
              <h2>Ready to open your shop?</h2>
              <p>
                Account creation takes one email code. After that, complete the
                seller profile and add your first item.
              </p>
              <Link className="button" href="/auth/signup?returnTo=%2Fsell">
                Create a seller account <ArrowRight size={18} />
              </Link>
              <p className="seller-sandbox-note">
                Magic is the currently supported card catalog. Sellers can also
                list playmats, sleeves, deck boxes, life counters, binders,
                protective pages, and dice. Marketplace checkout and payouts are
                in sandbox mode, so no real payment or payout occurs yet.
              </p>
            </div>
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      <section className="page-hero sell-hero">
        <div className="shell">
          <p className="eyebrow eyebrow--mint">TCGRec marketplace</p>
          <h1>
            {state.seller
              ? `Welcome back, ${state.seller.display_name}`
              : "Finish opening your seller workspace."}
          </h1>
          <p>
            {state.seller
              ? "Manage the cards and hobby accessories you offer, your listings, and seller orders."
              : "Your account is ready. Complete the seller profile below, then add the items you want to offer."}
          </p>
        </div>
      </section>
      <section className="content-section content-section--tint">
        <div className="shell">
          {state.seller ? (
            <>
              <SellNav />
              <div className="seller-dashboard">
                <article>
                  <Store />
                  <span>
                    <strong>{state.seller.status}</strong>
                    <small>Seller status</small>
                  </span>
                </article>
                <article>
                  <Boxes />
                  <span>
                    <strong>Cards and accessories</strong>
                    <small>Item-specific identity and condition</small>
                  </span>
                </article>
                <article>
                  <ClipboardList />
                  <span>
                    <strong>One seller group</strong>
                    <small>Combined seller shipping</small>
                  </span>
                </article>
                <article>
                  <PackageCheck />
                  <span>
                    <strong>Sandbox checkout</strong>
                    <small>No real charge or payout</small>
                  </span>
                </article>
              </div>
              <div className="seller-quick-actions">
                <Link className="button" href="/sell/inventory/add">
                  Add a card
                </Link>
                <Link
                  className="button button--outline"
                  href="/sell/inventory/add/accessory"
                >
                  Add accessory
                </Link>
                <Link className="button button--outline" href="/sell/import">
                  Import cards
                </Link>
                <Link className="button button--outline" href="/sell/listings">
                  Manage listings
                </Link>
                <Link className="button button--outline" href="/sell/analytics">
                  View insights
                </Link>
              </div>
              <div className="seller-workflow-grid">
                <Link href="/sell/guide">
                  <ShieldCheck />
                  <span>
                    <strong>Seller handbook</strong>
                    <small>Readiness, condition, pricing, and packing</small>
                  </span>
                  <ArrowRight />
                </Link>
                <Link href="/sell/import">
                  <FileUp />
                  <span>
                    <strong>Digitize card inventory</strong>
                    <small>CSV and owned-list imports</small>
                  </span>
                  <ArrowRight />
                </Link>
                <Link href="/sell/listings">
                  <Tags />
                  <span>
                    <strong>Pricing tools</strong>
                    <small>Exact and percentage bulk updates</small>
                  </span>
                  <ArrowRight />
                </Link>
                <Link href="/sell/orders">
                  <Truck />
                  <span>
                    <strong>Fulfill orders</strong>
                    <small>Shipping and tracking workflow</small>
                  </span>
                  <ArrowRight />
                </Link>
                <Link href="/sell/analytics">
                  <BarChart3 />
                  <span>
                    <strong>Performance insights</strong>
                    <small>Stock, sales, fees, and top items</small>
                  </span>
                  <ArrowRight />
                </Link>
              </div>
            </>
          ) : (
            <div className="seller-onboarding-layout">
              <aside className="seller-onboarding-progress">
                <p className="eyebrow">Your progress</p>
                <ol>
                  <li className="is-complete">
                    <BadgeCheck />
                    <span>
                      <strong>Account verified</strong>
                      <small>{identity.email}</small>
                    </span>
                  </li>
                  <li className="is-current">
                    <Store />
                    <span>
                      <strong>Create seller profile</strong>
                      <small>Shop and shipping details</small>
                    </span>
                  </li>
                  <li>
                    <PackagePlus />
                    <span>
                      <strong>Add your first item</strong>
                      <small>Card printing or hobby accessory</small>
                    </span>
                  </li>
                  <li>
                    <Truck />
                    <span>
                      <strong>Publish and fulfill</strong>
                      <small>Price, list, and ship</small>
                    </span>
                  </li>
                </ol>
                <Link className="seller-progress-guide" href="/sell/guide">
                  Read the seller handbook <ArrowRight size={15} />
                </Link>
                <p className="seller-sandbox-note">
                  Sandbox only: listings and test orders do not move real money.
                </p>
              </aside>
              <SellerOnboardingForm
                defaultEmail={identity.email}
                defaultName={identity.name ?? identity.email.split("@")[0]}
              />
            </div>
          )}
        </div>
      </section>
    </>
  );
}
