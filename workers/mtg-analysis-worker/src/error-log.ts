/**
 * Structured error logger.
 *
 * Appends one JSON line per error to `worker-errors.log` in the process
 * working directory (i.e. the worker root when started via nodemon or npm start).
 *
 * Format per line:
 *   { "ts": "ISO8601", "level": "error"|"warn", "msg": "...", "jobId"?: "...",
 *     "jobType"?: "...", "prismaCode"?: "...", "clientVersion"?: "...",
 *     "meta"?: {...}, "errMsg": "...", "stack": "..." }
 *
 * To tail live:
 *   tail -f workers/mtg-analysis-worker/worker-errors.log
 *
 * To view as a table:
 *   cat workers/mtg-analysis-worker/worker-errors.log | jq -r '[.ts,.level,.jobType,.prismaCode,.msg] | @tsv'
 *
 * To see full detail for the last error:
 *   tail -1 workers/mtg-analysis-worker/worker-errors.log | jq .
 */

import fs from "fs";
import path from "path";

const LOG_PATH = process.env.WORKER_ERROR_LOG
  ?? path.join(process.cwd(), "worker-errors.log");

// Open the file in append mode once; keep the fd for the lifetime of the process.
let _fd: number | null = null;

function getFd(): number {
  if (_fd === null) {
    _fd = fs.openSync(LOG_PATH, "a");
  }
  return _fd;
}

// ── Intercept Prisma's own console.error output ───────────────────────────────
//
// Prisma emits `prisma:error ...` lines directly via console.error from inside
// its Rust query engine bridge — these never surface as thrown exceptions and
// therefore bypass every catch block in the worker.  We replace console.error
// with a wrapper that writes those lines to the log file (and still prints them
// to stderr so the terminal sees them too).
//
// We intercept lines that start with "prisma:" to avoid capturing unrelated
// console output from other libraries.  Both console.error and console.warn
// are patched because Prisma uses both depending on severity.
{
  const _originalConsoleError = console.error.bind(console);
  const _originalConsoleWarn  = console.warn.bind(console);

  const interceptPrisma = (
    level: "error" | "warn",
    original: (...a: unknown[]) => void,
    args: unknown[]
  ) => {
    const first = args[0];
    if (typeof first === "string" && first.startsWith("prisma:")) {
      const fullMsg = args.map((a) => (typeof a === "string" ? a : String(a))).join(" ");
      writeRaw({
        ts: new Date().toISOString(),
        level,
        msg: "prisma (internal)",
        prismaInternal: fullMsg,
      });
      original(...args);
    } else {
      original(...args);
    }
  };

  console.error = (...args: unknown[]) => interceptPrisma("error", _originalConsoleError, args);
  console.warn  = (...args: unknown[]) => interceptPrisma("warn",  _originalConsoleWarn,  args);
}

/** Write a pre-built record directly to the log file and stderr. */
function writeRaw(record: Record<string, unknown>): void {
  const line = JSON.stringify(record) + "\n";
  try {
    fs.writeSync(getFd(), line);
  } catch {
    // file write failed — stderr only
  }
  process.stderr.write(line);
}

export interface ErrorLogEntry {
  level: "error" | "warn";
  msg: string;
  jobId?: string;
  jobType?: string;
  err?: unknown;
}

/**
 * Extract every meaningful field from an error value, including Prisma-specific
 * fields (code, clientVersion, meta) that carry the structured detail shown in
 * the `prisma:error` output lines.
 */
function serializeError(err: unknown): Record<string, unknown> {
  if (err === undefined || err === null) return {};

  // Prisma errors (PrismaClientKnownRequestError, PrismaClientInitializationError, etc.)
  // carry extra structured fields beyond a plain Error.
  const prismaCode        = (err as Record<string, unknown>)["code"];
  const clientVersion     = (err as Record<string, unknown>)["clientVersion"];
  const meta              = (err as Record<string, unknown>)["meta"];
  const errorCode         = (err as Record<string, unknown>)["errorCode"]; // InitializationError
  const batchRequestIdx   = (err as Record<string, unknown>)["batchRequestIdx"];

  const out: Record<string, unknown> = {};

  if (err instanceof Error) {
    out.errMsg = err.message.replace(/\0/g, "");
    // Full stack — no truncation, you asked for the whole thing
    if (err.stack) out.stack = err.stack;
    // cause chain (Node 16.9+ / ES2022+)
    if ((err as Error & { cause?: unknown }).cause) {
      out.cause = serializeError((err as Error & { cause?: unknown }).cause);
    }
  } else {
    out.errMsg = String(err).replace(/\0/g, "");
  }

  if (prismaCode !== undefined)      out.prismaCode      = prismaCode;
  if (clientVersion !== undefined)   out.clientVersion   = clientVersion;
  if (meta !== undefined)            out.meta            = meta;
  if (errorCode !== undefined)       out.errorCode       = errorCode;
  if (batchRequestIdx !== undefined) out.batchRequestIdx = batchRequestIdx;

  return out;
}

/**
 * Append a structured line to worker-errors.log and also emit to stderr
 * so the terminal / process supervisor still sees it.
 */
export function logError(entry: ErrorLogEntry): void {
  const record: Record<string, unknown> = {
    ts: new Date().toISOString(),
    level: entry.level,
    msg: entry.msg,
  };
  if (entry.jobId)   record.jobId   = entry.jobId;
  if (entry.jobType) record.jobType = entry.jobType;

  if (entry.err !== undefined) {
    Object.assign(record, serializeError(entry.err));
  }

  writeRaw(record);
}
