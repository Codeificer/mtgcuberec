"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { FileUp, Plus, Trash2 } from "lucide-react";
import type { DeckEntry, ParsedDeckList } from "@repo/mtg-deck-import";
import { CardListInput } from "@/components/card-list-input";
import {
  clearDeckStorage,
  PRIVACY_EVENT,
  readPrivacyPreferences,
  type PrivacyPreferences,
} from "@/lib/privacy-preferences.mjs";

type DeckCard = DeckEntry & {
  id: string;
  cost: number | null;
  role: string;
};

const knownMtgCards: Record<string, { cost: number; role: string }> = {
  "arcane signet": { cost: 2, role: "Fixing" },
  "sol ring": { cost: 1, role: "Acceleration" },
  "swords to plowshares": { cost: 1, role: "Interaction" },
};

function createDeckCard(card: DeckEntry, index: number): DeckCard {
  const known = knownMtgCards[card.name.toLocaleLowerCase()];
  return {
    ...card,
    id: `${card.board}-${card.name}-${index}-${Date.now()}`,
    cost: known?.cost ?? null,
    role: known?.role ?? "Imported",
  };
}

function validSavedDeck(value: unknown): value is DeckCard[] {
  return (
    Array.isArray(value) &&
    value.every(
      (card) =>
        card &&
        typeof card.id === "string" &&
        typeof card.name === "string" &&
        typeof card.quantity === "number" &&
        (card.board === "mainboard" || card.board === "sideboard"),
    )
  );
}

export function DeckBuilder({ game = "TCG" }: { game?: string }) {
  const storageKey = `tcgrec:deck:${game.toLocaleLowerCase()}`;
  const [deck, setDeck] = useState<DeckCard[]>([]);
  const [deckName, setDeckName] = useState(`Untitled ${game} deck`);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [functionalStorage, setFunctionalStorage] = useState(true);
  const [name, setName] = useState("");
  const [cost, setCost] = useState(2);
  const [role, setRole] = useState("Threat");

  const totalCards = useMemo(
    () => deck.reduce((total, card) => total + card.quantity, 0),
    [deck],
  );
  const sideboardCards = useMemo(
    () =>
      deck
        .filter((card) => card.board === "sideboard")
        .reduce((total, card) => total + card.quantity, 0),
    [deck],
  );
  const average = useMemo(() => {
    const knownCards = deck.filter((card) => card.cost !== null);
    const knownQuantity = knownCards.reduce(
      (total, card) => total + card.quantity,
      0,
    );
    if (!knownQuantity) return "—";
    const totalCost = knownCards.reduce(
      (total, card) => total + (card.cost ?? 0) * card.quantity,
      0,
    );
    return (totalCost / knownQuantity).toFixed(1);
  }, [deck]);

  useEffect(() => {
    try {
      const preferences = readPrivacyPreferences();
      setFunctionalStorage(preferences.functional);
      if (!preferences.functional) {
        clearDeckStorage();
        return;
      }

      const saved = window.localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved) as {
          deck?: unknown;
          deckName?: unknown;
        };
        if (validSavedDeck(parsed.deck)) setDeck(parsed.deck);
        if (typeof parsed.deckName === "string") setDeckName(parsed.deckName);
      }
    } catch {
      // A malformed local draft should not block the builder.
    } finally {
      setHydrated(true);
    }
  }, [storageKey]);

  useEffect(() => {
    function handlePrivacyChange(event: Event) {
      const preferences = (event as CustomEvent<PrivacyPreferences>).detail;
      const functional =
        preferences?.functional ?? readPrivacyPreferences().functional;
      setFunctionalStorage(functional);
      if (!functional) clearDeckStorage();
    }

    window.addEventListener(PRIVACY_EVENT, handlePrivacyChange);
    return () => window.removeEventListener(PRIVACY_EVENT, handlePrivacyChange);
  }, []);

  useEffect(() => {
    if (!hydrated || !functionalStorage) return;
    window.localStorage.setItem(storageKey, JSON.stringify({ deck, deckName }));
  }, [deck, deckName, functionalStorage, hydrated, storageKey]);

  function importDeck(parsedImport: ParsedDeckList) {
    setError("");
    if (!parsedImport.cards.length) {
      setError("Add a supported deck list before importing.");
      return;
    }

    setDeck(parsedImport.cards.map(createDeckCard));
    if (parsedImport.deckName) setDeckName(parsedImport.deckName);
    setStatus(
      `Imported ${parsedImport.totalCards} cards from ${parsedImport.formatLabel}.`,
    );
  }

  function addCard(event: FormEvent) {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return;

    setDeck((current) => [
      ...current,
      {
        id: `manual-${Date.now()}`,
        name: trimmedName,
        quantity: 1,
        board: "mainboard",
        raw: trimmedName,
        cost,
        role,
      },
    ]);
    setName("");
    setStatus(`${trimmedName} was added to ${deckName}.`);
  }

  function clearDeck() {
    setDeck([]);
    setStatus("Deck cleared. Paste a list or add a card to start again.");
  }

  return (
    <div className="deck-builder">
      <section
        className="info-card import-card"
        aria-labelledby="import-heading"
      >
        <div className="import-card__heading">
          <div>
            <p className="eyebrow">{game} deck import</p>
            <h2 id="import-heading">Add a deck</h2>
          </div>
          <FileUp aria-hidden="true" />
        </div>
        <p className="import-intro">
          Paste a list or load an export. TCGRec understands plain card names,
          Arena, MTGO, XMage, Forge, and CubeCobra CSV lists.
        </p>

        <label className="builder-label">
          Deck name
          <input
            className="field"
            value={deckName}
            onChange={(event) => setDeckName(event.target.value)}
          />
        </label>
        <CardListInput
          label="Deck list"
          actionLabel={(parsed) =>
            parsed.totalCards
              ? `Import ${parsed.totalCards} cards`
              : "Import deck"
          }
          onSubmit={importDeck}
          onFileName={(name) => setDeckName(name || deckName)}
          fileInputLabel="Load deck list from file"
          placeholder="4 Lightning Bolt\n1 Sol Ring (CMM) 396\n\nSideboard\n2 Pyroblast"
        />
        {error && (
          <p className="builder-message builder-message--error">{error}</p>
        )}
        {status && (
          <p className="builder-message" role="status">
            {status}
          </p>
        )}

        <details className="single-card">
          <summary>Add one card manually</summary>
          <form onSubmit={addCard}>
            <label className="builder-label">
              Card or slot name
              <input
                className="field"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Efficient removal"
              />
            </label>
            <div className="single-card__row">
              <label className="builder-label">
                Cost
                <input
                  className="field"
                  type="number"
                  min="0"
                  max="15"
                  value={cost}
                  onChange={(event) => setCost(Number(event.target.value))}
                />
              </label>
              <label className="builder-label">
                Role
                <select
                  className="field"
                  value={role}
                  onChange={(event) => setRole(event.target.value)}
                >
                  <option>Threat</option>
                  <option>Setup</option>
                  <option>Interaction</option>
                  <option>Engine</option>
                  <option>Finisher</option>
                  <option>Utility</option>
                </select>
              </label>
            </div>
            <button className="button" type="submit">
              <Plus size={17} /> Add card
            </button>
          </form>
        </details>
      </section>

      <section className="builder-workspace" aria-labelledby="deck-heading">
        <div className="deck-heading">
          <div>
            <p className="eyebrow">Working deck</p>
            <h2 id="deck-heading">{deckName || `Untitled ${game} deck`}</h2>
          </div>
          {deck.length > 0 && (
            <button className="text-button" type="button" onClick={clearDeck}>
              Clear deck
            </button>
          )}
        </div>
        <div className="builder-stats">
          <div>
            <strong>{totalCards}</strong>
            <span>Total cards</span>
          </div>
          <div>
            <strong>{deck.length}</strong>
            <span>Unique entries</span>
          </div>
          <div>
            <strong>{average}</strong>
            <span>Known avg. cost</span>
          </div>
          <div>
            <strong>{sideboardCards}</strong>
            <span>Sideboard</span>
          </div>
        </div>
        <div className="deck-list">
          {deck.map((card) => (
            <article key={card.id} className="deck-row">
              <span className="quantity-badge">{card.quantity}×</span>
              <div>
                <strong>{card.name}</strong>
                <small>
                  {card.board === "sideboard" ? "Sideboard" : card.role}
                  {card.cost === null
                    ? " · Cost not cataloged"
                    : ` · Cost ${card.cost}`}
                </small>
              </div>
              <button
                type="button"
                onClick={() =>
                  setDeck((current) =>
                    current.filter((item) => item.id !== card.id),
                  )
                }
                aria-label={`Remove ${card.name}`}
              >
                <Trash2 />
              </button>
            </article>
          ))}
          {deck.length === 0 && (
            <div className="empty-state">
              <FileUp aria-hidden="true" />
              <strong>No deck loaded yet</strong>
              <span>
                Paste a list or choose a deck file to populate this workspace.
              </span>
            </div>
          )}
        </div>
      </section>

      <style jsx>{`
        .deck-builder {
          display: grid;
          grid-template-columns: minmax(330px, 0.9fr) minmax(0, 1.35fr);
          gap: 28px;
          align-items: start;
        }
        .import-card {
          position: sticky;
          top: 88px;
        }
        .import-card__heading,
        .deck-heading {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 20px;
        }
        .import-card__heading h2,
        .deck-heading h2 {
          margin: 2px 0 0;
        }
        .import-card__heading > svg {
          width: 30px;
          height: 30px;
          color: #087967;
        }
        .import-intro {
          margin: 8px 0 20px !important;
        }
        .builder-label {
          display: grid;
          gap: 7px;
          margin-top: 15px;
          font-size: 0.82rem;
          font-weight: 750;
        }
        .import-textarea {
          min-height: 220px;
          resize: vertical;
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 0.82rem;
          line-height: 1.5;
        }
        .format-note {
          display: flex;
          align-items: flex-start;
          gap: 9px;
          margin-top: 12px;
          padding: 11px 12px;
          color: #27524a;
          background: #e8faf5;
          border-radius: 9px;
          font-size: 0.78rem;
          line-height: 1.45;
        }
        .format-note svg {
          width: 16px;
          flex: none;
          margin-top: 1px;
          color: #087967;
        }
        .import-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          margin-top: 16px;
        }
        .import-actions .button {
          flex: 1;
          margin: 0;
          white-space: nowrap;
        }
        .button--outline {
          color: #0a7867;
          background: white;
          border: 1px solid #91aaa5;
        }
        .button:disabled {
          cursor: not-allowed;
          opacity: 0.48;
        }
        .visually-hidden-file {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip: rect(0 0 0 0);
          white-space: nowrap;
        }
        .import-warning {
          margin-top: 12px !important;
          color: #8a5c17 !important;
          font-size: 0.78rem;
        }
        .builder-message {
          margin-top: 12px !important;
          padding: 11px 12px;
          color: #27524a !important;
          background: #e8faf5;
          border-radius: 9px;
          font-size: 0.8rem;
        }
        .builder-message--error {
          color: #8b2e2e !important;
          background: #fff0ed;
        }
        .single-card {
          margin-top: 20px;
          padding-top: 16px;
          border-top: 1px solid #dfe4e3;
        }
        .single-card summary {
          cursor: pointer;
          color: #087967;
          font-size: 0.84rem;
          font-weight: 800;
        }
        .single-card__row {
          display: grid;
          grid-template-columns: 90px 1fr;
          gap: 10px;
        }
        .single-card .button {
          width: 100%;
          margin-top: 15px;
        }
        .deck-heading {
          align-items: center;
          margin-bottom: 16px;
        }
        .deck-heading .eyebrow {
          margin-bottom: 3px;
        }
        .text-button {
          padding: 0;
          color: #087967;
          background: transparent;
          border: 0;
          cursor: pointer;
          font-weight: 800;
        }
        .builder-stats {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 10px;
          margin-bottom: 16px;
        }
        .builder-stats div {
          padding: 18px 10px;
          text-align: center;
          background: #07151b;
          color: white;
          border-radius: 12px;
        }
        .builder-stats strong,
        .builder-stats span {
          display: block;
        }
        .builder-stats strong {
          font-size: 1.65rem;
          color: #75e5cb;
        }
        .builder-stats span {
          margin-top: 3px;
          font-size: 0.65rem;
          color: #aab7ba;
          text-transform: uppercase;
          letter-spacing: 0.04em;
        }
        .deck-list {
          display: grid;
          gap: 9px;
        }
        .deck-row {
          display: grid;
          grid-template-columns: 46px 1fr 36px;
          align-items: center;
          gap: 12px;
          padding: 12px;
          background: white;
          border: 1px solid #dfe4e3;
          border-radius: 10px;
        }
        .quantity-badge {
          width: 42px;
          min-height: 36px;
          display: grid;
          place-items: center;
          padding: 4px;
          color: #083d35;
          background: #d6faf1;
          border-radius: 999px;
          font-weight: 900;
        }
        .deck-row small {
          display: block;
          color: #657078;
          margin-top: 3px;
        }
        .deck-row button {
          border: 0;
          background: transparent;
          color: #78858b;
          cursor: pointer;
        }
        .deck-row svg {
          width: 18px;
        }
        .empty-state {
          min-height: 300px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 8px;
        }
        .empty-state svg {
          width: 34px;
          height: 34px;
          color: #0a8e79;
        }
        .empty-state strong {
          color: #24383f;
        }
        .empty-state span {
          max-width: 320px;
          font-size: 0.86rem;
        }
        @media (max-width: 900px) {
          .deck-builder {
            grid-template-columns: 1fr;
          }
          .import-card {
            position: static;
          }
          .builder-stats {
            grid-template-columns: repeat(2, 1fr);
          }
        }
        @media (max-width: 480px) {
          .import-actions {
            display: grid;
          }
          .single-card__row {
            grid-template-columns: 1fr;
          }
          .builder-stats {
            gap: 8px;
          }
          .builder-stats div {
            padding: 15px 6px;
          }
          .deck-row {
            grid-template-columns: 42px 1fr 32px;
          }
        }
      `}</style>
    </div>
  );
}
