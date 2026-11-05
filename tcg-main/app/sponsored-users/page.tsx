import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  MessageSquareHeart,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { ProductFeedbackForm } from "@/components/product-feedback-form";

export const metadata: Metadata = {
  title: "Sponsored user program",
  description:
    "Create a free TCGRec account, try new product ideas, and help shape what we build next.",
};

const promises = [
  {
    icon: Sparkles,
    title: "Try what’s new",
    body: "Explore new tools and in-progress improvements as they become available.",
  },
  {
    icon: MessageSquareHeart,
    title: "Talk to the product team",
    body: "Report friction or request a feature without learning issue-tracker jargon.",
  },
  {
    icon: Users,
    title: "Build for real players",
    body: "Your day-to-day card and deck workflows help us choose what matters most.",
  },
];

export default function SponsoredUsersPage() {
  return (
    <>
      <section className="sponsored-hero">
        <div className="shell sponsored-hero__grid">
          <div>
            <p className="eyebrow eyebrow--mint">
              TCGRec sponsored user program
            </p>
            <h1>
              Use TCGRec.
              <br />
              <em>Help us build it.</em>
            </h1>
            <p className="sponsored-hero__lede">
              Create a free account, put new features through real play, and
              tell us what would make collecting, building, and buying easier.
            </p>
            <div className="sponsored-hero__actions">
              <Link
                className="button"
                href="/auth/signup?returnTo=%2Fsponsored-users"
              >
                Join with a free account <ArrowRight aria-hidden="true" />
              </Link>
              <a href="#share-feedback" className="button button--outline">
                I’m already a member
              </a>
            </div>
            <p className="sponsored-hero__note">
              <ShieldCheck aria-hidden="true" /> Passwordless signup. No payment
              required. Leave whenever you like.
            </p>
          </div>
          <div className="sponsored-hero__art" aria-hidden="true">
            <span className="sponsored-card sponsored-card--one">IDEA</span>
            <span className="sponsored-card sponsored-card--two">TEST</span>
            <span className="sponsored-card sponsored-card--three">SHIP</span>
            <i />
            <i />
            <i />
          </div>
        </div>
      </section>

      <section className="sponsored-promises">
        <div className="shell">
          <div className="sponsored-promises__heading">
            <p className="eyebrow">A direct line into the roadmap</p>
            <h2>Your experience becomes product direction.</h2>
          </div>
          <div className="sponsored-promise-grid">
            {promises.map(({ icon: Icon, title, body }) => (
              <article key={title}>
                <span>
                  <Icon aria-hidden="true" />
                </span>
                <h3>{title}</h3>
                <p>{body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="sponsored-feedback" id="share-feedback">
        <div className="shell feedback-layout">
          <aside className="feedback-guidance">
            <p className="eyebrow">Start here</p>
            <h2>One account. A much better feedback loop.</h2>
            <p>
              Once you’re signed in, choose “something isn’t working” or “I have
              an idea.” We’ll connect your note to the right site and the
              product team’s existing review queue.
            </p>
            <ol className="sponsored-steps">
              <li>
                <span>1</span>
                <div>
                  <strong>Create your account</strong>
                  <small>Verify once with an email or text code.</small>
                </div>
              </li>
              <li>
                <span>2</span>
                <div>
                  <strong>Try a real workflow</strong>
                  <small>Build, browse, search, shop, or explore.</small>
                </div>
              </li>
              <li>
                <span>3</span>
                <div>
                  <strong>Tell us what you noticed</strong>
                  <small>A few sentences are plenty.</small>
                </div>
              </li>
            </ol>
          </aside>
          <ProductFeedbackForm returnTo="/sponsored-users" />
        </div>
      </section>
    </>
  );
}
