import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { setTimeout as delay } from 'node:timers/promises';

const require = createRequire(import.meta.url);
const nextBin = require.resolve('next/dist/bin/next');

const target = process.env.LOAD_TEST_URL ?? 'http://127.0.0.1:3001/auth/signin';
const durationMs = Number(process.env.LOAD_TEST_DURATION_MS ?? 10_000);
const concurrency = Number(process.env.LOAD_TEST_CONCURRENCY ?? 8);
const maxP95Ms = Number(process.env.LOAD_TEST_MAX_P95_MS ?? 3_000);
const maxErrorRate = Number(process.env.LOAD_TEST_MAX_ERROR_RATE ?? 0.01);
let server;

async function isReady() {
  try {
    const response = await fetch(target, { signal: AbortSignal.timeout(2_000) });
    return response.status < 500;
  } catch {
    return false;
  }
}

async function ensureServer() {
  if (await isReady()) return;
  if (process.env.LOAD_TEST_START_SERVER === 'false') {
    throw new Error(`${target} is unavailable and automatic server startup is disabled.`);
  }
  server = spawn(process.execPath, [nextBin, 'dev', '-p', '3001'], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      NEXTAUTH_URL: 'http://127.0.0.1:3001',
      NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET ?? 'test-only-nextauth-secret',
    },
    stdio: 'inherit',
  });
  for (let attempt = 0; attempt < 60; attempt++) {
    await delay(1_000);
    if (await isReady()) return;
    if (server.exitCode !== null)
      throw new Error(`Test server exited with code ${server.exitCode}.`);
  }
  throw new Error(`Timed out waiting for ${target}.`);
}

async function stopServer() {
  if (!server || server.exitCode !== null) return;
  server.kill('SIGTERM');
  await Promise.race([once(server, 'exit'), delay(5_000)]);
  if (server.exitCode === null) server.kill('SIGKILL');
}

await ensureServer();
const stopAt = Date.now() + durationMs;
const latencies = [];
let failures = 0;

async function worker() {
  while (Date.now() < stopAt) {
    const startedAt = performance.now();
    try {
      const response = await fetch(target, {
        headers: { 'User-Agent': 'core-rec-load-test/1.0' },
        signal: AbortSignal.timeout(10_000),
      });
      await response.arrayBuffer();
      if (response.status >= 500) failures++;
    } catch {
      failures++;
    } finally {
      latencies.push(performance.now() - startedAt);
    }
  }
}

try {
  await Promise.all(Array.from({ length: concurrency }, () => worker()));
} finally {
  await stopServer();
}

latencies.sort((left, right) => left - right);
const percentile = (value) =>
  latencies[Math.min(latencies.length - 1, Math.ceil(latencies.length * value) - 1)] ?? Infinity;
const errorRate = latencies.length === 0 ? 1 : failures / latencies.length;
const summary = {
  target,
  durationMs,
  concurrency,
  requests: latencies.length,
  failures,
  errorRate: Number(errorRate.toFixed(4)),
  requestsPerSecond: Number((latencies.length / (durationMs / 1_000)).toFixed(2)),
  p50Ms: Number(percentile(0.5).toFixed(1)),
  p95Ms: Number(percentile(0.95).toFixed(1)),
  p99Ms: Number(percentile(0.99).toFixed(1)),
};
console.log(JSON.stringify(summary, null, 2));

if (summary.requests < concurrency || summary.p95Ms > maxP95Ms || errorRate > maxErrorRate) {
  process.exitCode = 1;
}
