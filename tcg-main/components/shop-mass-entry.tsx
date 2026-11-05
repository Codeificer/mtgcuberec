"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ListPlus,
  ShoppingCart,
} from "lucide-react";
import type { ParsedDeckList } from "@repo/mtg-deck-import";
import { CardListInput } from "@/components/card-list-input";
import { useShoppingList } from "@/components/shopping-list-provider";
import { CART_CHANGED_EVENT } from "@/lib/storefront.mjs";
import {
  conditionPreferenceLabel,
  massEntryTotals,
  mergeMassEntryCards,
  type MassEntryResolvedRow,
  type MassEntryOptimization,
} from "@/lib/shop-mass-entry";

const FINISHES = [
  ["NONFOIL", "Regular"],
  ["FOIL", "Foil"],
] as const;
const CONDITIONS = [
  "NEAR_MINT",
  "LIGHTLY_PLAYED",
  "MODERATELY_PLAYED",
  "HEAVILY_PLAYED",
  "DAMAGED",
] as const;

function money(minor: number, currency = "USD") {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
  }).format(minor / 100);
}

export function ShopMassEntry() {
  const pathname = usePathname();
  const shoppingList = useShoppingList();
  const [finishes, setFinishes] = useState<string[]>(["NONFOIL", "FOIL"]);
  const [conditions, setConditions] = useState<string[]>([
    "NEAR_MINT",
    "LIGHTLY_PLAYED",
    "MODERATELY_PLAYED",
  ]);
  const [rows, setRows] = useState<MassEntryResolvedRow[]>([]);
  const [optimization, setOptimization] =
    useState<MassEntryOptimization | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const totals = useMemo(() => massEntryTotals(rows), [rows]);
  const selectedTotals = useMemo(
    () => massEntryTotals(rows.filter((row) => selected.has(row.key))),
    [rows, selected],
  );

  function togglePreference(
    current: string[],
    value: string,
    update: (next: string[]) => void,
  ) {
    if (current.includes(value)) {
      if (current.length > 1) update(current.filter((item) => item !== value));
    } else update([...current, value]);
  }

  async function resolve(parsed: ParsedDeckList) {
    setMessage("Checking TCGRec sellers for the best available copies…");
    setRows([]);
    setOptimization(null);
    setSelected(new Set());
    try {
      const response = await fetch("/api/marketplace/mass-entry", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          entries: mergeMassEntryCards(parsed.cards),
          finishes,
          conditions,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        rows?: MassEntryResolvedRow[];
        optimization?: MassEntryOptimization;
        error?: string;
      };
      if (!response.ok || !data.rows) {
        setMessage(data.error ?? "The card list could not be checked.");
        return;
      }
      setRows(data.rows);
      setOptimization(data.optimization ?? null);
      setSelected(
        new Set(
          data.rows
            .filter((row) => row.offer && row.quantity > 0)
            .map((row) => row.key),
        ),
      );
      const available = data.rows.filter((row) => row.offer).length;
      setMessage(
        `Matched ${available} of ${data.rows.length} unique cards to live TCGRec offers.`,
      );
    } catch {
      setMessage("The card list could not be checked. Please try again.");
    }
  }

  function setQuantity(key: string, quantity: number) {
    setRows((current) =>
      current.map((row) =>
        row.key === key && row.offer
          ? {
              ...row,
              quantity: Math.min(
                Math.max(1, quantity || 1),
                row.offer.maximumQuantity,
                row.offer.availableQuantity,
              ),
            }
          : row,
      ),
    );
  }

  async function addToCart() {
    const chosen = rows.filter(
      (row) => selected.has(row.key) && row.offer && row.quantity > 0,
    );
    if (!chosen.length)
      return setMessage("Select at least one available offer.");
    setBusy(true);
    let added = 0;
    try {
      for (const row of chosen) {
        const response = await fetch("/api/cart/marketplace-items", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-idempotency-key": crypto.randomUUID(),
          },
          body: JSON.stringify({
            offerId: row.offer!.id,
            quantity: row.quantity,
            expectedVersion: row.offer!.version,
          }),
        });
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        if (!response.ok)
          throw new Error(data.error ?? `Could not add ${row.name}.`);
        added += row.quantity;
      }
      window.dispatchEvent(new Event(CART_CHANGED_EVENT));
      setMessage(
        `Added ${added} card${added === 1 ? "" : "s"} from ${chosen.length} seller offer${chosen.length === 1 ? "" : "s"} to your cart.`,
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? `${error.message} ${added ? `${added} cards were added before the error.` : ""}`
          : "The offers could not be added.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function addOptimizedCart() {
    if (!optimization?.offers.length)
      return setMessage("No complete optimized cart is available.");
    setBusy(true);
    let added = 0;
    try {
      for (const selection of optimization.offers) {
        const response = await fetch("/api/cart/marketplace-items", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-idempotency-key": crypto.randomUUID(),
          },
          body: JSON.stringify({
            offerId: selection.offer.id,
            quantity: selection.quantity,
            expectedVersion: selection.offer.version,
          }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok)
          throw new Error(
            data.error ?? `Could not add ${selection.offer.catalog.cardName}.`,
          );
        added += selection.quantity;
      }
      window.dispatchEvent(new Event(CART_CHANGED_EVENT));
      setMessage(
        `Added the optimized ${optimization.sellerCount}-seller plan with ${added} cards to your cart.`,
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "The optimized cart could not be added.",
      );
    } finally {
      setBusy(false);
    }
  }

  function saveToShoppingList() {
    let saved = 0;
    for (const row of rows) {
      if (!row.shoppingItem) continue;
      shoppingList.addItem({
        ...row.shoppingItem,
        quantity: row.requestedQuantity,
      });
      saved += row.requestedQuantity;
    }
    setMessage(
      saved
        ? `Saved ${saved} card${saved === 1 ? "" : "s"} to your shopping list.`
        : "No catalog cards were available to save.",
    );
  }

  return (
    <div className="mass-entry-layout">
      <section
        className="info-card mass-entry-input"
        aria-labelledby="mass-entry-heading"
      >
        <p className="eyebrow">Fast list entry</p>
        <h2 id="mass-entry-heading">Paste names and quantities</h2>
        <p>
          Use the same list formats as the deck builder. TCGRec combines
          mainboard and sideboard quantities, then finds the lowest landed
          internal offer that fits your preferences.
        </p>

        <fieldset className="mass-entry-preferences">
          <legend>Item options</legend>
          <div>
            <strong>Printing</strong>
            {FINISHES.map(([value, label]) => (
              <label key={value}>
                <input
                  type="checkbox"
                  checked={finishes.includes(value)}
                  onChange={() =>
                    togglePreference(finishes, value, setFinishes)
                  }
                />{" "}
                {label}
              </label>
            ))}
          </div>
          <div>
            <strong>Condition</strong>
            {CONDITIONS.map((value) => (
              <label key={value}>
                <input
                  type="checkbox"
                  checked={conditions.includes(value)}
                  onChange={() =>
                    togglePreference(conditions, value, setConditions)
                  }
                />{" "}
                {conditionPreferenceLabel(value)}
              </label>
            ))}
          </div>
        </fieldset>

        <CardListInput
          actionLabel={(parsed) =>
            parsed.totalCards
              ? `Find offers for ${parsed.totalCards} cards`
              : "Find seller offers"
          }
          onSubmit={resolve}
          placeholder="2 Lightning Bolt\n1 Sol Ring\n1 Llanowar Elves (M10) 189"
        />
        <p className="mass-entry-help">
          Supported: plain names, Arena, MTGO, XMage, Forge, and CubeCobra CSV.
          Up to 50 unique card names per search.
        </p>
      </section>

      <section className="mass-entry-results" aria-live="polite">
        <header>
          <div>
            <p className="eyebrow">TCGRec availability</p>
            <h2>
              {rows.length
                ? `${rows.length} resolved card${rows.length === 1 ? "" : "s"}`
                : "Your matches will appear here"}
            </h2>
          </div>
          {rows.length > 0 && (
            <div className="mass-entry-result-actions">
              <button
                className="button button--outline button--small"
                type="button"
                onClick={saveToShoppingList}
              >
                <ListPlus size={16} /> Save all to shopping list
              </button>
              <button
                className="button button--small"
                type="button"
                disabled={busy || selectedTotals.available < 1}
                onClick={() => void addToCart()}
              >
                <ShoppingCart size={16} />{" "}
                {busy ? "Adding…" : `Add ${selectedTotals.available} to cart`}
              </button>
              {optimization &&
                optimization.fulfilled === optimization.requested && (
                  <button
                    className="button button--small"
                    type="button"
                    disabled={busy}
                    onClick={() => void addOptimizedCart()}
                  >
                    <ShoppingCart size={16} /> Add lowest combined total
                  </button>
                )}
            </div>
          )}
        </header>

        {rows.length > 0 ? (
          <div className="mass-entry-rows">
            {rows.map((row) => {
              const offer = row.offer;
              return (
                <article
                  className={`mass-entry-row mass-entry-row--${row.status}`}
                  key={row.key}
                >
                  <label className="mass-entry-select">
                    <input
                      type="checkbox"
                      checked={selected.has(row.key)}
                      disabled={!offer}
                      onChange={(event) => {
                        const next = new Set(selected);
                        event.target.checked
                          ? next.add(row.key)
                          : next.delete(row.key);
                        setSelected(next);
                      }}
                    />
                    <span className="sr-only">Select {row.name}</span>
                  </label>
                  <div className="mass-entry-card-image">
                    {row.shoppingItem?.imageUrl ? (
                      <img src={row.shoppingItem.imageUrl} alt="" />
                    ) : (
                      <span aria-hidden="true">✦</span>
                    )}
                  </div>
                  <div className="mass-entry-card-main">
                    <strong>{row.name}</strong>
                    {offer ? (
                      <>
                        <span>
                          {offer.catalog.setCode.toUpperCase()} #
                          {offer.catalog.collectorNumber} ·{" "}
                          {offer.finish.toLocaleLowerCase()}
                        </span>
                        <small>
                          {conditionPreferenceLabel(offer.condition)} ·{" "}
                          {offer.seller.displayName}
                        </small>
                      </>
                    ) : (
                      <>
                        <span>No matching live offer</span>
                        <small>
                          {row.shoppingItem
                            ? "Catalog card can still be saved to your shopping list."
                            : "Check the spelling or try a shorter card name."}
                        </small>
                      </>
                    )}
                  </div>
                  <div className="mass-entry-quantity">
                    <label>
                      Quantity
                      <input
                        type="number"
                        min="1"
                        max={
                          offer
                            ? Math.min(
                                offer.maximumQuantity,
                                offer.availableQuantity,
                              )
                            : row.requestedQuantity
                        }
                        value={offer ? row.quantity : row.requestedQuantity}
                        disabled={!offer}
                        onChange={(event) =>
                          setQuantity(row.key, Number(event.target.value))
                        }
                      />
                    </label>
                    {row.status === "partial" && (
                      <small>
                        Requested {row.requestedQuantity}; {row.quantity}{" "}
                        available.
                      </small>
                    )}
                  </div>
                  <div className="mass-entry-price">
                    {offer ? (
                      <>
                        <strong>
                          {money(
                            offer.unitPriceMinor * row.quantity,
                            offer.currency,
                          )}
                        </strong>
                        <span>
                          {money(offer.unitPriceMinor, offer.currency)} each
                        </span>
                      </>
                    ) : (
                      <AlertCircle aria-label="Unavailable" />
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="mass-entry-empty">
            <CheckCircle2 aria-hidden="true" />
            <p>
              Paste a list, choose acceptable printings and conditions, then
              find internal seller offers.
            </p>
          </div>
        )}

        {rows.length > 0 && (
          <aside className="mass-entry-summary">
            <div>
              <span>Requested</span>
              <strong>{totals.requested}</strong>
            </div>
            <div>
              <span>Available</span>
              <strong>{totals.available}</strong>
            </div>
            <div>
              <span>Unavailable</span>
              <strong>{totals.unavailable}</strong>
            </div>
            <div>
              <span>Card subtotal</span>
              <strong>{money(totals.subtotalMinor)}</strong>
            </div>
            <p>
              {optimization && optimization.fulfilled === optimization.requested
                ? `Optimizer: ${money(optimization.cardCostMinor)} cards + ${money(optimization.shippingCostMinor)} shipping + ${money(optimization.sellerGroupCostMinor)} seller-group cost = ${money(optimization.totalMinor)} across ${optimization.sellerCount} seller${optimization.sellerCount === 1 ? "" : "s"}.`
                : "No complete multi-seller plan covers every requested copy."}{" "}
              Offer prices and quantities are revalidated when added.
            </p>
          </aside>
        )}
        <p className="builder-message" role="status">
          {message}
        </p>
        {message.toLocaleLowerCase().includes("sign in") && (
          <Link
            className="text-button"
            href={`/auth/signin?returnTo=${encodeURIComponent(pathname)}`}
          >
            Sign in and return to mass entry
          </Link>
        )}
      </section>
    </div>
  );
}
