"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";

interface KeywordAbility {
  id: string;
  name: string;
  source: string;
  inCardData: boolean;
  cardCount: number;
}

interface KeywordSynergy {
  id: string;
  description: string;
  weight: number;
  isActive: boolean;
  source: string;
  abilityOne: KeywordAbility;
  abilityTwo: KeywordAbility;
}

interface CatalogResponse {
  abilities: KeywordAbility[];
  synergies: KeywordSynergy[];
  stats: {
    abilityCount: number;
    cardDerivedAbilityCount: number;
    synergyCount: number;
    activeSynergyCount: number;
  };
}

const fieldStyle: React.CSSProperties = {
  width: "100%",
  border: "1px solid var(--cr-input-border)",
  borderRadius: "6px",
  background: "var(--cr-input-background)",
  color: "var(--cr-foreground)",
  padding: "9px 10px",
  fontSize: "13px",
};

export function KeywordSynergiesClient() {
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [abilityOne, setAbilityOne] = useState("");
  const [abilityTwo, setAbilityTwo] = useState("");
  const [description, setDescription] = useState("");
  const [weight, setWeight] = useState("1");

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/keyword-synergies", { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? `HTTP ${response.status}`);
      setCatalog(body);
    } catch (loadError: any) {
      setError(loadError.message ?? "Failed to load ability synergies");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const filteredSynergies = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return catalog?.synergies ?? [];
    return (catalog?.synergies ?? []).filter((synergy) =>
      [synergy.abilityOne.name, synergy.abilityTwo.name, synergy.description]
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  }, [catalog, search]);

  const saveSynergy = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const response = await fetch("/api/keyword-synergies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ability_one: abilityOne,
          ability_two: abilityTwo,
          synergy: description,
          weight: Number(weight),
          source: "MANUAL",
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? `HTTP ${response.status}`);
      setAbilityOne("");
      setAbilityTwo("");
      setDescription("");
      setWeight("1");
      setMessage("Ability synergy saved.");
      await loadCatalog();
    } catch (saveError: any) {
      setError(saveError.message ?? "Failed to save ability synergy");
    } finally {
      setSaving(false);
    }
  };

  const syncAbilities = async () => {
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const response = await fetch("/api/keyword-synergies/sync-abilities", {
        method: "POST",
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? `HTTP ${response.status}`);
      setMessage(
        `Synced ${body.cardDerivedCount} abilities from card keyword data.`
      );
      await loadCatalog();
    } catch (syncError: any) {
      setError(syncError.message ?? "Failed to sync abilities");
    } finally {
      setSaving(false);
    }
  };

  const toggleSynergy = async (synergy: KeywordSynergy) => {
    setError(null);
    const response = await fetch(`/api/keyword-synergies/${synergy.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: !synergy.isActive }),
    });
    const body = await response.json();
    if (!response.ok) {
      setError(body.error ?? `HTTP ${response.status}`);
      return;
    }
    setCatalog((current) =>
      current
        ? {
            ...current,
            synergies: current.synergies.map((item) =>
              item.id === synergy.id ? { ...item, isActive: !item.isActive } : item
            ),
            stats: {
              ...current.stats,
              activeSynergyCount:
                current.stats.activeSynergyCount + (synergy.isActive ? -1 : 1),
            },
          }
        : current
    );
  };

  return (
    <div style={{ maxWidth: "1200px", margin: "0 auto", color: "var(--cr-foreground)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: "16px", alignItems: "flex-start", marginBottom: "22px" }}>
        <div>
          <h1 style={{ margin: "0 0 6px", fontSize: "24px" }}>Ability Synergies</h1>
          <p style={{ margin: 0, color: "var(--cr-foreground-secondary)", fontSize: "14px" }}>
            Define symmetric keyword pairs that bias replacement candidates sharing an ability with the source card.
          </p>
        </div>
        <button type="button" onClick={syncAbilities} disabled={saving} style={buttonStyle}>
          Sync abilities from cards
        </button>
      </div>

      {error && <Notice color="#ef4444">{error}</Notice>}
      {message && <Notice color="#22c55e">{message}</Notice>}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "10px", marginBottom: "18px" }}>
        <Stat label="Abilities" value={catalog?.stats.abilityCount ?? 0} />
        <Stat label="From card data" value={catalog?.stats.cardDerivedAbilityCount ?? 0} />
        <Stat label="Synergy pairs" value={catalog?.stats.synergyCount ?? 0} />
        <Stat label="Active pairs" value={catalog?.stats.activeSynergyCount ?? 0} />
      </div>

      <form onSubmit={saveSynergy} style={{ background: "var(--cr-card-background)", border: "1px solid var(--cr-card-border)", borderRadius: "8px", padding: "16px", marginBottom: "18px" }}>
        <h2 style={{ fontSize: "16px", margin: "0 0 12px" }}>Add or update a synergy</h2>
        <datalist id="keyword-ability-options">
          {(catalog?.abilities ?? []).map((ability) => (
            <option key={ability.id} value={ability.name} />
          ))}
        </datalist>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 110px", gap: "10px", marginBottom: "10px" }}>
          <input required list="keyword-ability-options" value={abilityOne} onChange={(event) => setAbilityOne(event.target.value)} placeholder="First ability" style={fieldStyle} />
          <input required list="keyword-ability-options" value={abilityTwo} onChange={(event) => setAbilityTwo(event.target.value)} placeholder="Second ability" style={fieldStyle} />
          <input required type="number" min="0" max="5" step="0.1" value={weight} onChange={(event) => setWeight(event.target.value)} aria-label="Synergy weight" style={fieldStyle} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: "10px" }}>
          <textarea required value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Explain why these abilities work well together…" rows={2} style={{ ...fieldStyle, resize: "vertical" }} />
          <button type="submit" disabled={saving} style={{ ...buttonStyle, minWidth: "120px" }}>
            {saving ? "Saving…" : "Save synergy"}
          </button>
        </div>
      </form>

      <section style={{ background: "var(--cr-card-background)", border: "1px solid var(--cr-card-border)", borderRadius: "8px", padding: "16px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", marginBottom: "12px" }}>
          <h2 style={{ fontSize: "16px", margin: 0 }}>Stored synergy pairs</h2>
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search abilities or descriptions…" style={{ ...fieldStyle, width: "300px" }} />
        </div>
        {loading ? (
          <div style={{ color: "var(--cr-foreground-secondary)", padding: "20px 0" }}>Loading ability catalog…</div>
        ) : (
          <div style={{ overflowX: "auto", maxHeight: "650px", overflowY: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px" }}>
              <thead style={{ position: "sticky", top: 0, background: "var(--cr-card-background)" }}>
                <tr style={{ color: "var(--cr-foreground-secondary)", borderBottom: "1px solid var(--cr-card-border)", textAlign: "left" }}>
                  <th style={cellStyle}>Ability one</th>
                  <th style={cellStyle}>Ability two</th>
                  <th style={cellStyle}>Synergy</th>
                  <th style={cellStyle}>Weight</th>
                  <th style={cellStyle}>Source</th>
                  <th style={cellStyle}>Active</th>
                </tr>
              </thead>
              <tbody>
                {filteredSynergies.map((synergy) => (
                  <tr key={synergy.id} style={{ borderBottom: "1px solid var(--cr-background)", opacity: synergy.isActive ? 1 : 0.55 }}>
                    <td style={{ ...cellStyle, color: "#38bdf8", fontWeight: 600 }}>{synergy.abilityOne.name}</td>
                    <td style={{ ...cellStyle, color: "#a78bfa", fontWeight: 600 }}>{synergy.abilityTwo.name}</td>
                    <td style={{ ...cellStyle, color: "var(--cr-foreground-secondary)", minWidth: "420px" }}>{synergy.description}</td>
                    <td style={cellStyle}>{synergy.weight.toFixed(1)}</td>
                    <td style={{ ...cellStyle, color: "var(--cr-foreground-muted)" }}>{synergy.source}</td>
                    <td style={cellStyle}>
                      <button type="button" onClick={() => toggleSynergy(synergy)} style={{ ...buttonStyle, padding: "4px 9px", color: synergy.isActive ? "#22c55e" : "var(--cr-foreground-secondary)" }}>
                        {synergy.isActive ? "Enabled" : "Disabled"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div style={{ background: "var(--cr-card-background)", border: "1px solid var(--cr-card-border)", borderRadius: "8px", padding: "12px" }}>
      <div style={{ color: "var(--cr-foreground-secondary)", fontSize: "11px" }}>{label}</div>
      <div style={{ fontSize: "22px", fontWeight: 700 }}>{value.toLocaleString()}</div>
    </div>
  );
}

function Notice({ color, children }: { color: string; children: React.ReactNode }) {
  return <div style={{ color, border: `1px solid ${color}55`, background: `${color}15`, borderRadius: "6px", padding: "9px 12px", marginBottom: "12px", fontSize: "13px" }}>{children}</div>;
}

const cellStyle = { padding: "8px", verticalAlign: "top" as const };
const buttonStyle: React.CSSProperties = {
  border: "1px solid var(--cr-input-border)",
  borderRadius: "6px",
  background: "var(--cr-input-background)",
  color: "var(--cr-foreground)",
  padding: "8px 12px",
  fontSize: "12px",
  fontWeight: 600,
  cursor: "pointer",
};
