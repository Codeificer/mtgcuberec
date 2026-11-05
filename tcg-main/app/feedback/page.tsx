import type { Metadata } from "next";
import { ProductFeedbackForm } from "@/components/product-feedback-form";

export const metadata: Metadata = {
  title: "Share product feedback",
  description:
    "Report a problem or suggest a feature directly to the TCGRec product team.",
};

export default function FeedbackPage() {
  return (
    <>
      <section className="page-hero feedback-hero">
        <div className="shell simple-page">
          <p className="eyebrow eyebrow--mint">Built with players</p>
          <h1>Help shape what TCGRec becomes next.</h1>
          <p>
            Report a rough edge or pitch a feature in a few plain-language
            prompts. Your feedback lands in the same product queue our team uses
            every day.
          </p>
        </div>
      </section>
      <section className="content-section content-section--tint">
        <div className="shell feedback-layout">
          <aside className="feedback-guidance">
            <p className="eyebrow">Useful beats perfect</p>
            <h2>You don’t need to write a ticket.</h2>
            <p>
              Tell us what you were trying to accomplish. We’ll handle the
              product language, reproduction notes, and triage from there.
            </p>
            <ul>
              <li>
                <strong>For bugs:</strong> say what you tapped and what
                happened.
              </li>
              <li>
                <strong>For ideas:</strong> tell us the job you wish were
                easier.
              </li>
              <li>
                <strong>For follow-up:</strong> we’ll use your verified account
                email.
              </li>
            </ul>
          </aside>
          <ProductFeedbackForm />
        </div>
      </section>
    </>
  );
}
