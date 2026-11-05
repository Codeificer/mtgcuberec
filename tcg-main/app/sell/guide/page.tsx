import Link from "next/link";
import {
  BadgeCheck,
  Banknote,
  BookOpenCheck,
  Box,
  CircleDollarSign,
  Headphones,
  PackageCheck,
  Scale,
  ShieldCheck,
  Store,
  Tags,
  Truck,
} from "lucide-react";
import { SellNav } from "@/components/seller-workspace";
import { getSellerPageState } from "@/lib/seller-data";
import {
  cardConditionStandards,
  fulfillmentChecklist,
  packingSupplies,
  pricingChecklist,
  sellerProgramMilestones,
} from "@/lib/seller-program";

export const metadata = { title: "Seller guide" };
export const dynamic = "force-dynamic";

export default async function SellerGuidePage() {
  const { identity, state } = await getSellerPageState();
  const nextHref = state.seller
    ? "/sell/inventory/add"
    : identity
      ? "/sell"
      : "/auth/signup?returnTo=%2Fsell";
  const nextLabel = state.seller
    ? "Add your next card"
    : identity
      ? "Complete your seller profile"
      : "Create a seller account";

  return (
    <>
      <section className="page-hero sell-guide-hero">
        <div className="shell sell-guide-hero__grid">
          <div>
            <p className="eyebrow eyebrow--mint">TCGRec seller handbook</p>
            <h1>From first card to fulfilled order.</h1>
            <p>
              Follow the complete TCGRec seller path: prepare your account, grade
              and price accurately, publish intentionally, and ship every order
              with care.
            </p>
            <div className="sell-hero__actions">
              <Link className="button" href={nextHref}>{nextLabel}</Link>
              <Link className="button button--outline" href="/terms">Read seller terms</Link>
            </div>
          </div>
          <aside className="sell-guide-callout">
            <ShieldCheck />
            <strong>Internal sellers only</strong>
            <p>
              This handbook applies to TCGRec storefronts and orders. Listings
              never come from outside marketplaces.
            </p>
          </aside>
        </div>
      </section>

      <section className="content-section content-section--tint">
        <div className="shell">
          {state.seller && <SellNav />}
          <div className="section-heading section-heading--split">
            <div>
              <p className="eyebrow">Your path</p>
              <h2>Five readiness milestones</h2>
            </div>
            <p>
              TCGRec uses clear readiness gates instead of seller levels. You
              always keep the same inventory tools; production selling depends
              on identity, payout, policy, and service readiness.
            </p>
          </div>
          <ol className="seller-program-steps">
            {sellerProgramMilestones.map((milestone, index) => (
              <li key={milestone.title}>
                <span>{index + 1}</span>
                <div><strong>{milestone.title}</strong><p>{milestone.detail}</p></div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="content-section">
        <div className="shell seller-guide-sections">
          <section className="seller-guide-section" id="account-and-payouts">
            <header><BadgeCheck /><div><p className="eyebrow">Account and payouts</p><h2>Know what is required before you list</h2></div></header>
            <div className="seller-guide-card-grid">
              <article><Store /><h3>Seller profile</h3><p>Use a verified email, public shop name, support email, return policy, ship-from region, handling time, and tracked shipping rate. Accept the eligibility and prohibited-item rules.</p></article>
              <article><Banknote /><h3>Payout readiness</h3><p>TCGRec currently creates held sandbox payouts only. Before real-money selling launches, sellers will need phone verification and provider payout onboarding; the final fee, payout, tax, and dispute terms will be shown before acceptance.</p></article>
              <article><ShieldCheck /><h3>Authentic, owned cards</h3><p>Only list lawful, authentic cards you own and can ship. Counterfeits, stolen goods, undisclosed proxies, and altered cards represented as original are prohibited.</p></article>
            </div>
          </section>

          <section className="seller-guide-section" id="first-listing">
            <header><Tags /><div><p className="eyebrow">Your first listing</p><h2>Match the physical card before setting a price</h2></div></header>
            <ol className="seller-guide-numbered">
              <li><span>1</span><p><strong>Find the exact printing.</strong> Search by card name, then confirm set, collector number, art, and printing.</p></li>
              <li><span>2</span><p><strong>Describe the copy.</strong> Select finish, condition, language, and quantity; add notes and a photo for defects that a buyer should see.</p></li>
              <li><span>3</span><p><strong>Create a draft price.</strong> Keep the listing private while you review costs and the buyer-facing details.</p></li>
              <li><span>4</span><p><strong>Publish intentionally.</strong> Only active listings with available stock can appear in the TCGRec shop.</p></li>
            </ol>
            <div className="seller-guide-actions">
              <Link className="button button--small" href={state.seller ? "/sell/inventory/add" : nextHref}>Add a card</Link>
              <Link className="button button--outline button--small" href={state.seller ? "/sell/import" : nextHref}>Review import tools</Link>
            </div>
          </section>

          <section className="seller-guide-section" id="condition">
            <header><Scale /><div><p className="eyebrow">Condition guide</p><h2>Grade conservatively and explain defects</h2></div></header>
            <p className="seller-guide-intro">Inspect the front, back, edges, corners, surface, shape, and signs of alteration under good light. When a copy falls between grades, choose the lower grade. Photos supplement a grade; they do not replace an accurate description.</p>
            <div className="condition-guide-grid">
              {cardConditionStandards.map((condition) => (
                <article key={condition.code}><span>{condition.code}</span><h3>{condition.name}</h3><p>{condition.detail}</p></article>
              ))}
            </div>
          </section>

          <section className="seller-guide-section" id="pricing-and-shipping">
            <header><CircleDollarSign /><div><p className="eyebrow">Pricing and shipping</p><h2>Price for the outcome you actually want</h2></div></header>
            <div className="seller-guide-split">
              <div><h3>Build your price from every cost</h3><ul className="seller-guide-list">{pricingChecklist.map((item) => <li key={item}><BadgeCheck /> {item}</li>)}</ul><p>Reference prices can inform a decision, but your sale price is yours. Review the exact printing and condition, decide how quickly you want to sell, and avoid pricing below your total cost by accident.</p></div>
              <aside className="seller-formula"><CircleDollarSign /><strong>Practical floor price</strong><p>Card cost + packing + postage + labor + displayed fees + target margin</p><small>Production fees are not final. Sandbox order fees and proceeds are visible in Seller Insights for workflow testing only.</small></aside>
            </div>
          </section>

          <section className="seller-guide-section" id="packing">
            <header><Box /><div><p className="eyebrow">Packing station</p><h2>Have supplies ready before publishing</h2></div></header>
            <div className="seller-guide-split">
              <ul className="seller-guide-list seller-guide-list--two">{packingSupplies.map((item) => <li key={item}><PackageCheck /> {item}</li>)}</ul>
              <aside className="seller-guide-note"><Truck /><strong>Tracked fulfillment is the current standard</strong><p>The TCGRec onboarding flow creates a tracked shipping service, and the seller order workflow requires a carrier and tracking number before an order is marked shipped. Build that cost into your shipping rate.</p></aside>
            </div>
          </section>

          <section className="seller-guide-section" id="fulfillment">
            <header><Truck /><div><p className="eyebrow">Every order</p><h2>Verify, protect, ship, and communicate</h2></div></header>
            <ol className="seller-fulfillment-checklist">{fulfillmentChecklist.map((item, index) => <li key={item}><span>{index + 1}</span><p>{item}</p></li>)}</ol>
            <div className="seller-service-standard"><Headphones /><div><strong>Customer service is part of fulfillment.</strong><p>Respond to order issues through the TCGRec support process, follow the displayed return policy, and never ask a buyer to move payment or communication to an outside marketplace.</p></div></div>
          </section>

          <section className="seller-guide-cta">
            <BookOpenCheck />
            <div><p className="eyebrow">Ready when you are</p><h2>Start with one accurately described card.</h2><p>You can add more inventory or import a list after you are comfortable with the workflow.</p></div>
            <Link className="button" href={nextHref}>{nextLabel}</Link>
          </section>
        </div>
      </section>
    </>
  );
}
