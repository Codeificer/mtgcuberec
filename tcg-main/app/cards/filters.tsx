"use client";

/**
 * CardSearchFilters
 *
 * Client component that provides live-update filter UX.
 * Wraps a plain HTML <form> so it works without JS via progressive enhancement.
 * With JS, submitting updates the URL and re-renders the Server Component.
 */

import { useRouter } from "next/navigation";
import { useCallback } from "react";

type Defaults = {
  q: string;
  colors: string[];
  exactColors: boolean;
  supertypes: string[];
  types: string[];
  subtypes: string[];
  rarities: string[];
  oracleText: string;
  keywords: string[];
  formats: string[];
  set: string;
  collectorNumber: string;
  finish: string;
  cmcMin: number | string;
  cmcMax: number | string;
  powerMin: number | string;
  powerMax: number | string;
  toughnessMin: number | string;
  toughnessMax: number | string;
  priceMin: number | string;
  priceMax: number | string;
  includeTokens: boolean;
  includeArtCards: boolean;
  includeNumberedCards: boolean;
};

const ALL_COLORS = ["W", "U", "B", "R", "G"];
const COLOR_LABELS: Record<string, string> = {
  W: "White (W)",
  U: "Blue (U)",
  B: "Black (B)",
  R: "Red (R)",
  G: "Green (G)",
};

const ALL_RARITIES = ["common", "uncommon", "rare", "mythic"];
const ALL_SUPERTYPES = ["Basic", "Legendary", "Snow", "World"];
const ALL_FORMATS = [
  ["standard", "Standard"],
  ["pioneer", "Pioneer"],
  ["modern", "Modern"],
  ["legacy", "Legacy"],
  ["vintage", "Vintage"],
  ["commander", "Commander"],
] as const;
const RARITY_LABELS: Record<string, string> = {
  common: "Common",
  uncommon: "Uncommon",
  rare: "Rare",
  mythic: "Mythic",
};

export default function CardSearchFilters({
  defaults,
  basePath = "/magic-the-gathering/cards",
  initialOpen = false,
}: {
  defaults: Defaults;
  basePath?: string;
  initialOpen?: boolean;
}) {
  const router = useRouter();

  const handleSubmit = useCallback(
    (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      const sp = new URLSearchParams();

      const q = (fd.get("q") as string | null)?.trim();
      if (q) sp.set("q", q);

      const colors = fd.getAll("colors") as string[];
      if (colors.length) sp.set("colors", colors.join(","));
      if (fd.get("exactColors")) sp.set("exactColors", "true");

      const supertypes = fd.getAll("supertypes") as string[];
      if (supertypes.length) sp.set("supertypes", supertypes.join(","));

      const types = (fd.get("types") as string | null)?.trim();
      if (types) sp.set("types", types);

      const subtypes = (fd.get("subtypes") as string | null)?.trim();
      if (subtypes) sp.set("subtypes", subtypes);

      const rarities = fd.getAll("rarities") as string[];
      if (rarities.length) sp.set("rarities", rarities.join(","));

      const oracleText = (fd.get("oracleText") as string | null)?.trim();
      if (oracleText) sp.set("oracleText", oracleText);

      const keywords = (fd.get("keywords") as string | null)?.trim();
      if (keywords) sp.set("keywords", keywords);

      const formats = fd.getAll("formats") as string[];
      if (formats.length) sp.set("formats", formats.join(","));

      const set = (fd.get("set") as string | null)?.trim();
      if (set) sp.set("set", set);

      const collectorNumber = (
        fd.get("collectorNumber") as string | null
      )?.trim();
      if (collectorNumber) sp.set("collectorNumber", collectorNumber);

      const finish = (fd.get("finish") as string | null)?.trim();
      if (finish) sp.set("finish", finish);

      const cmcMin = (fd.get("cmcMin") as string | null)?.trim();
      if (cmcMin) sp.set("cmcMin", cmcMin);

      const cmcMax = (fd.get("cmcMax") as string | null)?.trim();
      if (cmcMax) sp.set("cmcMax", cmcMax);

      for (const name of [
        "powerMin",
        "powerMax",
        "toughnessMin",
        "toughnessMax",
        "priceMin",
        "priceMax",
      ]) {
        const value = (fd.get(name) as string | null)?.trim();
        if (value) sp.set(name, value);
      }

      for (const name of [
        "includeTokens",
        "includeArtCards",
        "includeNumberedCards",
      ]) {
        if (fd.get(name)) sp.set(name, "true");
      }

      // Reset to page 1 on filter change
      router.push(`${basePath}?${sp.toString()}`);
    },
    [basePath, router],
  );

  const activeFilterCount =
    defaults.colors.length +
    defaults.supertypes.length +
    defaults.types.length +
    defaults.subtypes.length +
    defaults.rarities.length +
    defaults.keywords.length +
    defaults.formats.length +
    [
      defaults.oracleText,
      defaults.set,
      defaults.collectorNumber,
      defaults.finish,
      defaults.cmcMin,
      defaults.cmcMax,
      defaults.powerMin,
      defaults.powerMax,
      defaults.toughnessMin,
      defaults.toughnessMax,
      defaults.priceMin,
      defaults.priceMax,
    ].filter((value) => value !== "").length +
    [
      defaults.exactColors,
      defaults.includeTokens,
      defaults.includeArtCards,
      defaults.includeNumberedCards,
    ].filter(Boolean).length;

  return (
    <form
      className="search-panel"
      action={basePath}
      method="get"
      onSubmit={handleSubmit}
      style={{ flexDirection: "column", gap: 14 }}
    >
      {/* Name search row */}
      <div style={{ display: "flex", gap: 10 }}>
        <input
          name="q"
          defaultValue={defaults.q}
          placeholder='Search by name, e.g. "Lightning Bolt"…'
          aria-label="Card name search"
          style={{ flex: 1 }}
        />
        <button className="button" type="submit">
          Search cards
        </button>
        {(defaults.q || activeFilterCount > 0) && (
          <a
            href={basePath}
            className="button button--outline button--small"
            style={{ alignSelf: "center" }}
          >
            Clear
          </a>
        )}
      </div>

      {/* Advanced filters row */}
      <details
        style={{ width: "100%" }}
        open={initialOpen || activeFilterCount > 0 || undefined}
      >
        <summary
          style={{
            cursor: "pointer",
            color: "var(--mint-dark)",
            fontSize: ".82rem",
            fontWeight: 700,
            userSelect: "none",
          }}
        >
          Advanced filters
          {activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
        </summary>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
            gap: 16,
            marginTop: 14,
          }}
        >
          {/* Colors */}
          <fieldset
            style={{
              border: "1px solid var(--line)",
              borderRadius: 9,
              padding: "10px 14px",
            }}
          >
            <legend
              style={{
                fontSize: ".75rem",
                fontWeight: 800,
                color: "var(--muted)",
                padding: "0 4px",
              }}
            >
              Colors
            </legend>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 8,
                marginTop: 4,
              }}
            >
              {ALL_COLORS.map((c) => (
                <label
                  key={c}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 5,
                    fontSize: ".8rem",
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    name="colors"
                    value={c}
                    defaultChecked={defaults.colors.includes(c)}
                  />
                  {COLOR_LABELS[c]}
                </label>
              ))}
            </div>
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                marginTop: 10,
                fontSize: ".75rem",
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                name="exactColors"
                value="true"
                defaultChecked={defaults.exactColors}
              />
              Match exactly these colors
            </label>
          </fieldset>

          <fieldset
            style={{
              border: "1px solid var(--line)",
              borderRadius: 9,
              padding: "10px 14px",
            }}
          >
            <legend
              style={{
                fontSize: ".75rem",
                fontWeight: 800,
                color: "var(--muted)",
                padding: "0 4px",
              }}
            >
              Supertype
            </legend>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 8,
                marginTop: 4,
              }}
            >
              {ALL_SUPERTYPES.map((supertype) => (
                <label
                  key={supertype}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 5,
                    fontSize: ".8rem",
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    name="supertypes"
                    value={supertype}
                    defaultChecked={defaults.supertypes.includes(supertype)}
                  />
                  {supertype}
                </label>
              ))}
            </div>
          </fieldset>

          {/* Type */}
          <div>
            <label
              htmlFor="types-input"
              style={{
                display: "block",
                fontSize: ".75rem",
                fontWeight: 800,
                color: "var(--muted)",
                marginBottom: 6,
              }}
            >
              Type
            </label>
            <input
              id="types-input"
              name="types"
              className="field"
              defaultValue={defaults.types.join(",")}
              placeholder='e.g. "Creature,Instant"'
            />
          </div>

          <div>
            <label
              htmlFor="subtypes-input"
              style={{
                display: "block",
                fontSize: ".75rem",
                fontWeight: 800,
                color: "var(--muted)",
                marginBottom: 6,
              }}
            >
              Subtypes
            </label>
            <input
              id="subtypes-input"
              name="subtypes"
              className="field"
              defaultValue={defaults.subtypes.join(",")}
              placeholder='e.g. "Wizard,Dragon"'
            />
          </div>

          {/* Rarity */}
          <fieldset
            style={{
              border: "1px solid var(--line)",
              borderRadius: 9,
              padding: "10px 14px",
            }}
          >
            <legend
              style={{
                fontSize: ".75rem",
                fontWeight: 800,
                color: "var(--muted)",
                padding: "0 4px",
              }}
            >
              Rarity
            </legend>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 8,
                marginTop: 4,
              }}
            >
              {ALL_RARITIES.map((r) => (
                <label
                  key={r}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 5,
                    fontSize: ".8rem",
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    name="rarities"
                    value={r}
                    defaultChecked={defaults.rarities.includes(r)}
                  />
                  {RARITY_LABELS[r]}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset
            style={{
              border: "1px solid var(--line)",
              borderRadius: 9,
              padding: "10px 14px",
            }}
          >
            <legend
              style={{
                fontSize: ".75rem",
                fontWeight: 800,
                color: "var(--muted)",
                padding: "0 4px",
              }}
            >
              Format legality
            </legend>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 8,
                marginTop: 4,
              }}
            >
              {ALL_FORMATS.map(([value, label]) => (
                <label
                  key={value}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 5,
                    fontSize: ".8rem",
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    name="formats"
                    value={value}
                    defaultChecked={defaults.formats.includes(value)}
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>

          {/* CMC range */}
          <div>
            <span
              style={{
                display: "block",
                fontSize: ".75rem",
                fontWeight: 800,
                color: "var(--muted)",
                marginBottom: 6,
              }}
            >
              CMC
            </span>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                name="cmcMin"
                type="number"
                min={0}
                max={20}
                className="field"
                defaultValue={
                  defaults.cmcMin !== "" ? String(defaults.cmcMin) : ""
                }
                placeholder="Min"
                style={{ width: "50%" }}
              />
              <input
                name="cmcMax"
                type="number"
                min={0}
                max={20}
                className="field"
                defaultValue={
                  defaults.cmcMax !== "" ? String(defaults.cmcMax) : ""
                }
                placeholder="Max"
                style={{ width: "50%" }}
              />
            </div>
          </div>

          <div>
            <span
              style={{
                display: "block",
                fontSize: ".75rem",
                fontWeight: 800,
                color: "var(--muted)",
                marginBottom: 6,
              }}
            >
              Power
            </span>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                name="powerMin"
                type="number"
                min={0}
                max={99}
                className="field"
                defaultValue={defaults.powerMin}
                placeholder="Min"
                aria-label="Minimum power"
              />
              <input
                name="powerMax"
                type="number"
                min={0}
                max={99}
                className="field"
                defaultValue={defaults.powerMax}
                placeholder="Max"
                aria-label="Maximum power"
              />
            </div>
          </div>

          <div>
            <span
              style={{
                display: "block",
                fontSize: ".75rem",
                fontWeight: 800,
                color: "var(--muted)",
                marginBottom: 6,
              }}
            >
              Toughness
            </span>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                name="toughnessMin"
                type="number"
                min={0}
                max={99}
                className="field"
                defaultValue={defaults.toughnessMin}
                placeholder="Min"
                aria-label="Minimum toughness"
              />
              <input
                name="toughnessMax"
                type="number"
                min={0}
                max={99}
                className="field"
                defaultValue={defaults.toughnessMax}
                placeholder="Max"
                aria-label="Maximum toughness"
              />
            </div>
          </div>

          {/* Oracle text */}
          <div>
            <label
              htmlFor="oracle-input"
              style={{
                display: "block",
                fontSize: ".75rem",
                fontWeight: 800,
                color: "var(--muted)",
                marginBottom: 6,
              }}
            >
              Rules text contains
            </label>
            <input
              id="oracle-input"
              name="oracleText"
              className="field"
              defaultValue={defaults.oracleText}
              placeholder='e.g. "draw a card"'
            />
          </div>

          <div>
            <label
              htmlFor="keywords-input"
              style={{
                display: "block",
                fontSize: ".75rem",
                fontWeight: 800,
                color: "var(--muted)",
                marginBottom: 6,
              }}
            >
              Keyword abilities
            </label>
            <input
              id="keywords-input"
              name="keywords"
              className="field"
              defaultValue={defaults.keywords.join(",")}
              placeholder='e.g. "Flying,Ward"'
            />
          </div>

          <div>
            <label
              htmlFor="set-input"
              style={{
                display: "block",
                fontSize: ".75rem",
                fontWeight: 800,
                color: "var(--muted)",
                marginBottom: 6,
              }}
            >
              Set code or name
            </label>
            <input
              id="set-input"
              name="set"
              className="field"
              defaultValue={defaults.set}
              placeholder="e.g. CMM or Commander Masters"
            />
          </div>

          <div>
            <label
              htmlFor="collector-input"
              style={{
                display: "block",
                fontSize: ".75rem",
                fontWeight: 800,
                color: "var(--muted)",
                marginBottom: 6,
              }}
            >
              Collector number
            </label>
            <input
              id="collector-input"
              name="collectorNumber"
              className="field"
              defaultValue={defaults.collectorNumber}
              placeholder="e.g. 396"
            />
          </div>

          <div>
            <label
              htmlFor="finish-input"
              style={{
                display: "block",
                fontSize: ".75rem",
                fontWeight: 800,
                color: "var(--muted)",
                marginBottom: 6,
              }}
            >
              Finish availability
            </label>
            <select
              id="finish-input"
              name="finish"
              className="field"
              defaultValue={defaults.finish}
            >
              <option value="">Any finish</option>
              <option value="nonfoil">Nonfoil</option>
              <option value="foil">Foil</option>
              <option value="etched">Etched</option>
            </select>
          </div>

          <div>
            <span
              style={{
                display: "block",
                fontSize: ".75rem",
                fontWeight: 800,
                color: "var(--muted)",
                marginBottom: 6,
              }}
            >
              USD reference price
            </span>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                name="priceMin"
                type="number"
                min={0}
                step="0.01"
                className="field"
                defaultValue={defaults.priceMin}
                placeholder="Min"
                aria-label="Minimum price"
              />
              <input
                name="priceMax"
                type="number"
                min={0}
                step="0.01"
                className="field"
                defaultValue={defaults.priceMax}
                placeholder="Max"
                aria-label="Maximum price"
              />
            </div>
          </div>

          <fieldset
            style={{
              border: "1px solid var(--line)",
              borderRadius: 9,
              padding: "10px 14px",
            }}
          >
            <legend
              style={{
                fontSize: ".75rem",
                fontWeight: 800,
                color: "var(--muted)",
                padding: "0 4px",
              }}
            >
              Include variants
            </legend>
            <div style={{ display: "grid", gap: 7, marginTop: 4 }}>
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: ".8rem",
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  name="includeTokens"
                  value="true"
                  defaultChecked={defaults.includeTokens}
                />{" "}
                Tokens
              </label>
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: ".8rem",
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  name="includeArtCards"
                  value="true"
                  defaultChecked={defaults.includeArtCards}
                />{" "}
                Art Series cards
              </label>
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: ".8rem",
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  name="includeNumberedCards"
                  value="true"
                  defaultChecked={defaults.includeNumberedCards}
                />{" "}
                Numbered variants
              </label>
            </div>
          </fieldset>
        </div>
      </details>
    </form>
  );
}
