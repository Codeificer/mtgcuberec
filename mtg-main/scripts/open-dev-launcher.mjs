#!/usr/bin/env node
/**
 * Persistent dev-launcher server (stays alive alongside `npm run dev`).
 * GET /              → serves the launcher HTML page
 * GET /__open-app__  → opens a native app via `open -a` (macOS)
 * The server exits when the parent process (npm run dev) exits.
 */

import { createServer } from 'node:http';
import { exec } from 'node:child_process';

const PORT = 4999;

const HTML = /* html */ `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>MTG Cube Rec — Dev Services</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, "Segoe UI", system-ui, sans-serif;
      background: #0f1117;
      color: #e2e8f0;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 2rem;
    }
    h1 {
      font-size: 1.25rem;
      font-weight: 600;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: #94a3b8;
      margin-bottom: 2rem;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 1rem;
      width: 100%;
      max-width: 780px;
    }
    a.card {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
      padding: 1.25rem 1.5rem;
      border-radius: 10px;
      border: 1px solid #1e293b;
      background: #141820;
      text-decoration: none;
      color: inherit;
      transition: border-color 0.15s, background 0.15s;
    }
    a.card:hover { border-color: #3b82f6; background: #1a2030; }
    .card-icon { font-size: 1.6rem; line-height: 1; }
    .card-name { font-size: 1rem; font-weight: 600; color: #f1f5f9; }
    .card-url  { font-size: 0.75rem; color: #64748b; font-family: monospace; }
    .card-desc { font-size: 0.8rem; color: #94a3b8; margin-top: 0.1rem; }
    .badge {
      display: inline-block;
      font-size: 0.65rem;
      padding: 0.15rem 0.45rem;
      border-radius: 4px;
      font-weight: 600;
      letter-spacing: 0.03em;
      margin-top: 0.4rem;
      width: fit-content;
    }
    .badge-app    { background: #1d4ed8; color: #bfdbfe; }
    .badge-api    { background: #0e7490; color: #a5f3fc; }
    .badge-admin  { background: #b45309; color: #fde68a; }
    .badge-db     { background: #065f46; color: #a7f3d0; }
    .badge-email  { background: #7c3aed; color: #ddd6fe; }
    .badge-analytics { background: #be185d; color: #fbcfe8; }
    footer {
      margin-top: 2.5rem;
      font-size: 0.7rem;
      color: #334155;
    }
  </style>
</head>
<body>
  <h1>MTG Cube Rec — Dev Services</h1>
  <div class="grid">

    <a class="card" href="http://localhost:3001" target="_blank">
      <span class="card-icon">🃏</span>
      <span class="card-name">App</span>
      <span class="card-url">localhost:3001</span>
      <span class="card-desc">Next.js — main application</span>
      <span class="badge badge-app">NEXT.JS</span>
    </a>

    <a class="card" href="http://localhost:3003" target="_blank">
      <span class="card-icon">✨</span>
      <span class="card-name">TCGRec</span>
      <span class="card-url">localhost:3003</span>
      <span class="card-desc">Multi-game card discovery &amp; deck tools</span>
      <span class="badge badge-app">NEXT.JS</span>
    </a>

    <a class="card" href="http://localhost:4002" target="_blank">
      <span class="card-icon">⚙️</span>
      <span class="card-name">Admin Panel</span>
      <span class="card-url">localhost:4002</span>
      <span class="card-desc">mtg-admin — internal tooling</span>
      <span class="badge badge-admin">ADMIN</span>
    </a>

    <a class="card" href="http://localhost:3004" target="_blank">
      <span class="card-icon">🛡️</span>
      <span class="card-name">TCGRec Admin</span>
      <span class="card-url">localhost:3004</span>
      <span class="card-desc">Protected TCGRec operations console</span>
      <span class="badge badge-admin">ADMIN</span>
    </a>

    <a class="card" href="http://localhost:4001" target="_blank">
      <span class="card-icon">🔧</span>
      <span class="card-name">MTG API</span>
      <span class="card-url">localhost:4001</span>
      <span class="card-desc">Analysis &amp; recommendation service</span>
      <span class="badge badge-api">API</span>
    </a>

    <a class="card" href="http://localhost:5050" target="_blank">
      <span class="card-icon">🐘</span>
      <span class="card-name">pgAdmin</span>
      <span class="card-url">localhost:5050</span>
      <span class="card-desc">admin@local.dev / admin</span>
      <span class="badge badge-db">POSTGRES</span>
    </a>

    <a class="card" href="http://localhost:5555" target="_blank">
      <span class="card-icon">🔬</span>
      <span class="card-name">Prisma Studio</span>
      <span class="card-url">localhost:5555</span>
      <span class="card-desc">Run: npm run db:studio</span>
      <span class="badge badge-db">PRISMA</span>
    </a>

    <a class="card" href="http://localhost:3010" target="_blank">
      <span class="card-icon">📊</span>
      <span class="card-name">Umami</span>
      <span class="card-url">localhost:3010</span>
      <span class="card-desc">Self-hosted analytics dashboard</span>
      <span class="badge badge-analytics">ANALYTICS</span>
    </a>

    <a class="card" href="http://localhost:8080" target="_blank">
      <span class="card-icon">✉️</span>
      <span class="card-name">Plunk Dashboard</span>
      <span class="card-url">localhost:8080</span>
      <span class="card-desc">Self-hosted email platform</span>
      <span class="badge badge-email">EMAIL</span>
    </a>

    <a class="card" href="http://localhost:8081" target="_blank">
      <span class="card-icon">🔌</span>
      <span class="card-name">Plunk API</span>
      <span class="card-url">localhost:8081</span>
      <span class="card-desc">Transactional email API</span>
      <span class="badge badge-email">EMAIL</span>
    </a>

    <a class="card" href="http://localhost:6006" target="_blank">
      <span class="card-icon">📖</span>
      <span class="card-name">Storybook</span>
      <span class="card-url">localhost:6006</span>
      <span class="card-desc">Run: npm run storybook</span>
      <span class="badge badge-app">UI</span>
    </a>

    <a class="card" href="/__open-app__?app=Beekeeper+Studio" id="beekeeper-card">
      <span class="card-icon">🗄️</span>
      <span class="card-name">Beekeeper Studio</span>
      <span class="card-url">Desktop app</span>
      <span class="card-desc">SQL editor — all three databases</span>
      <span class="badge badge-db">SQL</span>
    </a>

  </div>
  <footer>Available at <strong>http://localhost:4999</strong> while dev is running.</footer>
  <script>
    // Intercept the Beekeeper card so it doesn't navigate away
    document.getElementById('beekeeper-card').addEventListener('click', e => {
      e.preventDefault()
      fetch('/__open-app__?app=Beekeeper+Studio').then(r => r.text()).then(msg => {
        const card = document.getElementById('beekeeper-card')
        const orig = card.querySelector('.card-desc').textContent
        card.querySelector('.card-desc').textContent = msg
        setTimeout(() => { card.querySelector('.card-desc').textContent = orig }, 2000)
      })
    })
  </script>
</body>
</html>`;

const server = createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);

  if (url.pathname === '/__open-app__') {
    const app = url.searchParams.get('app') ?? '';
    if (!app) {
      res.writeHead(400).end('missing app param');
      return;
    }
    exec(`open -a "${app}"`, (err) => {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end(err ? `Failed to open ${app}` : `Opened ${app}`);
    });
    return;
  }

  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(HTML);
});

server.listen(PORT, '127.0.0.1', () => {
  const url = `http://localhost:${PORT}`;
  const cmd =
    process.platform === 'darwin'
      ? `open "${url}"`
      : process.platform === 'win32'
        ? `start "${url}"`
        : `xdg-open "${url}"`;
  exec(cmd);
});
