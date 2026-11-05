# AGENTS.md — video-render-worker

> Instructions for AI agents working on `workers/video-render-worker`.
> Read the root `AGENTS.md` first for monorepo-wide rules.

---

## Purpose

`workers/video-render-worker` is a Node.js polling worker that renders MTG short-form videos. It polls the core-rec PostgreSQL database for pending `VideoRender` jobs, renders each video using FFmpeg, uploads the output to Cloudflare R2, and updates the job record with the result.

**Stack:** Node.js, TypeScript, `@repo/mtg-video`, `@repo/mtg-video-renderer`, `@repo/core-db`  
**Requires:** FFmpeg installed on the host machine

---

## Key Files

```
workers/video-render-worker/src/
├── index.ts        ← Polling loop, job dispatch
└── renderer.ts     ← FFmpeg-based video rendering logic
```

---

## Shared Packages Used

| Package | Used for |
|---------|---------|
| `@repo/mtg-video` | Video composition types, strategy templates |
| `@repo/mtg-video-renderer` | FFmpeg rendering and object-storage upload implementation |
| `@repo/core-db` | Shared client for the MTGCubeRec application database |

---

## Database Access

This worker reads from and writes to the **core-rec database** (`DATABASE_URL`) — the same database used by `apps/core-rec`. It uses `@repo/core-db` (never `@repo/mtg-db`) against that existing schema.

**Schema changes to `VideoRender` in `apps/core-rec/prisma/schema.prisma`** must be coordinated with this worker.

---

## Key Constraints

1. **FFmpeg must be installed** on the host — the render worker will fail silently or crash without it.
2. **R2 credentials (`R2_*` env vars) must be configured** — output videos are uploaded to R2.
3. **Do not access the MTG analysis database** — this worker only knows about core-rec data.
4. **Polling interval** — the worker polls on a fixed interval; no message queue. Adjust in `src/index.ts`.

---

## Environment Variables
See `workers/video-render-worker/.env.example` for the required `DATABASE_URL`, `R2_*`, and optional tuning vars (`VIDEO_RENDER_CONCURRENCY`, `VIDEO_RENDER_TIMEOUT_MS`, etc.).

---

## Relevant Documentation
- Architecture: `docs/ARCHITECTURE.md` (Video Render Flow section)
- Video package: `packages/mtg-video/` (types and templates)
- R2 storage configuration: `docs/DEPLOYMENT.md`
