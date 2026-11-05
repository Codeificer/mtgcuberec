import type { Metadata } from 'next';
import Link from 'next/link';
import { CookieSettingsButton } from '@/components/cookie-consent-banner';
import { mtgConsentConfig } from '@/lib/cookie-consent';

export const metadata: Metadata = {
  title: 'Privacy and cookie settings | MTGCubeRec',
  description:
    'Learn how MTGCubeRec uses cookies and browser storage, and manage optional categories.',
};

export default function PrivacyPage() {
  return (
    <div className="container max-w-5xl py-12 md:py-16">
      <div className="max-w-3xl">
        <p className="text-sm font-semibold uppercase tracking-widest text-primary">
          Privacy and storage
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight md:text-5xl">
          Clear choices, site-specific details
        </h1>
        <p className="mt-5 text-base leading-7 text-muted-foreground">
          MTGCubeRec uses strictly necessary technologies for security and services you request.
          Functional, analytics, and marketing categories are off until you choose otherwise. You
          can change or withdraw your choice at any time.
        </p>
        <div className="mt-6 inline-flex rounded-md border px-4 py-3">
          <CookieSettingsButton />
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Choices apply to this browser for six months and are requested again when the declared
          purposes materially change. Global Privacy Control keeps marketing off. MTGCubeRec does
          not currently load marketing trackers.
        </p>
      </div>

      <section className="mt-12" aria-labelledby="categories-heading">
        <h2 id="categories-heading" className="text-2xl font-bold">
          Categories
        </h2>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {mtgConsentConfig.categories.map((category) => (
            <article key={category.key} className="rounded-xl border p-5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-semibold">{category.title}</h3>
                <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium">
                  {category.required ? 'Always active' : 'Optional'}
                </span>
              </div>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{category.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-12" aria-labelledby="technology-heading">
        <h2 id="technology-heading" className="text-2xl font-bold">
          Cookies and browser storage used by this site
        </h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          This catalog belongs to MTGCubeRec. TCGRec maintains a separate catalog and a separate
          browser choice on its own origin.
        </p>
        <div className="mt-5 overflow-x-auto rounded-xl border">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-muted/60">
              <tr>
                <th className="p-4 font-semibold">Technology</th>
                <th className="p-4 font-semibold">Category</th>
                <th className="p-4 font-semibold">Purpose</th>
                <th className="p-4 font-semibold">Duration</th>
              </tr>
            </thead>
            <tbody>
              {mtgConsentConfig.technologies.map((technology) => (
                <tr className="border-t" key={technology.id}>
                  <td className="p-4 align-top">
                    <strong className="block">{technology.name}</strong>
                    <span className="text-xs text-muted-foreground">
                      {technology.provider} · {technology.kind}
                    </span>
                  </td>
                  <td className="p-4 align-top capitalize">{technology.category}</td>
                  <td className="p-4 align-top text-muted-foreground">{technology.purpose}</td>
                  <td className="p-4 align-top text-muted-foreground">{technology.duration}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-12 max-w-3xl space-y-5 text-sm leading-7 text-muted-foreground">
        <div>
          <h2 className="text-xl font-bold text-foreground">Other information</h2>
          <p className="mt-2">
            Account, cube, draft, community, and support information submitted to the service is
            processed to provide those features, protect the service, answer requests, and meet
            legal obligations. Browser consent controls do not delete server-side account or
            transaction records.
          </p>
        </div>
        <div>
          <h2 className="text-xl font-bold text-foreground">Your requests</h2>
          <p className="mt-2">
            To ask about access, correction, deletion, or another privacy concern, use the{' '}
            <Link className="font-medium text-foreground underline" href="/contact">
              contact page
            </Link>
            . Applicable rights and exceptions depend on where you live and the reason the
            information is processed.
          </p>
        </div>
        <p className="text-xs">Effective October 26, 2026.</p>
      </section>
    </div>
  );
}
