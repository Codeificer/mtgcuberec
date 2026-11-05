import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  applyCoreMigrations,
  findOccupiedPorts,
  getDevelopmentMode,
  inspectDevelopmentServices,
  mergeSharedDevelopmentEnvironment,
} from "./run-development.mjs";
import {
  listLanIpv4Addresses,
  resolveTcgRecDevelopmentHost,
  tcgRecDevelopmentUrl,
} from "./start-tcgrec-development.mjs";

test("reused development stacks deploy pending core migrations", () => {
  const calls = [];
  const applied = applyCoreMigrations((command, args, options) => {
    calls.push({ command, args, options });
    return { status: 0 };
  }, "/workspace");

  assert.equal(applied, true);
  assert.deepEqual(calls, [
    {
      command: "npm",
      args: ["run", "db:migrate:deploy", "--workspace", "mtg-main"],
      options: { cwd: "/workspace", stdio: "inherit" },
    },
  ]);
});

test("selects a private LAN address for secure TCGRec phone development", () => {
  const interfaces = {
    lo0: [{ family: "IPv4", internal: true, address: "127.0.0.1" }],
    en13: [{ family: "IPv4", internal: false, address: "10.0.0.113" }],
    en0: [{ family: "IPv4", internal: false, address: "192.168.4.28" }],
    utun0: [{ family: "IPv4", internal: false, address: "9.67.17.110" }],
  };

  assert.deepEqual(listLanIpv4Addresses(interfaces), [
    { interface: "en0", address: "192.168.4.28" },
    { interface: "en13", address: "10.0.0.113" },
  ]);
  assert.equal(resolveTcgRecDevelopmentHost({}, interfaces), "192.168.4.28");
  assert.equal(
    resolveTcgRecDevelopmentHost({ TCGREC_DEV_HOST: "10.0.0.113" }, interfaces),
    "10.0.0.113",
  );
  assert.equal(
    tcgRecDevelopmentUrl("192.168.4.28"),
    "https://192.168.4.28:3003",
  );
  assert.throws(
    () =>
      resolveTcgRecDevelopmentHost({ TCGREC_DEV_HOST: "8.8.8.8" }, interfaces),
    /private IPv4/,
  );
});

test("detects occupied development ports before starting Turbo", async () => {
  assert.deepEqual(
    await findOccupiedPorts(
      [
        { name: "occupied", port: 3003 },
        { name: "available", port: 3010 },
      ],
      async (port) => port === 3003,
    ),
    [{ name: "occupied", port: 3003 }],
  );
});

test("development modes keep their intended Turbo filters and ports", () => {
  const shop = getDevelopmentMode("shop");
  assert.deepEqual(shop.filters, [
    "--filter=medusa-backend",
    "--filter=mtg-main",
    "--filter=tcg-main",
  ]);
  assert.deepEqual(
    shop.ports.map(({ name, port, healthPath, expectedText }) => ({
      name,
      port,
      healthPath,
      expectedText,
    })),
    [
      {
        name: "MTGCubeRec",
        port: 3001,
        healthPath: "/",
        expectedText: "MTG Cube Rec - Cube Recommendation Platform",
      },
      {
        name: "TCGRec",
        port: 3003,
        healthPath: "/",
        expectedText: "TCGRec",
      },
      {
        name: "Quick Launch",
        port: 4999,
        healthPath: "/",
        expectedText: "MTG Cube Rec — Dev Services",
      },
      {
        name: "Medusa",
        port: 9000,
        healthPath: "/health",
        expectedText: "OK",
      },
    ],
  );
  assert.equal(
    getDevelopmentMode("all").filters.includes("--filter=!mtg-analysis-worker"),
    true,
  );
  assert.equal(
    getDevelopmentMode("full").ports.some(
      ({ name, port }) => name === "TCGRec Admin" && port === 3004,
    ),
    true,
  );
  assert.throws(
    () => getDevelopmentMode("unknown"),
    /Unknown development mode/,
  );
});

test("an occupied port is reusable only when its application health check passes", async () => {
  const services = [
    { name: "healthy", port: 3001, healthPath: "/", expectedText: "ready" },
    { name: "broken", port: 3003, healthPath: "/", expectedText: "ready" },
    { name: "available", port: 3010, healthPath: "/", expectedText: "ready" },
  ];
  const checkedPorts = [];

  const results = await inspectDevelopmentServices(services, {
    portProbe: async (port) => port !== 3010,
    healthProbe: async (service) => {
      checkedPorts.push(service.port);
      return service.port === 3001
        ? { healthy: true, status: 200 }
        : { healthy: false, status: 500, reason: "HTTP 500" };
    },
  });

  assert.deepEqual(results, [
    { entry: services[0], state: "healthy", status: 200 },
    { entry: services[1], state: "unhealthy", status: 500, reason: "HTTP 500" },
    { entry: services[2], state: "available" },
  ]);
  assert.deepEqual(checkedPorts, [3001, 3003]);
});

test("development service startup applies the shared application migrations", async () => {
  const source = await readFile(
    new URL("./start-dev-services.sh", import.meta.url),
    "utf8",
  );
  assert.match(source, /mtgcuberec-postgres/);
  assert.match(source, /db:migrate:deploy --workspace mtg-main/);
  assert.match(source, /if npm run db:migrate:deploy --workspace mtg-main/);
});

test("root development shares only the application database URL with the admin app", () => {
  const source = [
    'DATABASE_URL="postgresql://shared-db"',
    'NEXTAUTH_SECRET="must-not-be-copied"',
  ].join("\n");
  assert.deepEqual(
    mergeSharedDevelopmentEnvironment({ NODE_ENV: "development" }, source),
    {
      NODE_ENV: "development",
      DATABASE_URL: "postgresql://shared-db",
    },
  );
  assert.equal(
    mergeSharedDevelopmentEnvironment(
      { DATABASE_URL: "postgresql://explicit" },
      source,
    ).DATABASE_URL,
    "postgresql://explicit",
  );
});

test("Turbo allows the shared database and TCGRec HTTPS settings through to development tasks", async () => {
  const turbo = JSON.parse(
    await readFile(new URL("../turbo.json", import.meta.url), "utf8"),
  );
  assert.deepEqual(turbo.tasks.dev.env, [
    "DATABASE_URL",
    "TCGREC_DEV_HTTPS",
    "TCGREC_DEV_HOST",
    "TCGREC_PUBLIC_URL",
  ]);
});
