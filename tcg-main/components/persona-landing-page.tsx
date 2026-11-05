import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Layers3,
  ScanSearch,
  Sparkles,
} from "lucide-react";
import type { PersonaLanding } from "@/lib/persona-landings";

export function PersonaLandingPage({ landing }: { landing: PersonaLanding }) {
  return (
    <main className={`persona-landing persona-landing--${landing.slug}`}>
      <section className="persona-hero">
        <div className="shell persona-hero__grid">
          <div>
            <p className="eyebrow eyebrow--mint">{landing.eyebrow}</p>
            <h1>{landing.title}</h1>
            <p className="persona-hero__lede">{landing.description}</p>
            <div className="persona-actions">
              <Link className="button" href={landing.primaryCta.href}>
                {landing.primaryCta.label}
                <ArrowRight />
              </Link>
              <Link
                className="button button--outline"
                href={landing.secondaryCta.href}
              >
                {landing.secondaryCta.label}
              </Link>
            </div>
            <p className="persona-proof">
              <BadgeCheck />
              {landing.proof}
            </p>
          </div>
          <div className="persona-hero__art" aria-hidden="true">
            <span>
              <ScanSearch />
            </span>
            <span>
              <Layers3 />
            </span>
            <span>
              <Sparkles />
            </span>
          </div>
        </div>
      </section>
      <section className="content-section">
        <div className="shell">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Built around your job</p>
              <h2>Less translation between tools.</h2>
            </div>
          </div>
          <div className="persona-feature-grid">
            {landing.features.map((feature, index) => (
              <article key={feature.title}>
                <span>0{index + 1}</span>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="content-section content-section--tint">
        <div className="shell persona-steps">
          <div>
            <p className="eyebrow">A short path to value</p>
            <h2>Start with what you already know.</h2>
            <p>
              TCGRec keeps the workflow focused on the next useful decision.
            </p>
          </div>
          <ol>
            {landing.steps.map((step, index) => (
              <li key={step.title}>
                <span>{index + 1}</span>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.description}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section className="content-section">
        <div className="shell persona-final">
          <p className="eyebrow">Try the workflow</p>
          <h2>{landing.title}</h2>
          <p>{landing.note}</p>
          <Link className="button" href={landing.primaryCta.href}>
            {landing.primaryCta.label}
            <ArrowRight />
          </Link>
        </div>
      </section>
    </main>
  );
}
