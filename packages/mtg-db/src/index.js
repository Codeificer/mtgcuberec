"use strict";
/**
 * @repo/mtg-db
 * Database client singleton for the MTG Analysis Service.
 * Only imported by mtg-api and mtg-analysis-worker. NOT exported to consumer sites.
 *
 * NOTE: Prisma types (Card, Job, etc.) are available after running:
 *   npm run db:generate (in this package)
 *
 * Until then, Prisma will use the installed @prisma/client from core-rec's
 * node_modules. Run `prisma generate --schema=./prisma/schema.prisma` before
 * building this package in production.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.PrismaClient = void 0;
exports.getMtgDb = getMtgDb;
const mtg_client_1 = require("../node_modules/.prisma/mtg-client");
Object.defineProperty(exports, "PrismaClient", { enumerable: true, get: function () { return mtg_client_1.PrismaClient; } });
let _prisma;
/**
 * Build the database URL with connection pool parameters appended.
 *
 * `connection_limit` — caps the pool size so the worker never holds more
 *   open connections than Postgres is willing to keep alive.
 *   Defaults to WORKER_CONCURRENCY + 2 (headroom for admin queries) when
 *   running as the worker, or 5 for the API.  Override via DB_POOL_SIZE.
 *
 * `pool_timeout` — seconds Prisma waits for a free connection before
 *   throwing.  Defaults to 30s; override via DB_POOL_TIMEOUT.
 *
 * `connect_timeout` — seconds for the initial TCP handshake.
 *   Defaults to 10s; override via DB_CONNECT_TIMEOUT.
 *
 * These parameters prevent the "Error { kind: Closed, cause: None }" spam
 * caused by Prisma holding idle connections that Postgres has already closed
 * server-side due to its own keepalive / idle_in_transaction_session_timeout.
 */
function buildDatabaseUrl() {
    const base = process.env.MTG_DATABASE_URL ?? process.env.DATABASE_URL ?? "";
    const poolSize = process.env.DB_POOL_SIZE
        ?? String((parseInt(process.env.WORKER_CONCURRENCY ?? "26", 10)) + 2);
    const poolTimeout = process.env.DB_POOL_TIMEOUT ?? "30";
    const connectTimeout = process.env.DB_CONNECT_TIMEOUT ?? "10";
    try {
        const url = new URL(base);
        // Only set if not already present in the base URL
        if (!url.searchParams.has("connection_limit")) {
            url.searchParams.set("connection_limit", poolSize);
        }
        if (!url.searchParams.has("pool_timeout")) {
            url.searchParams.set("pool_timeout", poolTimeout);
        }
        if (!url.searchParams.has("connect_timeout")) {
            url.searchParams.set("connect_timeout", connectTimeout);
        }
        return url.toString();
    }
    catch {
        // If the URL is malformed, return it as-is and let Prisma surface the error
        return base;
    }
}
function getMtgDb() {
    if (!_prisma) {
        _prisma = new mtg_client_1.PrismaClient({
            datasources: {
                db: { url: buildDatabaseUrl() },
            },
            log: process.env.NODE_ENV === "development"
                ? ["query", "error", "warn"]
                : ["error"],
        });
    }
    return _prisma;
}
//# sourceMappingURL=index.js.map