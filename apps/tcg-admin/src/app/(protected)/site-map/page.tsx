import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Globe2,
  LockKeyhole,
  Map,
  Route,
  XCircle,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { RoutePreviewSelector } from "@/components/route-preview-selector";
import { requireAdmin } from "@/lib/auth";
import {
  ADMIN_SITE_MAP,
  flattenSiteMap,
  PUBLIC_SITE_MAP,
  ROUTE_ALIASES,
  routePreviewOptions,
  type SiteMapSection,
} from "@/lib/site-map.mjs";
import { readLatestTestResults } from "@/lib/test-results.mjs";

export const metadata = { title: "Site map" };

function RouteSections({
  sections,
  title,
  description,
  icon: Icon,
  baseUrl = "",
}: {
  sections: SiteMapSection[];
  title: string;
  description: string;
  icon: typeof Globe2;
  baseUrl?: string;
}) {
  const count = flattenSiteMap(sections).length;
  return (
    <section
      className="site-map-surface"
      aria-labelledby={`${title.toLowerCase().replaceAll(" ", "-")}-heading`}
    >
      <div className="site-map-surface__heading">
        <span>
          <Icon aria-hidden="true" />
        </span>
        <div>
          <p className="eyebrow">{count} page routes</p>
          <h2 id={`${title.toLowerCase().replaceAll(" ", "-")}-heading`}>
            {title}
          </h2>
          <p>{description}</p>
        </div>
      </div>
      <div className="site-map-groups">
        {sections.map((section) => (
          <article className="site-map-group" key={section.title}>
            <header>
              <div>
                <h3>{section.title}</h3>
                <p>{section.description}</p>
              </div>
              <span>{section.routes.length}</span>
            </header>
            <ul>
              {section.routes.map((route) => {
                const previews = routePreviewOptions(route.path);
                return (
                  <li key={route.path}>
                    <div>
                      <strong>{route.label}</strong>
                      <code>{route.path}</code>
                    </div>
                    <div className="site-map-route__actions">
                      <div className="site-map-route__badges">
                        {route.dynamic ? (
                          <span className="site-map-route__dynamic">
                            Dynamic
                          </span>
                        ) : null}
                        <span>{route.access}</span>
                      </div>
                      {previews.length ? (
                        <RoutePreviewSelector
                          baseUrl={baseUrl}
                          label={route.label}
                          options={previews}
                        />
                      ) : route.dynamic ? null : (
                        <a
                          className="site-map-route__link"
                          href={`${baseUrl}${route.path}`}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Open ${route.label} at ${route.path} in a new tab`}
                          title={`Open ${route.path} in a new tab`}
                        >
                          <ExternalLink aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </article>
        ))}
      </div>
    </section>
  );
}

export default async function SiteMapPage({
  searchParams,
}: {
  searchParams?: { tests?: string };
}) {
  await requireAdmin("/site-map");
  const publicCount = flattenSiteMap(PUBLIC_SITE_MAP).length;
  const adminCount = flattenSiteMap(ADMIN_SITE_MAP).length;
  const testReport = await readLatestTestResults();
  const selectedTestStatus =
    searchParams?.tests === "passed" || searchParams?.tests === "failed"
      ? searchParams.tests
      : null;
  const selectedTests = selectedTestStatus
    ? (testReport?.tests.filter(
        (result) => result.status === selectedTestStatus,
      ) ?? [])
    : [];

  return (
    <>
      <PageHeader
        eyebrow="Information architecture"
        title="TCGRec site map"
        description="The maintained route inventory for the public TCGRec experience and this protected administration console. Bracketed segments represent dynamic values, not literal URLs."
      />
      <section className="site-map-summary" aria-label="Site map summary">
        <article>
          <Globe2 aria-hidden="true" />
          <span>
            <strong>{publicCount}</strong>Public-site page routes
          </span>
        </article>
        <article>
          <LockKeyhole aria-hidden="true" />
          <span>
            <strong>{adminCount}</strong>Admin page routes
          </span>
        </article>
        <article>
          <Route aria-hidden="true" />
          <span>
            <strong>{ROUTE_ALIASES.length}</strong>Aliases and redirects
          </span>
        </article>
      </section>
      <section className="site-map-test-status" aria-labelledby="tests-heading">
        <div>
          <p className="eyebrow">Latest local run</p>
          <h2 id="tests-heading">TCGRec admin test cases</h2>
          <p>
            {testReport
              ? `Recorded ${new Date(testReport.generatedAt).toLocaleString()} from ${testReport.command}.`
              : "Run npm test -w tcg-admin to record case-level results on this machine."}
          </p>
        </div>
        <div className="site-map-test-status__counts">
          <a
            className="site-map-test-count site-map-test-count--passed"
            href="/site-map?tests=passed#test-results"
          >
            <CheckCircle2 aria-hidden="true" />
            <strong>{testReport?.passed ?? 0}</strong>
            <span>View passed</span>
          </a>
          <a
            className="site-map-test-count site-map-test-count--failed"
            href="/site-map?tests=failed#test-results"
          >
            <XCircle aria-hidden="true" />
            <strong>{testReport?.failed ?? 0}</strong>
            <span>View failed</span>
          </a>
        </div>
      </section>
      {selectedTestStatus ? (
        <section
          className="site-map-test-results"
          id="test-results"
          aria-labelledby="test-results-heading"
        >
          <div className="site-map-test-results__heading">
            <div>
              <p className="eyebrow">{selectedTests.length} test cases</p>
              <h2 id="test-results-heading">
                {selectedTestStatus === "passed" ? "Passed" : "Failed"} results
              </h2>
            </div>
            <a href="/site-map">Close results</a>
          </div>
          {selectedTests.length ? (
            <ol>
              {selectedTests.map((result, index) => (
                <li key={`${result.name}-${index}`}>
                  {selectedTestStatus === "passed" ? (
                    <CheckCircle2 aria-hidden="true" />
                  ) : (
                    <XCircle aria-hidden="true" />
                  )}
                  <span>{result.name}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="empty-state">
              {testReport
                ? `No ${selectedTestStatus} test cases were recorded.`
                : "No local test report has been recorded yet."}
            </p>
          )}
        </section>
      ) : null}
      <RouteSections
        sections={PUBLIC_SITE_MAP}
        title="Public TCGRec"
        description="Canonical pages and parameterized templates served by the port 3003 application."
        icon={Globe2}
        baseUrl="http://localhost:3003"
      />
      <section className="site-map-aliases" aria-labelledby="aliases-heading">
        <div className="site-map-surface__heading">
          <span>
            <Route aria-hidden="true" />
          </span>
          <div>
            <p className="eyebrow">Compatibility routes</p>
            <h2 id="aliases-heading">Aliases & redirects</h2>
            <p>
              Short links and retired URL shapes that resolve to the canonical
              public structure.
            </p>
          </div>
        </div>
        <div className="site-map-alias-list">
          {ROUTE_ALIASES.map((alias) => (
            <div key={alias.source}>
              <code>{alias.source}</code>
              <ArrowRight aria-hidden="true" />
              <code>{alias.destination}</code>
              <span>{alias.behavior}</span>
              <a
                className="site-map-route__link"
                href={`http://localhost:3003${alias.source}`}
                target="_blank"
                rel="noreferrer"
                aria-label={`Open compatibility route ${alias.source} in a new tab`}
                title={`Open ${alias.source} in a new tab`}
              >
                <ExternalLink aria-hidden="true" />
              </a>
            </div>
          ))}
        </div>
      </section>
      <RouteSections
        sections={ADMIN_SITE_MAP}
        title="TCGRec administration"
        description="Protected operations pages served by this loopback-only port 3004 application."
        icon={Map}
      />
    </>
  );
}
