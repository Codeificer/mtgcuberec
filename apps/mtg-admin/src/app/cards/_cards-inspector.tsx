/**
 * CardsInspector — client component shared by /cards and /cards/[id]
 */

"use client";

import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { MTGCard } from "@repo/mtg-ui";
import { CardHoverPreview } from "@repo/mtg-ui";
import { CubeCardFilter, emptyFilters, applyFilters } from "@repo/mtg-ui";
import { CardViewToggle } from "@repo/mtg-ui";
import type { CubeCardFilters } from "@repo/mtg-ui";
import type { ViewMode } from "@repo/mtg-ui";
import { X } from "lucide-react";

/* ── Types ──────────────────────────────────────────────────────────────── */

interface CardResult {
  oracleId: string;
  name: string;
  typeLine: string;
  manaCost: string | null;
  manaValue: number;
  colors: string[];
  oracleText: string | null;
  power: string | null;
  toughness: string | null;
  imageUrl?: string | null;
  previewImageUrl?: string | null;
  set?: string | null;
  collectorNumber?: string | null;
  rarity?: string | null;
}

interface SemanticParse {
  oracleId: string;
  machineParse: Record<string, unknown> | null;
  humanOverride: Record<string, unknown> | null;
  effectiveParse: Record<string, unknown> | null;
  parserVersion: string | null;
  reviewStatus: string;
  updatedAt: string;
}

interface ReplacementEdge {
  candidateOracleId: string;
  replacementScore: number;
  sameColorScore: number;
  crossColorScore: number;
  classification: string;
  confidence: number;
  colorRelationship: string;
  priceDelta: number | null;
  candidate: { name: string; colors: string[]; manaValue: number; imageUri?: string | null };
}

/* ── API helpers ─────────────────────────────────────────────────────────── */

async function searchCards(q: string): Promise<CardResult[]> {
  const res = await fetch(`/api/cards?q=${encodeURIComponent(q)}&limit=60`, {
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  return data.cards ?? [];
}

async function fetchSemantics(oracleId: string): Promise<SemanticParse | null> {
  try {
    const res = await fetch(`/api/cards/${oracleId}/semantics`, {
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.semantics ?? null;
  } catch {
    return null;
  }
}

async function fetchReplacements(oracleId: string): Promise<ReplacementEdge[]> {
  try {
    const res = await fetch(
      `/api/cards/${oracleId}/replacements?page_size=20`,
      { cache: "no-store" },
    );
    if (!res.ok) return [];
    const data = await res.json();
    const replacements: ReplacementEdge[] = data.replacements ?? [];

    // Enrich any candidates missing an image via Scryfall collection endpoint
    const missing = replacements.filter((r) => !r.candidate.imageUri);
    if (missing.length > 0) {
      try {
        const sfRes = await fetch("https://api.scryfall.com/cards/collection", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            identifiers: missing.map((r) => ({ name: r.candidate.name })),
          }),
          cache: "force-cache",
        });
        if (sfRes.ok) {
          const sfData = await sfRes.json();
          const imageByName: Record<string, string> = {};
          for (const card of sfData.data ?? []) {
            const img =
              card.image_uris?.normal ?? card.image_uris?.small ?? null;
            if (img) imageByName[card.name.toLowerCase()] = img;
          }
          for (const r of missing) {
            const img = imageByName[r.candidate.name.toLowerCase()];
            if (img) r.candidate.imageUri = img;
          }
        }
      } catch {
        // Scryfall unavailable — show cards without images
      }
    }

    return replacements;
  } catch {
    return [];
  }
}

async function fetchCard(oracleId: string): Promise<CardResult | null> {
  try {
    const res = await fetch(`/api/cards/${oracleId}`, { cache: "no-store" });
    if (!res.ok) return null;
    const d = await res.json();

    let imageUrl: string | null = d.imageUri ?? null;

    // If the API has no image, fall back to Scryfall's named lookup
    if (!imageUrl && d.name) {
      try {
        const sfRes = await fetch(
          `https://api.scryfall.com/cards/named?exact=${encodeURIComponent(d.name)}`,
          { cache: "force-cache" },
        );
        if (sfRes.ok) {
          const sf = await sfRes.json();
          imageUrl = sf.image_uris?.normal ?? sf.image_uris?.small ?? null;
        }
      } catch {
        // Scryfall unavailable — proceed without image
      }
    }

    return {
      oracleId: d.oracleId,
      name: d.name,
      typeLine: d.typeLine,
      manaCost: d.manaCost ?? null,
      manaValue: d.manaValue,
      colors: d.colors ?? [],
      oracleText: d.oracleText ?? null,
      power: d.power ?? null,
      toughness: d.toughness ?? null,
      imageUrl,
      previewImageUrl: null,
      set: null,
      collectorNumber: null,
      rarity: null,
    };
  } catch {
    return null;
  }
}

/* ── Helpers ─────────────────────────────────────────────────────────────── */

function toFilterable(c: CardResult) {
  return { ...c, cmc: c.manaValue, type: c.typeLine };
}

/* ── Main component ──────────────────────────────────────────────────────── */

export function CardsInspector({
  initialOracleId,
}: {
  initialOracleId?: string;
} = {}) {
  const router = useRouter();
  const [filters, setFilters] = useState<CubeCardFilters>(emptyFilters());
  const [viewMode, setViewMode] = useState<ViewMode>("image");
  const [results, setResults] = useState<CardResult[]>([]);
  const [selected, setSelected] = useState<CardResult | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [semantic, setSemantic] = useState<SemanticParse | null>(null);
  const [replacements, setReplacements] = useState<ReplacementEdge[]>([]);
  const [searching, setSearching] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [overrideLoading, setOverrideLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const filteredResults = useMemo(
    () => applyFilters(results.map(toFilterable), filters) as CardResult[],
    [results, filters],
  );

  /* Debounced API fetch keyed to filters.query */
  useEffect(() => {
    const q = filters.query.trim();
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (q.length < 2) {
      setResults([]);
      setSearchError(null);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      setSearchError(null);
      try {
        const cards = await searchCards(q);
        setResults(cards);
      } catch (err) {
        setSearchError(String(err));
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [filters.query]);

  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
    router.push("/cards", { scroll: false });
  }, [router]);

  const handleSelect = useCallback(async (card: CardResult) => {
    setSelected(card);
    setDrawerOpen(true);
    setSemantic(null);
    setReplacements([]);
    setSaveMsg(null);
    setLoadingDetail(true);
    router.push(`/cards/${card.oracleId}`, { scroll: false });
    const [sem, reps] = await Promise.all([
      fetchSemantics(card.oracleId),
      fetchReplacements(card.oracleId),
    ]);
    setSemantic(sem);
    setReplacements(reps);
    setLoadingDetail(false);
  }, [router]);

  /* Close drawer on Escape */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDrawer();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closeDrawer]);

  /* If an initialOracleId was provided (from /cards/[id] route), load it */
  useEffect(() => {
    if (!initialOracleId) return;
    (async () => {
      setDrawerOpen(true);
      setSemantic(null);
      setReplacements([]);
      setSaveMsg(null);
      setLoadingDetail(true);
      const [card, sem, reps] = await Promise.all([
        fetchCard(initialOracleId),
        fetchSemantics(initialOracleId),
        fetchReplacements(initialOracleId),
      ]);
      if (card) setSelected(card);
      setSemantic(sem);
      setReplacements(reps);
      setLoadingDetail(false);
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialOracleId]);

  return (
    <>
      {/* ── Page ──────────────────────────────────────────────────────── */}
      <div style={{ color: "var(--cr-foreground)" }}>
        <h1
          className="mb-1 text-xl font-bold"
          style={{ color: "var(--cr-foreground)" }}
        >
          Card Semantic Inspector
        </h1>
        <p
          className="mb-4 text-sm"
          style={{ color: "var(--cr-foreground-muted)" }}
        >
          Search cards to inspect semantic parses and apply human overrides.
        </p>

        {/* Filter / search bar */}
        <div className="mb-5">
          <CubeCardFilter
            filters={filters}
            onChange={setFilters}
            filteredCount={filteredResults.length}
            totalCount={results.length}
          />
          {searching && (
            <p
              className="mt-1 text-xs"
              style={{ color: "var(--cr-foreground-muted)" }}
            >
              Searching…
            </p>
          )}
          {searchError && (
            <p className="mt-1 text-xs" style={{ color: "var(--cr-danger)" }}>
              {searchError}
            </p>
          )}
        </div>

        {/* View-mode toggle — shown once results are loaded */}
        {results.length > 0 && (
          <div className="mb-4 flex items-center justify-end">
            <CardViewToggle mode={viewMode} onChange={setViewMode} />
          </div>
        )}

        {/* Empty states */}
        {results.length === 0 &&
          !searching &&
          filters.query.trim().length >= 2 && (
            <div
              className="rounded-cr-lg border p-12 text-center text-sm"
              style={{
                borderColor: "var(--cr-border)",
                background: "var(--cr-surface)",
                color: "var(--cr-foreground-muted)",
              }}
            >
              No cards found for &ldquo;{filters.query}&rdquo;
            </div>
          )}
        {filteredResults.length === 0 && results.length > 0 && (
          <div
            className="rounded-cr-lg border p-12 text-center text-sm"
            style={{
              borderColor: "var(--cr-border)",
              background: "var(--cr-surface)",
              color: "var(--cr-foreground-muted)",
            }}
          >
            No results match the current filters.
          </div>
        )}

        {/* ── Card grid — same layout as core-rec /search?tab=cards ── */}
        {filteredResults.length > 0 && (
          <div
            className={
              viewMode === "text"
                ? "grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3"
                : "grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-8"
            }
          >
            {filteredResults.map((card) => (
              <button
                key={card.oracleId}
                onClick={() => handleSelect(card)}
                className="group relative block w-full rounded-lg text-left outline-none"
                style={{
                  opacity: selected?.oracleId === card.oracleId ? 0.75 : 1,
                }}
                title={card.name}
              >
                <MTGCard
                  name={card.name}
                  imageUrl={card.imageUrl ?? undefined}
                  previewImageUrl={card.previewImageUrl ?? undefined}
                  manaCost={card.manaCost ?? undefined}
                  type={card.typeLine}
                  colors={card.colors}
                  rarity={card.rarity ?? undefined}
                  power={card.power ?? undefined}
                  toughness={card.toughness ?? undefined}
                  oracleText={card.oracleText ?? undefined}
                  showHoverPreview
                  viewMode={viewMode}
                />
                {/* Active ring overlay */}
                {selected?.oracleId === card.oracleId && (
                  <div
                    className="pointer-events-none absolute inset-0 rounded-lg"
                    style={{ boxShadow: `0 0 0 2px var(--cr-primary)` }}
                  />
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ── Backdrop ──────────────────────────────────────────────────── */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm"
          onClick={closeDrawer}
          aria-hidden="true"
        />
      )}

      {/* ── Slide-out drawer ──────────────────────────────────────────── */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={
          selected
            ? `${selected.name} — Semantic Inspector`
            : "Semantic Inspector"
        }
        className="fixed right-0 top-0 z-50 flex h-full w-full max-w-2xl flex-col overflow-hidden shadow-2xl"
        style={{
          background: "var(--cr-background)",
          borderLeft: "1px solid var(--cr-border)",
          transform: drawerOpen ? "translateX(0)" : "translateX(100%)",
          transition: "transform 260ms cubic-bezier(0.4, 0, 0.2, 1)",
        }}
      >
        {selected && (
          <>
            {/* Drawer header */}
            <div
              className="flex shrink-0 items-center justify-between border-b px-5 py-4"
              style={{
                borderColor: "var(--cr-border)",
                background: "var(--cr-surface)",
              }}
            >
              <div className="flex items-center gap-3 min-w-0">
                {/* Thumbnail */}
                <div className="w-10 shrink-0">
                  <MTGCard
                    name={selected.name}
                    imageUrl={selected.imageUrl ?? undefined}
                    manaCost={selected.manaCost ?? undefined}
                    type={selected.typeLine}
                    colors={selected.colors}
                    rarity={selected.rarity ?? undefined}
                    power={selected.power ?? undefined}
                    toughness={selected.toughness ?? undefined}
                  />
                </div>
                <div className="min-w-0">
                  <div
                    className="truncate font-bold"
                    style={{ color: "var(--cr-foreground)" }}
                  >
                    {selected.name}
                  </div>
                  <div
                    className="truncate text-xs"
                    style={{ color: "var(--cr-foreground-muted)" }}
                  >
                    {selected.typeLine}
                    {selected.manaCost ? ` · ${selected.manaCost}` : ""}
                    {selected.manaValue !== undefined
                      ? ` · MV ${selected.manaValue}`
                      : ""}
                  </div>
                </div>
              </div>
              <button
                onClick={closeDrawer}
                className="ml-4 shrink-0 rounded-cr-md p-1.5 transition-cr-fast hover:bg-cr-surface-hover"
                aria-label="Close"
              >
                <X
                  className="h-5 w-5"
                  style={{ color: "var(--cr-foreground-muted)" }}
                />
              </button>
            </div>

            {/* Save banner */}
            {saveMsg && (
              <div
                className="shrink-0 border-b px-5 py-2 text-sm"
                style={{
                  background: "var(--cr-primary-subtle)",
                  borderColor: "var(--cr-primary)",
                  color: "var(--cr-primary)",
                }}
              >
                {saveMsg}
              </div>
            )}

            {/* Scrollable body */}
            <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
              {loadingDetail ? (
                <div
                  className="text-sm"
                  style={{ color: "var(--cr-foreground-muted)" }}
                >
                  Loading semantic data…
                </div>
              ) : (
                <>
                  {/* ── Card image + metadata ──────────────────────── */}
                  <div
                    className="flex gap-4 rounded-cr-lg border p-4"
                    style={{
                      background: "var(--cr-card-background)",
                      borderColor: "var(--cr-card-border)",
                    }}
                  >
                    <div className="w-28 shrink-0">
                      <MTGCard
                        name={selected.name}
                        imageUrl={selected.imageUrl ?? undefined}
                        previewImageUrl={selected.previewImageUrl ?? undefined}
                        manaCost={selected.manaCost ?? undefined}
                        type={selected.typeLine}
                        colors={selected.colors}
                        rarity={selected.rarity ?? undefined}
                        power={selected.power ?? undefined}
                        toughness={selected.toughness ?? undefined}
                        oracleText={selected.oracleText ?? undefined}
                        showHoverPreview
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div
                            className="text-lg font-bold"
                            style={{ color: "var(--cr-foreground)" }}
                          >
                            {selected.name}
                          </div>
                          <div
                            className="mt-0.5 text-sm"
                            style={{ color: "var(--cr-foreground-muted)" }}
                          >
                            {selected.typeLine}
                          </div>
                          {selected.manaCost && (
                            <div
                              className="mt-1 font-mono text-xs"
                              style={{ color: "var(--cr-warning)" }}
                            >
                              {selected.manaCost}
                            </div>
                          )}
                        </div>
                        <div className="shrink-0 text-right">
                          {selected.power != null && (
                            <div
                              className="text-xl font-bold"
                              style={{ color: "var(--cr-foreground)" }}
                            >
                              {selected.power}/{selected.toughness}
                            </div>
                          )}
                          <div
                            className="text-xs"
                            style={{ color: "var(--cr-foreground-muted)" }}
                          >
                            {selected.colors.length > 0
                              ? selected.colors.join(", ")
                              : "Colorless"}
                          </div>
                        </div>
                      </div>
                      {selected.oracleText && (
                        <div
                          className="mt-3 rounded-cr-sm px-3 py-2 text-sm italic leading-relaxed"
                          style={{
                            background: "var(--cr-surface)",
                            color: "var(--cr-foreground-secondary)",
                          }}
                        >
                          {selected.oracleText}
                        </div>
                      )}
                      {semantic && (
                        <div className="mt-3 flex items-center gap-2">
                          <StatusBadge status={semantic.reviewStatus} />
                          <span
                            className="text-xs"
                            style={{ color: "var(--cr-foreground-muted)" }}
                          >
                            Updated{" "}
                            {new Date(semantic.updatedAt).toLocaleString()}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* ── Semantic parse panels ─────────────────────── */}
                  <div className="grid grid-cols-2 gap-3">
                    <ParsePanel
                      label="Machine Parse"
                      accentColor="var(--cr-secondary)"
                      version={semantic?.parserVersion ?? null}
                      data={semantic?.machineParse ?? null}
                    />
                    <ParsePanel
                      label="Human Override"
                      accentColor="var(--cr-warning)"
                      version={null}
                      data={semantic?.humanOverride ?? null}
                    />
                  </div>

                  {/* ── Effective parse ───────────────────────────── */}
                  {semantic?.effectiveParse && (
                    <div
                      className="rounded-cr-lg border p-4"
                      style={{
                        background: "var(--cr-card-background)",
                        borderColor: "var(--cr-card-border)",
                      }}
                    >
                      <SectionLabel>
                        Effective Parse (used for comparisons)
                      </SectionLabel>
                      <pre
                        className="max-h-48 overflow-auto rounded-cr-sm p-2 text-xs leading-relaxed"
                        style={{
                          background: "var(--cr-surface)",
                          color: "var(--cr-foreground-secondary)",
                        }}
                      >
                        {JSON.stringify(semantic.effectiveParse, null, 2)}
                      </pre>
                    </div>
                  )}

                  {/* ── Replacement suggestions ───────────────────── */}
                  <div
                    className="rounded-cr-lg border p-4"
                    style={{
                      background: "var(--cr-card-background)",
                      borderColor: "var(--cr-card-border)",
                    }}
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <SectionLabel>Replacement Suggestions</SectionLabel>
                      <span
                        className="text-xs"
                        style={{ color: "var(--cr-foreground-muted)" }}
                      >
                        {replacements.length > 0
                          ? `${replacements.length} candidates`
                          : "none yet"}
                      </span>
                    </div>

                    {replacements.length === 0 ? (
                      <p
                        className="text-sm"
                        style={{ color: "var(--cr-foreground-muted)" }}
                      >
                        No replacements scored yet — pair analysis may still be
                        running.
                      </p>
                    ) : (
                      <>
                        {/* Replacement card grid */}
                        <div className="mb-4 grid grid-cols-4 gap-2 sm:grid-cols-5 md:grid-cols-6">
                          {replacements.slice(0, 12).map((r) => (
                            <button
                              key={r.candidateOracleId}
                              onClick={() =>
                                handleSelect({
                                  ...r.candidate,
                                  oracleId: r.candidateOracleId,
                                  typeLine: "",
                                  manaValue: r.candidate.manaValue,
                                  manaCost: null,
                                  oracleText: null,
                                  power: null,
                                  toughness: null,
                                })
                              }
                              className="block w-full rounded-cr-sm"
                              title={`${r.candidate.name} — score ${r.replacementScore}`}
                            >
                              <MTGCard
                                name={r.candidate.name}
                                imageUrl={r.candidate.imageUri ?? undefined}
                                previewImageUrl={r.candidate.imageUri ?? undefined}
                                colors={r.candidate.colors}
                                showHoverPreview
                              />
                            </button>
                          ))}
                        </div>

                        {/* Detail table */}
                        <div className="overflow-x-auto">
                          <table className="w-full border-collapse text-xs">
                            <thead>
                              <tr
                                style={{
                                  borderBottom: "1px solid var(--cr-border)",
                                }}
                              >
                                {[
                                  "Candidate",
                                  "Type",
                                  "Score",
                                  "Same",
                                  "Cross",
                                  "Class",
                                  "Conf",
                                ].map((h) => (
                                  <th
                                    key={h}
                                    className="px-2 py-1.5 text-left font-medium uppercase tracking-wider"
                                    style={{
                                      color: "var(--cr-foreground-muted)",
                                      fontSize: "10px",
                                    }}
                                  >
                                    {h}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {replacements.map((r, i) => {
                                const classColor: Record<string, string> = {
                                  STRICT: "var(--cr-success)",
                                  NEAR_STRICT: "#84cc16",
                                  ROLE: "var(--cr-warning)",
                                  SIMILAR: "var(--cr-foreground-muted)",
                                  UNSURE: "var(--cr-foreground-disabled)",
                                };
                                const color =
                                  classColor[r.classification] ??
                                  "var(--cr-foreground-muted)";
                                return (
                                  <tr
                                    key={r.candidateOracleId}
                                    style={{
                                      borderBottom:
                                        "1px solid var(--cr-border)",
                                      background:
                                        i % 2 === 0
                                          ? "transparent"
                                          : "var(--cr-surface)",
                                    }}
                                  >
                                    <td className="px-2 py-1.5">
                                      <CardHoverPreview
                                        name={r.candidate.name}
                                        style={{
                                          color: "var(--cr-primary)",
                                          textDecoration: "none",
                                          fontWeight: "bold",
                                        }}
                                      />
                                    </td>
                                    <td
                                      className="px-2 py-1.5"
                                      style={{
                                        color: "var(--cr-foreground-muted)",
                                      }}
                                    >
                                      {r.colorRelationship.replace(/_/g, " ")}
                                    </td>
                                    <td
                                      className="px-2 py-1.5 font-bold"
                                      style={{ color: "var(--cr-foreground)" }}
                                    >
                                      {r.replacementScore}
                                    </td>
                                    <td
                                      className="px-2 py-1.5"
                                      style={{ color: "var(--cr-secondary)" }}
                                    >
                                      {r.sameColorScore}
                                    </td>
                                    <td
                                      className="px-2 py-1.5"
                                      style={{ color: "var(--cr-info)" }}
                                    >
                                      {r.crossColorScore}
                                    </td>
                                    <td className="px-2 py-1.5">
                                      <span
                                        className="rounded-cr-sm px-1.5 py-0.5 text-xs font-bold"
                                        style={{
                                          background: `${color}22`,
                                          color,
                                        }}
                                      >
                                        {r.classification}
                                      </span>
                                    </td>
                                    <td
                                      className="px-2 py-1.5"
                                      style={{
                                        color: "var(--cr-foreground-muted)",
                                      }}
                                    >
                                      {(r.confidence * 100).toFixed(0)}%
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </>
                    )}
                  </div>

                  {/* ── Human override form ───────────────────────── */}
                  <div
                    className="rounded-cr-lg border p-4"
                    style={{
                      background: "var(--cr-card-background)",
                      borderColor: "var(--cr-card-border)",
                    }}
                  >
                    <div
                      className="mb-1 text-sm font-bold"
                      style={{ color: "var(--cr-foreground)" }}
                    >
                      Apply Human Override
                    </div>
                    <p
                      className="mb-4 text-sm"
                      style={{ color: "var(--cr-foreground-muted)" }}
                    >
                      Enter a JSON object of corrected semantic fields. The
                      override is stored separately from the machine parse and
                      triggers reanalysis of affected pairs.
                    </p>
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        setOverrideLoading(true);
                        try {
                          const body = new FormData(e.currentTarget);
                          await fetch(
                            `/api/cards/${selected.oracleId}/semantic-override`,
                            { method: "POST", body },
                          );
                          setSaveMsg(
                            "Override saved. Targeted reanalysis job queued.",
                          );
                        } catch {
                          setSaveMsg("Error saving override — check console.");
                        } finally {
                          setOverrideLoading(false);
                        }
                      }}
                    >
                      <fieldset
                        disabled={overrideLoading}
                        style={{ border: "none", padding: 0, margin: 0 }}
                      >
                        <input
                          type="hidden"
                          name="oracle_id"
                          value={selected.oracleId}
                        />
                        <input
                          type="hidden"
                          name="return_q"
                          value={filters.query}
                        />

                        <div className="mb-3">
                          <FieldLabel>Override JSON</FieldLabel>
                          <textarea
                            name="override_json"
                            rows={8}
                            className="w-full rounded-cr-md border p-2 font-mono text-xs outline-none transition-cr-fast"
                            style={{
                              background: "var(--cr-input-background)",
                              borderColor: "var(--cr-input-border)",
                              color: "var(--cr-foreground)",
                              resize: "vertical",
                            }}
                            defaultValue={
                              semantic?.humanOverride
                                ? JSON.stringify(
                                    semantic.humanOverride,
                                    null,
                                    2,
                                  )
                                : "{\n  \n}"
                            }
                            onFocus={(e) =>
                              (e.currentTarget.style.borderColor =
                                "var(--cr-input-focus-border)")
                            }
                            onBlur={(e) =>
                              (e.currentTarget.style.borderColor =
                                "var(--cr-input-border)")
                            }
                          />
                        </div>

                        <div className="mb-4">
                          <FieldLabel>Override Reason</FieldLabel>
                          <input
                            type="text"
                            name="reason"
                            placeholder="e.g. missing keyword, wrong effect family…"
                            className="w-full rounded-cr-md border px-3 py-2 text-sm outline-none transition-cr-fast"
                            style={{
                              background: "var(--cr-input-background)",
                              borderColor: "var(--cr-input-border)",
                              color: "var(--cr-foreground)",
                            }}
                            onFocus={(e) =>
                              (e.currentTarget.style.borderColor =
                                "var(--cr-input-focus-border)")
                            }
                            onBlur={(e) =>
                              (e.currentTarget.style.borderColor =
                                "var(--cr-input-border)")
                            }
                          />
                        </div>

                        <div className="flex gap-2">
                          <button
                            type="submit"
                            className="rounded-cr-md px-4 py-2 text-sm font-semibold transition-cr-fast"
                            style={{
                              background: "var(--cr-primary)",
                              color: "var(--cr-primary-foreground)",
                            }}
                          >
                            Save Override &amp; Queue Reanalysis
                          </button>
                          {semantic?.humanOverride && (
                            <button
                              type="submit"
                              name="clear_override"
                              value="1"
                              className="rounded-cr-md px-4 py-2 text-sm font-semibold transition-cr-fast"
                              style={{
                                background: "var(--cr-surface-hover)",
                                color: "var(--cr-foreground-muted)",
                              }}
                            >
                              Clear Override
                            </button>
                          )}
                        </div>
                      </fieldset>
                    </form>
                  </div>
                </>
              )}
            </div>
          </>
        )}
      </aside>
    </>
  );
}

/* ── Small presentational helpers ───────────────────────────────────────── */

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="mb-2 text-xs font-semibold uppercase tracking-widest"
      style={{ color: "var(--cr-foreground-muted)" }}
    >
      {children}
    </div>
  );
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <label
      className="mb-1 block text-xs"
      style={{ color: "var(--cr-foreground-muted)" }}
    >
      {children}
    </label>
  );
}

function ParsePanel({
  label,
  accentColor,
  version,
  data,
}: {
  label: string;
  accentColor: string;
  version: string | null;
  data: Record<string, unknown> | null;
}) {
  return (
    <div
      className="rounded-cr-lg border p-3"
      style={{
        background: "var(--cr-card-background)",
        borderColor: "var(--cr-card-border)",
      }}
    >
      <div className="mb-2 flex items-center justify-between">
        <span
          className="text-xs font-semibold uppercase tracking-widest"
          style={{ color: accentColor }}
        >
          {label}
        </span>
        {version && (
          <span
            className="text-xs"
            style={{ color: "var(--cr-foreground-muted)" }}
          >
            v{version}
          </span>
        )}
      </div>
      {data ? (
        <pre
          className="max-h-52 overflow-auto rounded-cr-sm p-2 text-xs leading-relaxed"
          style={{
            background: "var(--cr-surface)",
            color: "var(--cr-foreground-secondary)",
          }}
        >
          {JSON.stringify(data, null, 2)}
        </pre>
      ) : (
        <span
          className="text-xs"
          style={{ color: "var(--cr-foreground-muted)" }}
        >
          —
        </span>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colorMap: Record<string, string> = {
    APPROVED: "var(--cr-success)",
    NEEDS_REVIEW: "var(--cr-warning)",
    OVERRIDDEN: "var(--cr-primary)",
    PENDING: "var(--cr-foreground-muted)",
  };
  const color = colorMap[status] ?? "var(--cr-foreground-muted)";
  return (
    <span
      className="rounded-cr-sm px-2 py-0.5 text-xs font-bold uppercase tracking-wider"
      style={{ background: `${color}22`, color }}
    >
      {status}
    </span>
  );
}
