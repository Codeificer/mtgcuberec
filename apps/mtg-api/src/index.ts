/**
 * MTG API — entry point
 * Standalone Hono HTTP service. Does NOT share database or internals with core-rec.
 */

import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { prettyJSON } from "hono/pretty-json";
import type { AppVariables } from "./types";
import { cardsRouter } from "./routes/cards";
import { analysesRouter } from "./routes/analyses";
import { setsRouter } from "./routes/sets";
import { jobsRouter } from "./routes/jobs";
import { adminRouter } from "./routes/admin";
import { replacementsQueryRouter } from "./routes/replacements";
import { evaluationsRouter } from "./routes/evaluations";
import { outputVersionsRouter } from "./routes/output-versions";
import { ontologyRouter } from "./routes/ontology";
import { keywordSynergiesRouter } from "./routes/keyword-synergies";
import { errorHandler } from "./middleware/error-handler";
import { authMiddleware } from "./middleware/auth";

const app = new Hono<{ Variables: AppVariables }>();

// ── Global middleware ────────────────────────────────────────────────────────
app.use("*", logger());
app.use("*", prettyJSON());
app.use(
  "*",
  cors({
    origin: process.env.ALLOWED_ORIGINS?.split(",") ?? ["*"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization", "Idempotency-Key"],
  })
);

// ── Health check (unauthenticated) ───────────────────────────────────────────
app.get("/health", (c) =>
  c.json({
    status: "ok",
    service: "mtg-api",
    version: "1.0",
    timestamp: new Date().toISOString(),
  })
);

// ── OpenAPI schema (stub — to be generated) ───────────────────────────────────
app.get("/openapi.json", (c) =>
  c.json({
    openapi: "3.1.0",
    info: { title: "MTG Analysis Service API", version: "1.0.0" },
    paths: {},
    note: "Full OpenAPI spec generated at build time",
  })
);

// ── API v1 (authenticated) ───────────────────────────────────────────────────
const v1 = new Hono<{ Variables: AppVariables }>();
v1.use("*", authMiddleware);

// Card and replacement read API (§15.2)
v1.route("/cards", cardsRouter);
v1.route("/sets", setsRouter);

// Replacements runtime query (§16.9)
v1.route("/replacements", replacementsQueryRouter);

// Cube/deck analysis API (§15.3)
v1.route("/analyses", analysesRouter);

// Job status + events (§15.4)
v1.route("/jobs", jobsRouter);

// Evaluations (§24.7)
v1.route("/evaluations", evaluationsRouter);

// Output versions (§24.5)
v1.route("/outputs", outputVersionsRouter);
v1.route("/output-versions", outputVersionsRouter);

// Admin API (§15.4) — scoring, review queue, Scryfall sync, sets, cards reprocess
v1.route("/admin", adminRouter);

// Ontology, semantic inspector, scoring preview, subset runs (§24.4, §13.3, §13.4, §24.6)
v1.route("/admin/ontology", ontologyRouter);
v1.route("/admin/scoring", ontologyRouter);   // /admin/scoring/preview is on ontologyRouter
v1.route("/admin/subset-runs", ontologyRouter);
v1.route("/admin/cards", ontologyRouter);     // /admin/cards/:id/semantics + override
v1.route("/admin/keyword-synergies", keywordSynergiesRouter);

app.route("/v1", v1);

// ── Error handler ────────────────────────────────────────────────────────────
app.onError(errorHandler);

// ── 404 ──────────────────────────────────────────────────────────────────────
app.notFound((c) =>
  c.json({ code: "NOT_FOUND", message: "Endpoint not found" }, 404)
);

// ── Start server ─────────────────────────────────────────────────────────────
const PORT = parseInt(process.env.PORT ?? "4001", 10);

serve({ fetch: app.fetch, port: PORT }, (info) => {
  console.log(`MTG API listening on http://localhost:${info.port}`);
});

export { app };
