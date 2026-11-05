import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  BarChart3,
  Boxes,
  Check,
  FileUp,
  PackageCheck,
  ScanLine,
  ShieldCheck,
  Store,
  Tags,
  Truck,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Sell Trading Cards Online",
  description:
    "Open a TCGRec seller account, add exact Magic card printings or supported accessories, and publish your first listings from one focused workspace.",
  alternates: { canonical: "/sellers" },
};

const signupHref = "/auth/signup?returnTo=%2Fsell";

const listingMethods = [
  {
    icon: Tags,
    number: "01",
    title: "Search exact cards",
    description:
      "Find the right printing, then record finish, condition, language, quantity, and price.",
  },
  {
    icon: FileUp,
    number: "02",
    title: "Upload a CSV",
    description:
      "Bring in a bounded inventory file when entering cards one at a time would slow you down.",
  },
  {
    icon: ScanLine,
    number: "03",
    title: "Pair your phone",
    description:
      "Use the assisted scanning flow to capture cards from your phone while the seller workspace stays open on desktop.",
  },
  {
    icon: Boxes,
    number: "04",
    title: "Use saved lists",
    description:
      "Turn cards you already track on TCGRec into inventory without rebuilding the list from scratch.",
  },
];

const sellerTools = [
  {
    icon: Store,
    title: "A storefront of your own",
    text: "Published inventory appears on a descriptive seller page shoppers can browse and share.",
  },
  {
    icon: Tags,
    title: "Pricing that stays manageable",
    text: "Set exact prices or adjust selected listings together with percentage-based bulk controls.",
  },
  {
    icon: PackageCheck,
    title: "One fulfillment queue",
    text: "Review exact order lines, shipping expectations, customer details, and tracking updates in one place.",
  },
  {
    icon: BarChart3,
    title: "Useful seller signals",
    text: "See listing value, available stock, order volume, proceeds, fulfillment status, and top-selling items.",
  },
];

const steps = [
  {
    title: "Create your account",
    text: "Enter your email and verify one passwordless code. We will bring you directly back to seller setup.",
  },
  {
    title: "Open your shop",
    text: "Choose a store name, return policy, handling time, and tracked shipping price.",
  },
  {
    title: "List your first item",
    text: "Add an exact Magic printing or supported accessory, set its details and price, then decide when it goes live.",
  },
];

export default function SellersPage() {
  return (
    <>
      <section className="seller-landing-hero">
        <div className="shell seller-landing-hero__grid">
          <div className="seller-landing-hero__copy">
            <p className="eyebrow eyebrow--mint">Sell on TCGRec</p>
            <h1>
              Your cards are ready. <em>Your shop can be too.</em>
            </h1>
            <p className="seller-landing-hero__lede">
              Create one account, set up your storefront, and publish the cards
              and accessories you choose—all from a seller workspace built to
              keep the first listing simple.
            </p>
            <div className="seller-landing-hero__actions">
              <Link className="button" href={signupHref}>
                Create a seller account <ArrowRight aria-hidden="true" />
              </Link>
              <Link
                className="button button--outline"
                href="/auth/signin?returnTo=%2Fsell"
              >
                Sign in to your shop
              </Link>
            </div>
            <ul
              className="seller-landing-hero__proof"
              aria-label="Seller account benefits"
            >
              <li>
                <Check aria-hidden="true" /> Passwordless signup
              </li>
              <li>
                <Check aria-hidden="true" /> You choose what goes live
              </li>
              <li>
                <Check aria-hidden="true" /> Your own storefront
              </li>
            </ul>
          </div>

          <div
            className="seller-launch-card"
            aria-label="Illustration of the three seller setup steps"
          >
            <div className="seller-launch-card__topline">
              <span>
                <i aria-hidden="true" /> Shop launch
              </span>
              <small>3 steps</small>
            </div>
            <div className="seller-launch-card__title">
              <Store aria-hidden="true" />
              <div>
                <span>Your seller workspace</span>
                <strong>Ready for your first item</strong>
              </div>
            </div>
            <ol>
              <li>
                <span>1</span>
                <div>
                  <strong>Account</strong>
                  <small>Verify your email</small>
                </div>
                <BadgeCheck aria-hidden="true" />
              </li>
              <li>
                <span>2</span>
                <div>
                  <strong>Shop details</strong>
                  <small>Set shipping and returns</small>
                </div>
                <ArrowRight aria-hidden="true" />
              </li>
              <li>
                <span>3</span>
                <div>
                  <strong>First listing</strong>
                  <small>Add, price, and publish</small>
                </div>
                <ArrowRight aria-hidden="true" />
              </li>
            </ol>
            <Link href={signupHref}>
              Start with your email <ArrowRight aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <section className="seller-landing-strip">
        <div className="shell">
          <p>
            <strong>One email code.</strong> One focused setup. Multiple ways to
            add inventory.
          </p>
          <Link href="#how-selling-works">
            See the three steps <ArrowRight aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section
        className="content-section seller-landing-steps"
        id="how-selling-works"
      >
        <div className="shell">
          <div className="seller-landing-heading">
            <div>
              <p className="eyebrow">The shortest path to listed</p>
              <h2>Account to first item in three clear steps.</h2>
            </div>
            <p>
              You can finish the shop basics first, then add inventory at your
              own pace. Nothing is listed until you publish it.
            </p>
          </div>
          <ol>
            {steps.map((step, index) => (
              <li key={step.title}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
                {index === 0 ? (
                  <Link href={signupHref}>
                    Start here <ArrowRight aria-hidden="true" />
                  </Link>
                ) : null}
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="content-section content-section--tint seller-intake">
        <div className="shell seller-intake__grid">
          <div className="seller-intake__heading">
            <p className="eyebrow">List your way</p>
            <h2>
              Use the fastest intake method for the cards in front of you.
            </h2>
            <p>
              Start with one exact card or bring in a larger batch. Every path
              lands in the same inventory workspace before anything is
              published.
            </p>
            <Link className="button button--outline" href="/sell/guide">
              Read the seller guide <ArrowRight aria-hidden="true" />
            </Link>
          </div>
          <div className="seller-intake__methods">
            {listingMethods.map(({ icon: Icon, ...method }) => (
              <article key={method.title}>
                <div>
                  <span>{method.number}</span>
                  <Icon aria-hidden="true" />
                </div>
                <h3>{method.title}</h3>
                <p>{method.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="content-section seller-landing-tools">
        <div className="shell">
          <div className="seller-landing-heading">
            <div>
              <p className="eyebrow">After the first listing</p>
              <h2>The rest of the seller workflow stays together.</h2>
            </div>
            <p>
              Manage what shoppers see, what sold, and what needs to ship
              without stitching together separate tools.
            </p>
          </div>
          <div className="seller-landing-tools__grid">
            {sellerTools.map(({ icon: Icon, title, text }) => (
              <article key={title}>
                <Icon aria-hidden="true" />
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="seller-control">
        <div className="shell seller-control__grid">
          <div>
            <p className="eyebrow eyebrow--mint">Built around seller control</p>
            <h2>Inventory first. Listings only when you say so.</h2>
            <p>
              Your collection is never published automatically. TCGRec keeps
              item identity, available quantity, order lines, and shipment
              updates connected once you choose to sell.
            </p>
          </div>
          <ul>
            <li>
              <ShieldCheck aria-hidden="true" />
              <span>
                <strong>Deliberate publishing</strong>
                Draft inventory stays private until you make the listing live.
              </span>
            </li>
            <li>
              <PackageCheck aria-hidden="true" />
              <span>
                <strong>Stock safeguards</strong>
                Available, reserved, and sold quantities stay synchronized.
              </span>
            </li>
            <li>
              <Truck aria-hidden="true" />
              <span>
                <strong>Tracked fulfillment</strong>
                Record carrier and tracking details from the private order
                queue.
              </span>
            </li>
          </ul>
        </div>
      </section>

      <section className="seller-landing-final">
        <div className="shell seller-landing-final__inner">
          <p className="eyebrow">Your shop starts with one email</p>
          <h2>Turn the first card into the first listing.</h2>
          <p>
            Create your account, complete the seller basics, and choose the
            quickest way to add what you want to sell.
          </p>
          <div>
            <Link className="button" href={signupHref}>
              Create a seller account <ArrowRight aria-hidden="true" />
            </Link>
            <Link className="button button--outline" href="/sell/guide">
              Review what you need
            </Link>
          </div>
          <small>
            Magic is the currently supported card catalog, alongside supported
            accessories. Marketplace checkout and payouts are currently
            sandbox-only, so no real payment or payout occurs yet.
          </small>
        </div>
      </section>
    </>
  );
}
