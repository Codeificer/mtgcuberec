import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Check,
  Layers3,
  ListChecks,
  Search,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Target,
  Wand2,
} from "lucide-react";

export const metadata: Metadata = {
  title: "For Card Buyers",
  description:
    "Improve a deck, choose exact card printings, and shop available offers from TCGRec sellers in one connected buying workflow.",
  alternates: { canonical: "/buyers" },
};

const buyerPath = [
  {
    icon: Layers3,
    number: "01",
    title: "Bring the deck",
    description:
      "Paste a list or import a supported file. Quantities and sideboards stay attached, so you can begin with the deck you actually play.",
    label: "Open deck builder",
    href: "/deck-builder",
  },
  {
    icon: Wand2,
    number: "02",
    title: "Find the upgrade",
    description:
      "Choose what should improve, then explore role-aware suggestions with a reason behind each change—not a context-free card pile.",
    label: "Explore recommendations",
    href: "/recommendations",
  },
  {
    icon: ShoppingBag,
    number: "03",
    title: "Buy the right copy",
    description:
      "Resolve the set, collector number, finish, and condition you want before reviewing available offers from TCGRec sellers.",
    label: "Shop available cards",
    href: "/shop",
  },
];

const decisions = [
  {
    icon: Target,
    title: "What needs to change?",
    text: "Start with the deck’s goal: consistency, interaction, budget, or late-game strength.",
  },
  {
    icon: Sparkles,
    title: "Why does this card fit?",
    text: "Review the role a suggestion fills and keep your deck’s identity in the decision.",
  },
  {
    icon: Search,
    title: "Which copy do you want?",
    text: "Check exact printing details instead of treating every version as interchangeable.",
  },
  {
    icon: ShoppingCart,
    title: "Is an offer available?",
    text: "Compare live internal offers and keep unavailable cards in your shopping list for later.",
  },
];

export default function BuyersPage() {
  return (
    <>
      <section className="buyer-hero">
        <div className="shell buyer-hero__grid">
          <div className="buyer-hero__copy">
            <p className="eyebrow eyebrow--mint">TCGRec for card buyers</p>
            <h1>
              Build the deck you meant to play.{" "}
              <em>Buy only what earns a spot.</em>
            </h1>
            <p className="buyer-hero__lede">
              Move from a real deck list to explained upgrades, exact printings,
              and available TCGRec seller offers—without losing the reason you
              wanted the card in the first place.
            </p>
            <div className="buyer-hero__actions">
              <Link className="button" href="/deck-builder">
                Start with your deck <ArrowRight aria-hidden="true" />
              </Link>
              <Link className="button button--outline" href="/shop">
                Browse cards
              </Link>
            </div>
            <ul className="buyer-hero__proof" aria-label="Buyer tools">
              <li>
                <Check aria-hidden="true" /> Explained recommendations
              </li>
              <li>
                <Check aria-hidden="true" /> Exact printing details
              </li>
              <li>
                <Check aria-hidden="true" /> Internal seller offers
              </li>
            </ul>
          </div>

          <div
            className="buyer-plan"
            role="img"
            aria-label="Illustrative deck upgrade plan"
          >
            <div className="buyer-plan__header">
              <div>
                <span className="buyer-plan__status" aria-hidden="true" />
                Upgrade plan
              </div>
              <small>Illustrative preview</small>
            </div>
            <div className="buyer-plan__deck">
              <div>
                <span>DECK</span>
                <strong>Friday Night Midrange</strong>
              </div>
              <span>60 cards</span>
            </div>
            <div className="buyer-plan__goal">
              <Target aria-hidden="true" />
              <div>
                <span>PRIMARY GOAL</span>
                <strong>Improve consistency</strong>
              </div>
              <BadgeCheck aria-hidden="true" />
            </div>
            <div className="buyer-plan__suggestions">
              <article>
                <span className="buyer-plan__card" aria-hidden="true">
                  A
                </span>
                <div>
                  <small>Suggested role</small>
                  <strong>Early interaction</strong>
                  <p>Supports the plan before turn three.</p>
                </div>
                <span className="buyer-plan__ready">Review</span>
              </article>
              <article>
                <span
                  className="buyer-plan__card buyer-plan__card--blue"
                  aria-hidden="true"
                >
                  B
                </span>
                <div>
                  <small>Suggested role</small>
                  <strong>Flexible threat</strong>
                  <p>Keeps pressure without narrowing the curve.</p>
                </div>
                <span className="buyer-plan__ready">Review</span>
              </article>
            </div>
            <div className="buyer-plan__footer">
              <div>
                <ListChecks aria-hidden="true" />
                <span>
                  <strong>2 changes</strong>
                  Ready to compare
                </span>
              </div>
              <span>
                Check offers <ArrowRight aria-hidden="true" />
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="buyer-bridge">
        <div className="shell buyer-bridge__inner">
          <p className="eyebrow">One connected path</p>
          <p>
            The buying decision starts before the cart. TCGRec keeps the deck
            goal, recommendation, printing, and offer in view as you move.
          </p>
        </div>
      </section>

      <section className="content-section buyer-path" id="buyer-path">
        <div className="shell">
          <div className="buyer-section-heading">
            <div>
              <p className="eyebrow">From deck list to card list</p>
              <h2>Improve first. Purchase second.</h2>
            </div>
            <p>
              Every step answers a different question, so a promising upgrade
              does not become an accidental purchase.
            </p>
          </div>
          <div className="buyer-path__grid">
            {buyerPath.map(({ icon: Icon, ...step }) => (
              <article key={step.title}>
                <div className="buyer-path__top">
                  <span>{step.number}</span>
                  <Icon aria-hidden="true" />
                </div>
                <h3>{step.title}</h3>
                <p>{step.description}</p>
                <Link href={step.href}>
                  {step.label} <ArrowRight aria-hidden="true" />
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="content-section content-section--tint buyer-decisions">
        <div className="shell buyer-decisions__grid">
          <div className="buyer-decisions__heading">
            <p className="eyebrow">Four decisions, kept in order</p>
            <h2>A better buy starts with a better question.</h2>
            <p>
              Use the tools separately for a quick answer, or follow the whole
              path when a deck needs careful changes.
            </p>
            <Link className="button button--outline" href="/recommendations">
              Find an upgrade <ArrowRight aria-hidden="true" />
            </Link>
          </div>
          <ol>
            {decisions.map(({ icon: Icon, title, text }, index) => (
              <li key={title}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <Icon aria-hidden="true" />
                <div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="buyer-confidence">
        <div className="shell buyer-confidence__grid">
          <div>
            <p className="eyebrow eyebrow--mint">Buy with context</p>
            <h2>Know what you are looking at before it reaches the cart.</h2>
          </div>
          <div className="buyer-confidence__cards">
            <article>
              <Search aria-hidden="true" />
              <h3>Printing stays specific</h3>
              <p>
                Set, collector number, finish, condition, and card imagery help
                distinguish the copy you want from another version of the card.
              </p>
            </article>
            <article>
              <ShieldCheck aria-hidden="true" />
              <h3>Prices keep their labels</h3>
              <p>
                Catalog reference prices remain separate from purchasable TCGRec
                seller offers, so you can see which is which.
              </p>
            </article>
            <article>
              <ShoppingCart aria-hidden="true" />
              <h3>Your list can wait</h3>
              <p>
                Keep exact cards and quantities in a browser shopping list,
                including cards without an available internal offer.
              </p>
            </article>
          </div>
        </div>
      </section>

      <section className="buyer-final">
        <div className="shell buyer-final__inner">
          <p className="eyebrow">Make the next card count</p>
          <h2>Start with the deck. End with a smarter cart.</h2>
          <p>
            Import what you play, decide what should improve, then shop the
            exact cards that make sense for the plan.
          </p>
          <div>
            <Link className="button" href="/deck-builder">
              Improve my deck <ArrowRight aria-hidden="true" />
            </Link>
            <Link className="button button--outline" href="/shopping-list">
              Open my shopping list
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
