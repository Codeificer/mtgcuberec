import { AlertCircle, CheckCircle2 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata = { title: "System health" };

async function probe(name: string, baseUrl: string, path: string) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
  const startedAt = Date.now();
  try {
    const response = await fetch(new URL(path, baseUrl), {
      cache: "no-store",
      signal: controller.signal,
    });
    return {
      name,
      ok: response.ok,
      status: response.status,
      latency: Date.now() - startedAt,
    };
  } catch {
    return { name, ok: false, status: null, latency: Date.now() - startedAt };
  } finally {
    clearTimeout(timeout);
  }
}

export default async function SystemPage() {
  await requireAdmin("/system");
  const databaseStarted = Date.now();
  let database = {
    name: "Application database",
    ok: true,
    status: 200 as number | null,
    latency: 0,
  };
  try {
    await db.$queryRaw`SELECT 1`;
    database.latency = Date.now() - databaseStarted;
  } catch {
    database = {
      name: "Application database",
      ok: false,
      status: null,
      latency: Date.now() - databaseStarted,
    };
  }
  const services = await Promise.all([
    Promise.resolve(database),
    probe(
      "MTGCubeRec account authority",
      process.env.MTGCUBEREC_URL ?? "http://localhost:3001",
      "/api/auth/session",
    ),
    probe(
      "TCGRec public site",
      process.env.TCGREC_URL ?? "http://localhost:3003",
      "/",
    ),
    probe(
      "MTG recommendation API",
      process.env.MTG_API_URL ?? "http://localhost:4001",
      "/health",
    ),
    probe(
      "Commerce backend",
      process.env.MEDUSA_BACKEND_URL ?? "http://localhost:9000",
      "/health",
    ),
    probe(
      "Content management",
      process.env.STRAPI_URL ?? "http://localhost:1337",
      "/_health",
    ),
  ]);
  return (
    <>
      <PageHeader
        eyebrow="Infrastructure"
        title="System health"
        description="Server-side reachability checks for TCGRec’s critical dependencies. Credentials and response bodies are never exposed."
      />
      <section className="health-grid">
        {services.map((service) => (
          <article
            className={`health-card ${service.ok ? "health-card--ok" : "health-card--down"}`}
            key={service.name}
          >
            {service.ok ? <CheckCircle2 /> : <AlertCircle />}
            <div>
              <h2>{service.name}</h2>
              <p>{service.ok ? "Operational" : "Unavailable"}</p>
            </div>
            <dl>
              <div>
                <dt>HTTP</dt>
                <dd>{service.status ?? "—"}</dd>
              </div>
              <div>
                <dt>Latency</dt>
                <dd>{service.latency} ms</dd>
              </div>
            </dl>
          </article>
        ))}
      </section>
      <section className="panel security-panel">
        <h2>Security posture</h2>
        <ul>
          <li>Bound to loopback by default on port 3004</li>
          <li>
            Shared OTP authentication with fresh role, grant, and site-ban
            checks
          </li>
          <li>
            Capability and hierarchy enforcement on every moderation mutation
          </li>
          <li>Optional administrator email allowlist</li>
          <li>Same-origin mutation enforcement and validated inputs</li>
          <li>Append-only audit events for material changes</li>
          <li>No indexing, framing, caching, or public-site navigation</li>
        </ul>
      </section>
    </>
  );
}
