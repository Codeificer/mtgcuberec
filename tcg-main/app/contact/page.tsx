import { ContactForm } from "@/components/contact-form";
import { getSitePage } from "@/lib/site-pages.mjs";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const page = await getSitePage("contact");
  return page
    ? { title: page.seoTitle, description: page.seoDescription }
    : { title: "Contact TCGRec" };
}

export default async function ContactPage() {
  const page = await getSitePage("contact");
  if (!page) return null;

  return (
    <>
      <section className="page-hero contact-hero">
        <div className="shell simple-page">
          <p className="eyebrow eyebrow--mint">{page.eyebrow}</p>
          <h1>{page.title}</h1>
          <p>{page.description}</p>
        </div>
      </section>
      <section className="content-section content-section--tint">
        <div className="shell contact-layout">
          <aside className="contact-guidance" aria-label="Contact guidance">
            <p className="eyebrow">Start the conversation</p>
            <h2>Help us route your note.</h2>
            <p>
              Product ideas, game requests, support questions, and partnership
              proposals are all welcome. Please don’t include passwords,
              verification codes, or payment information.
            </p>
            <div className="contact-guidance__sections">
              {page.sections.map((section) => (
                <section key={section.title}>
                  <h3>{section.title}</h3>
                  <p>{section.body}</p>
                </section>
              ))}
            </div>
          </aside>
          <ContactForm />
        </div>
      </section>
    </>
  );
}
