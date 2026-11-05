/**
 * Cards — Semantic Inspector
 *
 * Card grid matches the core-rec search display (MTGCard images).
 * Clicking a card opens a slide-out drawer with semantic parse,
 * replacement suggestions, and the human override form.
 *
 * Selecting a card pushes /cards/{oracleId} to the URL.
 * Navigating directly to /cards/{oracleId} opens the drawer for that card.
 */

import { CardsInspector } from "./_cards-inspector";
// CardsInspector is a "use client" component — page.tsx stays a server component

export default function CardsPage() {
  return <CardsInspector />;
}
