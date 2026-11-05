# AGENTS.md — @repo/mtg-ui

> Instructions for AI agents working on `packages/mtg-ui`.
> Read the root `AGENTS.md` first for monorepo-wide rules.

---

## Purpose

`@repo/mtg-ui` provides shared React UI components, design tokens, and utilities for all MTG apps. It contains both low-level primitives (Radix UI wrappers) and higher-level composed components specific to MTG cube content.

**Consumed by:** `apps/core-rec`, `apps/mtg-admin`

---

## Key Directories

```
packages/mtg-ui/src/
├── index.ts              ← Main export barrel (all public exports)
├── globals.css           ← Shared CSS custom properties (design tokens)
├── utils.ts              ← cn() utility (clsx + tailwind-merge)
├── ui/                   ← Low-level Radix UI primitive wrappers
│   ├── button.tsx
│   ├── card.tsx
│   ├── input.tsx
│   └── ...               ← shadcn/ui-style components
├── mtg-card.tsx          ← MTG card image display component
├── quick-search.tsx      ← Card search UI
├── cube-card-filter.tsx  ← Cube card filtering UI
├── markdown-editor.tsx   ← Markdown editor wrapper
├── theme-provider.tsx    ← next-themes provider
├── theme-switcher.tsx    ← Dark/light mode toggle
└── hooks/                ← Shared React hooks
```

---

## Important Notes

1. **`apps/core-rec/components/ui/*` are re-exports** — they forward directly from `@repo/mtg-ui`. Edit the source here, not in the app.

2. **`apps/core-rec/lib/utils.ts` re-exports** from `@repo/mtg-ui` — the `cn()` utility lives here.

3. **This package has no build step** — it is consumed via direct TypeScript source (`main: "./src/index.ts"`). Changes are reflected immediately in consuming apps without rebuilding.

4. **Peer dependencies:** `react`, `react-dom`, `next ≥ 14`. These are not bundled — consumers must provide them.

5. **Storybook** available at port 6007: `npm run storybook` inside this package.

---

## Adding a New Component

1. Create the component file in `packages/mtg-ui/src/`
2. Export it from `packages/mtg-ui/src/index.ts`
3. Import in consuming apps via `@repo/mtg-ui` or via the re-export in `components/ui/`

## Design System

- Tailwind CSS with shadcn/ui-compatible CSS custom properties in `globals.css`
- `cn()` utility for conditional classes: `import { cn } from '@repo/mtg-ui'`
- Uses `class-variance-authority` (CVA) for component variants

---

## Consumers
- `apps/core-rec` — primary consumer
- `apps/mtg-admin` — secondary consumer
