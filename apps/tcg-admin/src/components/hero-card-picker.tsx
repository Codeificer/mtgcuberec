"use client";

import { useState } from "react";
import {
  TCG_HOMEPAGE_HERO_CARD_SLOTS,
  type TcgHeroCard,
} from "@repo/tcg-config";

type SearchCard = TcgHeroCard & { detail: string };

const slotLabels = ["Right tilted card", "Center card", "Lower accent card"];

export function HeroCardPicker({
  initialCards,
}: {
  initialCards: TcgHeroCard[];
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchCard[]>([]);
  const [cards, setCards] = useState<TcgHeroCard[]>(initialCards);
  const [message, setMessage] = useState(
    "Search for exact card printings to place over the existing vector cards.",
  );
  const [searching, setSearching] = useState(false);

  async function searchCards() {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setMessage("Enter at least two characters.");
      return;
    }
    setSearching(true);
    setMessage("Searching the card catalog…");
    try {
      const response = await fetch(
        `/api/advertising/cards?q=${encodeURIComponent(trimmed)}`,
      );
      const body = (await response.json()) as {
        items?: SearchCard[];
        error?: string;
      };
      if (!response.ok) throw new Error(body.error || "Card search failed.");
      const nextResults = body.items ?? [];
      setResults(nextResults);
      setMessage(
        nextResults.length
          ? `${nextResults.length} printings found. Choose one for the next open slot.`
          : "No image-ready printings found. Try another card name.",
      );
    } catch (error) {
      setResults([]);
      setMessage(
        error instanceof Error ? error.message : "Card search is unavailable.",
      );
    } finally {
      setSearching(false);
    }
  }

  function addCard(card: SearchCard) {
    setCards((current) => {
      if (current.some((candidate) => candidate.id === card.id)) return current;
      if (current.length >= TCG_HOMEPAGE_HERO_CARD_SLOTS) return current;
      return [
        ...current,
        { id: card.id, name: card.name, imageUrl: card.imageUrl },
      ];
    });
  }

  return (
    <fieldset className="settings-fieldset hero-card-picker">
      <legend>Homepage hero cards</legend>
      <p className="panel__description">
        Select up to three exact Magic printings. Their images overlay the
        existing SVG card faces without changing the artwork&apos;s positions or
        responsive layout. Unfilled slots keep the original vector card.
      </p>
      <div className="shop-ad-card-picker__search">
        <label>
          <span>Card name</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                void searchCards();
              }
            }}
            minLength={2}
            maxLength={100}
            placeholder="Search Black Lotus, Sol Ring…"
          />
        </label>
        <button
          className="button button--secondary"
          type="button"
          onClick={() => void searchCards()}
          disabled={searching}
        >
          {searching ? "Searching…" : "Search cards"}
        </button>
      </div>
      <p className="shop-ad-card-picker__message" aria-live="polite">
        {message}
      </p>
      {results.length ? (
        <div className="shop-ad-card-results">
          {results.map((card) => {
            const selected = cards.some(
              (candidate) => candidate.id === card.id,
            );
            return (
              <button
                type="button"
                onClick={() => addCard(card)}
                disabled={
                  selected || cards.length >= TCG_HOMEPAGE_HERO_CARD_SLOTS
                }
                key={card.id}
              >
                <img src={card.imageUrl} alt="" />
                <span>
                  <strong>{card.name}</strong>
                  <small>{card.detail || "Exact printing"}</small>
                </span>
                <em>{selected ? "Added" : "Add"}</em>
              </button>
            );
          })}
        </div>
      ) : null}
      <div className="shop-ad-selected-cards">
        {Array.from({ length: TCG_HOMEPAGE_HERO_CARD_SLOTS }, (_, index) => {
          const card = cards[index];
          return card ? (
            <div key={card.id}>
              <img src={card.imageUrl} alt="" />
              <span>
                <small>
                  Slot {index + 1} · {slotLabels[index]}
                </small>
                <strong>{card.name}</strong>
              </span>
              <button
                type="button"
                onClick={() =>
                  setCards((current) =>
                    current.filter((candidate) => candidate.id !== card.id),
                  )
                }
              >
                Remove
              </button>
            </div>
          ) : (
            <div className="hero-card-picker__empty" key={slotLabels[index]}>
              <span>
                <small>
                  Slot {index + 1} · {slotLabels[index]}
                </small>
                <strong>Original vector card</strong>
              </span>
            </div>
          );
        })}
      </div>
      <input
        type="hidden"
        name="homepageHeroCards"
        value={JSON.stringify(cards)}
      />
    </fieldset>
  );
}
