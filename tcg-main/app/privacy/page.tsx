import Link from "next/link";
import {
  Contact,
  Database,
  KeyRound,
  Mail,
  ShoppingCart,
  SlidersHorizontal,
} from "lucide-react";
import { PrivacySettings } from "@/components/privacy-settings";
import { getSitePage } from "@/lib/site-pages.mjs";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const page = await getSitePage("privacy");
  return page
    ? { title: page.seoTitle, description: page.seoDescription }
    : { title: "TCGRec Privacy" };
}

const dataUses = [
  {
    icon: Database,
    title: "Deck drafts, shopping lists, and preferences",
    body: "Deck drafts and your printing-aware shopping list stay in this browser when functional storage is enabled. Privacy choices and your selected navigation game are stored locally so the site can honor them.",
  },
  {
    icon: KeyRound,
    title: "Shared account identity",
    body: "Sign-in and account verification are handled by MTGCubeRec. TCGRec can read the resulting session identity, but does not run a separate user database or collect your password.",
  },
  {
    icon: Mail,
    title: "Messages you send",
    body: "The contact form sends the name, email address, topic, and message you provide to the TCGRec team through its configured email service. Do not include passwords, codes, or payment details.",
  },
  {
    icon: ShoppingCart,
    title: "Shop cart, marketplace orders, and selling",
    body: "The commerce service stores platform items and seller offers in fulfillment groups linked to this browser by a strictly necessary cookie. Checkout processes contact and shipping details for fulfillment. When you add a card from a disclosed affiliate page, its first-party partner code and landing path are stored with that cart line and purchase record; this does not change price or seller ranking. Seller onboarding processes public shop details, service contact, return and shipping settings, listing history, inventory adjustments, fulfillment, and payout readiness. Addresses and payout references are never included in public offer responses. Marketplace payments are sandbox-only today.",
  },
  {
    icon: Contact,
    title: "Content and service requests",
    body: "Public page copy may be retrieved server-side from the shared CMS. Opening a member invite stores a random 30-day first-party referral cookie; only a one-way token hash, visit counts, and a new-account conversion are retained, without exposing the new member to the referrer. Successful sign-ins may retain expiring security identifiers for an IP address, network, device cookie, and browser fingerprint. A one-way value supports matching; the exact value is separately encrypted for authorized fraud and ban-evasion review and expires with the record. Standard hosting logs may also include technical request data for security and reliability.",
  },
];

export default async function PrivacyPage() {
  const page = await getSitePage("privacy");
  if (!page) return null;

  return (
    <>
      <section className="page-hero legal-hero">
        <div className="shell legal-hero__inner">
          <div>
            <p className="eyebrow eyebrow--mint">{page.eyebrow}</p>
            <h1>{page.title}</h1>
            <p>{page.description}</p>
          </div>
          <a className="button" href="#privacy-settings">
            <SlidersHorizontal size={18} /> Manage privacy settings
          </a>
        </div>
      </section>

      <section className="content-section content-section--tint">
        <div className="shell legal-shell">
          <p className="legal-meta">
            Effective October 27, 2026 · Plain-language summary
          </p>
          <div className="legal-cms-grid" aria-label="Privacy summary">
            {page.sections.map((section) => (
              <section key={section.title}>
                <h2>{section.title}</h2>
                <p>{section.body}</p>
              </section>
            ))}
          </div>

          <section
            className="legal-section"
            aria-labelledby="information-heading"
          >
            <p className="eyebrow">What TCGRec handles</p>
            <h2 id="information-heading">Information, purpose, and location</h2>
            <div className="privacy-data-grid">
              {dataUses.map(({ icon: Icon, title, body }) => (
                <article key={title}>
                  <span>
                    <Icon aria-hidden="true" />
                  </span>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </article>
              ))}
            </div>
          </section>

          <PrivacySettings />

          <div className="legal-prose">
            <section>
              <h2>Analytics and advertising</h2>
              <p>
                TCGRec does not currently load analytics or marketing trackers.
                Those controls are available now so your choice is explicit
                before either category is introduced. Allowing a category does
                not mean a provider is active. If your browser sends Global
                Privacy Control, TCGRec keeps marketing off. The first-party
                sign-in security signals described above are used for fraud
                prevention, not analytics or advertising.
              </p>
            </section>
            <section>
              <h2>Retention and deletion</h2>
              <p>
                Local deck drafts and shopping-list entries remain until you
                clear them, clear browser data, or disable functional storage
                above. Your selected navigation game remains until you choose
                another game or clear site data. Contact messages remain in the
                team’s email systems only as long as reasonably needed to
                answer, maintain records, prevent abuse, or meet legal
                obligations. Referral visit records and attributed account
                conversions may remain for aggregate program reporting; the
                browser attribution cookie expires after 30 days or is removed
                after account verification. Marketplace inventory, order
                snapshots, adjustments, moderation actions, disputes, and payout
                audit records may be retained after a listing or seller profile
                closes when needed for fulfillment, fraud prevention,
                accounting, or legal obligations. Account-risk identifiers
                expire after 180 days by default and are refreshed only when
                observed again at a successful sign-in.
              </p>
            </section>
            <section>
              <h2>Your choices</h2>
              <p>
                You can update browser preferences above, clear site data
                through your browser, and manage account information through
                MTGCubeRec. To ask about a message you submitted or another
                privacy concern, use the{" "}
                <Link href="/contact">contact form</Link>.
              </p>
            </section>
            <section>
              <h2>Changes to this notice</h2>
              <p>
                This page may be updated as TCGRec adds providers or changes how
                data is handled. Material changes will be reflected in the
                effective date and in these disclosures.
              </p>
            </section>
          </div>
        </div>
      </section>
    </>
  );
}
