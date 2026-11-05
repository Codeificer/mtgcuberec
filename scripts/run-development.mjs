import { spawn, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { Socket } from "node:net";
import { fileURLToPath } from "node:url";
import path from "node:path";

import { bootstrapMedusa } from "./bootstrap-medusa.mjs";
import { readEnvAssignment } from "./env-file.mjs";
import { resolveTcgRecDevelopmentHost } from "./start-tcgrec-development.mjs";

const fullStackPorts = [
  {
    name: "MTGCubeRec",
    port: 3001,
    healthPath: "/",
    expectedText: "MTG Cube Rec - Cube Recommendation Platform",
  },
  { name: "TCGRec", port: 3003, healthPath: "/", expectedText: "TCGRec" },
  {
    name: "TCGRec Admin",
    port: 3004,
    healthPath: "/auth/signin",
    expectedText: "Administrator sign in",
  },
  {
    name: "MTG API",
    port: 4001,
    healthPath: "/health",
    expectedText: '"service":"mtg-api"',
  },
  {
    name: "MTG Admin",
    port: 4002,
    healthPath: "/",
    expectedText: "MTG Analysis Admin",
  },
  {
    name: "Quick Launch",
    port: 4999,
    healthPath: "/",
    expectedText: "MTG Cube Rec — Dev Services",
  },
  { name: "Medusa", port: 9000, healthPath: "/health", expectedText: "OK" },
];

export function mergeSharedDevelopmentEnvironment(currentEnv, sharedEnvSource) {
  const environment = { ...currentEnv };
  if (environment.DATABASE_URL) return environment;
  const databaseUrl = readEnvAssignment(sharedEnvSource, "DATABASE_URL");
  if (databaseUrl) environment.DATABASE_URL = databaseUrl;
  return environment;
}

export function getDevelopmentMode(mode) {
  if (mode === "full") return { filters: [], ports: fullStackPorts };
  if (mode === "all") {
    return {
      filters: ["--filter=!mtg-analysis-worker"],
      ports: fullStackPorts,
    };
  }
  if (mode === "shop") {
    const shopServiceNames = new Set([
      "MTGCubeRec",
      "TCGRec",
      "Quick Launch",
      "Medusa",
    ]);
    return {
      filters: [
        "--filter=medusa-backend",
        "--filter=mtg-main",
        "--filter=tcg-main",
      ],
      ports: fullStackPorts.filter(({ name }) => shopServiceNames.has(name)),
    };
  }
  throw new Error(`Unknown development mode: ${mode}`);
}

function isPortOccupied(port, host = "127.0.0.1") {
  return new Promise((resolve) => {
    const socket = new Socket();
    const finish = (occupied) => {
      socket.destroy();
      resolve(occupied);
    };
    socket.setTimeout(400);
    socket.once("connect", () => finish(true));
    socket.once("timeout", () => finish(false));
    socket.once("error", () => finish(false));
    socket.connect(port, host);
  });
}

export async function findOccupiedPorts(ports, probe = isPortOccupied) {
  const results = await Promise.all(
    ports.map(async (entry) => ({ entry, occupied: await probe(entry.port) })),
  );
  return results
    .filter((result) => result.occupied)
    .map((result) => result.entry);
}

export async function probeApplicationHealth(
  entry,
  fetchImpl = fetchLocalDevelopment,
  timeoutMs = 15_000,
) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const protocol = entry.protocol ?? "http";
  const host = entry.host ?? "127.0.0.1";
  const url = `${protocol}://${host}:${entry.port}${entry.healthPath}`;

  try {
    const response = await fetchImpl(url, { signal: controller.signal });
    const body = await response.text();
    if (!response.ok) {
      return {
        healthy: false,
        status: response.status,
        reason: `HTTP ${response.status} from ${entry.healthPath}`,
      };
    }
    if (!body.includes(entry.expectedText)) {
      return {
        healthy: false,
        status: response.status,
        reason: `unexpected response from ${entry.healthPath}`,
      };
    }
    return { healthy: true, status: response.status };
  } catch (error) {
    const reason =
      error?.name === "AbortError"
        ? `timed out after ${timeoutMs}ms`
        : error instanceof Error
          ? error.message
          : "health check failed";
    return { healthy: false, reason };
  } finally {
    clearTimeout(timeout);
  }
}

function fetchLocalDevelopment(url, { signal } = {}) {
  const target = new URL(url);
  const request = target.protocol === "https:" ? httpsRequest : httpRequest;
  return new Promise((resolve, reject) => {
    const outgoing = request(
      target,
      {
        method: "GET",
        signal,
        ...(target.protocol === "https:" ? { rejectUnauthorized: false } : {}),
      },
      (incoming) => {
        const chunks = [];
        incoming.on("data", (chunk) => chunks.push(chunk));
        incoming.on("end", () => {
          const status = incoming.statusCode ?? 0;
          resolve({
            ok: status >= 200 && status < 300,
            status,
            text: async () => Buffer.concat(chunks).toString("utf8"),
          });
        });
      },
    );
    outgoing.once("error", reject);
    outgoing.end();
  });
}

export async function inspectDevelopmentServices(
  entries,
  { portProbe = isPortOccupied, healthProbe = probeApplicationHealth } = {},
) {
  return Promise.all(
    entries.map(async (entry) => {
      if (!(await portProbe(entry.port))) return { entry, state: "available" };

      const health = await healthProbe(entry);
      return health.healthy
        ? { entry, state: "healthy", status: health.status }
        : {
            entry,
            state: "unhealthy",
            ...(health.status === undefined ? {} : { status: health.status }),
            reason: health.reason ?? "health check failed",
          };
    }),
  );
}

function printServiceResults(results, writer = console.error) {
  for (const result of results) {
    const detail = result.reason ? ` — ${result.reason}` : "";
    const protocol = result.entry.protocol ?? "http";
    const host = result.entry.host ?? "localhost";
    writer(
      `  - ${result.entry.name}: ${protocol}://${host}:${result.entry.port}${detail}`,
    );
  }
}

export function applyCoreMigrations(
  runCommand = spawnSync,
  cwd = process.cwd(),
) {
  const migrations = runCommand(
    "npm",
    ["run", "db:migrate:deploy", "--workspace", "mtg-main"],
    { cwd, stdio: "inherit" },
  );
  return migrations.status === 0;
}

async function run() {
  const requestedMode = getDevelopmentMode(process.argv[2] ?? "full");
  const useHttps = process.argv.includes("--https");
  const httpsHost = useHttps
    ? resolveTcgRecDevelopmentHost(process.env)
    : undefined;
  const mode = useHttps
    ? {
        ...requestedMode,
        ports: requestedMode.ports.map((entry) =>
          entry.name === "TCGRec"
            ? { ...entry, protocol: "https", host: httpsHost }
            : entry,
        ),
      }
    : requestedMode;
  const results = await inspectDevelopmentServices(mode.ports);
  const healthy = results.filter((result) => result.state === "healthy");
  const unhealthy = results.filter((result) => result.state === "unhealthy");
  const occupied = results.filter((result) => result.state !== "available");

  if (healthy.length === mode.ports.length) {
    console.log(
      "The requested development stack is already running and healthy:",
    );
    printServiceResults(healthy, console.log);
    if (!applyCoreMigrations()) {
      console.error(
        "The running stack is healthy, but core database migrations failed.",
      );
      process.exitCode = 1;
      return;
    }
    console.log(
      "No duplicate servers were started. Continue using the existing stack.",
    );
    return;
  }

  if (occupied.length > 0) {
    if (unhealthy.length > 0) {
      console.error(
        "Cannot reuse the existing development stack because these services are unhealthy:",
      );
      printServiceResults(unhealthy);
    }
    if (healthy.length > 0) {
      console.error(
        "These healthy services also occupy ports required by a new stack:",
      );
      printServiceResults(healthy);
    }
    console.error(
      "Stop the existing root development stack, then run this command again.",
    );
    process.exitCode = 1;
    return;
  }

  const services = spawnSync("npm", ["run", "dev:services"], {
    cwd: process.cwd(),
    stdio: "inherit",
  });
  if (services.status !== 0) {
    process.exitCode = services.status ?? 1;
    return;
  }

  // Seed Medusa, create its admin user and sync the storefront key so that the
  // TCGRec gear shop works on first launch with no manual steps.
  bootstrapMedusa(process.cwd());

  const executable = process.platform === "win32" ? "turbo.cmd" : "turbo";
  let turboEnvironment = { ...process.env };
  try {
    const sharedEnvSource = readFileSync(
      path.resolve(process.cwd(), "mtg-main/.env"),
      "utf8",
    );
    turboEnvironment = mergeSharedDevelopmentEnvironment(
      turboEnvironment,
      sharedEnvSource,
    );
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
  if (useHttps) {
    turboEnvironment.TCGREC_DEV_HTTPS = "1";
    turboEnvironment.TCGREC_DEV_HOST = httpsHost;
  }
  const turbo = spawn(executable, ["run", "dev", ...mode.filters], {
    cwd: process.cwd(),
    env: turboEnvironment,
    stdio: "inherit",
  });

  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.once(signal, () => turbo.kill(signal));
  }

  turbo.once("error", (error) => {
    console.error(`Failed to start Turbo: ${error.message}`);
    process.exitCode = 1;
  });
  turbo.once("exit", (code, signal) => {
    if (signal) process.kill(process.pid, signal);
    else process.exitCode = code ?? 1;
  });
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : "";
if (invokedPath === fileURLToPath(import.meta.url)) {
  await run();
}
