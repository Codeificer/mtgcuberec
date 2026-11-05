import Link from "next/link";
import { getSitePage } from "@/lib/site-pages.mjs";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const page = await getSitePage("terms");
  return page
    ? { title: page.seoTitle, description: page.seoDescription }
    : { title: "TCGRec Terms" };
}

const terms = [
  {
    title: "Using TCGRec",
    body: "TCGRec provides card discovery, deck-building, editorial, recommendation, shopping-list, and marketplace tools. Live user offers identify an exact printing, finish, language, condition, quantity, and seller price. Marketplace checkout is currently a sandbox: it creates test orders and held test payouts but does not charge real money.",
  },
  {
    title: "Seller terms and prohibited items",
    body: "Sellers must own every listed copy, describe printing and condition accurately, publish only lawful authentic trading cards, maintain a valid return address and shipping profile, ship within the stated handling window, and honor the displayed return policy. Counterfeits, stolen goods, undisclosed proxies, altered cards presented as original, recalled or unlawful products, and items that infringe third-party rights are prohibited. TCGRec may hold or remove offers, suspend sellers, preserve open orders for review, and retain audit records needed for safety and disputes.",
  },
  {
    title: "Orders, returns, and disputes",
    body: "A seller group is checked out separately. Price, stock, shipping, and totals are revalidated before an order is accepted. Buyers must review any change. Sandbox orders can be fulfilled and tracked for testing, but do not create a real payment obligation. Production payment, tax, payout, refund, return, and dispute terms will be published and accepted before real-money marketplace checkout is enabled.",
  },
  {
    title: "Accounts and shared sign-in",
    body: "Account entry is provided by MTGCubeRec’s passwordless email or SMS flow. Its account and session rules apply when you sign in. You are responsible for access to your email address or phone and for activity performed through your session. Do not create or operate additional accounts to evade a restriction, marketplace safeguard, or prior enforcement action. TCGRec may compare first-party security, account, address, order, and listing signals during a manual abuse review as described in the privacy notice.",
  },
  {
    title: "Your submissions",
    body: "You retain responsibility for deck lists, feedback, and other material you submit. You allow TCGRec to process that material only as needed to provide the requested feature, respond to you, protect the service, and improve the experience. Do not submit confidential information or content you do not have a right to use.",
  },
  {
    title: "Recommendations, prices, and rulings",
    body: "Recommendations, scores, articles, cached reference prices, and shopping-list estimates are informational. A labeled live TCGRec offer is distinct from those references and remains subject to server revalidation. Third-party searches and exports may not preserve every printing or condition choice. Verify printing, condition, shipping, taxes, fees, seller terms, card legality, and game rules before acting.",
  },
  {
    title: "Acceptable use",
    body: "Do not misuse the service, attempt unauthorized access, interfere with other users, overwhelm endpoints, scrape protected data, distribute malware, impersonate others, or use TCGRec to violate law or third-party rights. Automated access requires prior written permission unless a published interface expressly permits it.",
  },
  {
    title: "Intellectual property",
    body: "TCGRec’s original interface, copy, and software are protected by applicable rights. Trading card game names, rules, card text, artwork, and other third-party material belong to their respective owners. Displayed Magic imagery is attributed to its artist, Wizards of the Coast, and Scryfall where used.",
  },
  {
    title: "Availability and warranties",
    body: "The service is provided as available and may contain errors, interruptions, or outdated demonstration content. To the extent permitted by law, TCGRec disclaims implied warranties and does not guarantee uninterrupted availability, accuracy, fitness for a particular purpose, or any result from using a recommendation.",
  },
  {
    title: "Changes and enforcement",
    body: "Features may change or be discontinued. Access may be limited when reasonably necessary to protect users, the service, or third parties. Updated terms will appear here with a revised effective date; continuing to use TCGRec after an update means the revised terms apply going forward.",
  },
];

export default async function TermsPage() {
  const page = await getSitePage("terms");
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
        </div>
      </section>
      <section className="content-section content-section--tint">
        <div className="shell legal-shell">
          <p className="legal-meta">
            Effective October 26, 2026 · Please read these terms before using
            TCGRec
          </p>
          <div className="legal-cms-grid" aria-label="Terms summary">
            {page.sections.map((section) => (
              <section key={section.title}>
                <h2>{section.title}</h2>
                <p>{section.body}</p>
              </section>
            ))}
          </div>
          <div className="terms-list">
            {terms.map((term, index) => (
              <section key={term.title}>
                <span aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <h2>{term.title}</h2>
                  <p>{term.body}</p>
                </div>
              </section>
            ))}
          </div>
          <aside className="legal-contact">
            <div>
              <p className="eyebrow">Questions about these terms?</p>
              <h2>We’ll help clarify.</h2>
            </div>
            <Link className="button" href="/contact">
              Contact TCGRec
            </Link>
          </aside>
        </div>
      </section>
    </>
  );
}
