"use client";

import Link from "next/link";
import {
  Check,
  Clipboard,
  Download,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import {
  shoppingItemKey,
  shoppingListCsv,
  shoppingListText,
  summarizeShoppingItems,
  type ShoppingListFinish,
  type ShoppingListCondition,
} from "@repo/commerce-links";
import { useMemo, useState } from "react";
import { useShoppingList } from "@/components/shopping-list-provider";
import { gameToolPath } from "@/lib/game-routes";
import type { Game } from "@/lib/site-data";
import { LiveBestOfferAction } from "@/components/marketplace-offers";

function formatMoney(value: number, currency: string) {
  return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(value / 100);
}

function downloadFile(filename: string, contents: string, type: string) {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function ShoppingListPage({ game }: { game?: Game }) {
  const {
    items,
    ready,
    savesToDevice,
    setQuantity,
    setFinish,
    setCondition,
    removeItem,
    clearItems,
  } = useShoppingList();
  const [status, setStatus] = useState("");
  const visibleItems = useMemo(
    () => game ? items.filter((item) => item.gameSlug === game.slug) : items,
    [game, items],
  );
  const summary = useMemo(() => summarizeShoppingItems(visibleItems), [visibleItems]);
  const shopHref = game ? gameToolPath(game, "shop") : "/shop";

  async function copyText() {
    try {
      await navigator.clipboard.writeText(shoppingListText(visibleItems));
      setStatus("Shopping list copied.");
    } catch {
      setStatus("Copy was blocked by your browser. Download the text list instead.");
    }
  }

  return (
    <>
      <section className="page-hero shopping-list-hero">
        <div className="shell shopping-list-hero__grid">
          <div>
            <p className="eyebrow eyebrow--mint">{game ? `${game.name} buying plan` : "Your buying plan"}</p>
            <h1>Shopping list</h1>
            <p>Keep exact printings and quantities together, then buy available copies from TCGRec sellers.</p>
          </div>
          <div className="shopping-list-hero__stats" aria-label="Shopping list summary">
            <div><strong>{summary.uniqueItems}</strong><span>Printings</span></div>
            <div><strong>{summary.totalQuantity}</strong><span>Total cards</span></div>
          </div>
        </div>
      </section>

      <section className="content-section content-section--tint shopping-list-section">
        <div className="shell">
          {!ready ? (
            <div className="empty-state"><p>Loading your shopping list…</p></div>
          ) : visibleItems.length === 0 ? (
            <div className="empty-state shopping-list-empty">
              <ShoppingBag aria-hidden="true" />
              <h2>Your list is empty.</h2>
              <p>Add a printing from the shop or a Magic card detail page.</p>
              <Link className="button" href={shopHref}>Browse the shop</Link>
            </div>
          ) : (
            <div className="shopping-list-layout">
              <div>
                <div className="shopping-list-toolbar">
                  <div>
                    <p className="eyebrow">Saved printings</p>
                    <h2>{summary.totalQuantity} card{summary.totalQuantity === 1 ? "" : "s"} ready to compare</h2>
                  </div>
                  <button className="text-button" type="button" onClick={() => clearItems(game?.slug)}>
                    <Trash2 size={15} aria-hidden="true" /> Clear {game ? "this game" : "list"}
                  </button>
                </div>

                <div className="shopping-list-items">
                  {visibleItems.map((item) => {
                    const key = shoppingItemKey(item);
                    return (
                      <article className="shopping-list-item" key={key}>
                        <div className="shopping-list-item__image">
                          {item.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={item.imageUrl} alt={`${item.cardName} card`} />
                          ) : <span aria-hidden="true">✦</span>}
                        </div>
                        <div className="shopping-list-item__main">
                          <p className="shopping-list-item__set">{item.gameName} · {item.setCode} {item.collectorNumber && `#${item.collectorNumber}`}</p>
                          <h3>{item.cardName}</h3>
                          <p>{item.setName}</p>
                          <div className="shopping-list-item__controls">
                            <label>
                              Finish
                              <select
                                value={item.finish}
                                onChange={(event) => setFinish(key, event.target.value as ShoppingListFinish)}
                              >
                                <option value="any">Any</option>
                                <option value="regular">Regular</option>
                                <option value="foil">Foil</option>
                              </select>
                            </label>
                            <label>
                              Quantity
                              <input
                                type="number"
                                min="1"
                                max="99"
                                value={item.quantity}
                                onChange={(event) => setQuantity(key, Number(event.target.value))}
                              />
                            </label>
                            <label>
                              Condition
                              <select
                                value={item.condition}
                                onChange={(event) => setCondition(key, event.target.value as ShoppingListCondition)}
                              >
                                <option value="any">Any</option>
                                <option value="near-mint">Near mint</option>
                                <option value="lightly-played">Lightly played</option>
                                <option value="moderately-played">Moderately played</option>
                                <option value="heavily-played">Heavily played</option>
                                <option value="damaged">Damaged</option>
                              </select>
                            </label>
                          </div>
                        </div>
                        <div className="shopping-list-item__buying">
                          <span>Reference subtotal</span>
                          <strong>{item.unitPriceMinor === null ? "Price unavailable" : formatMoney(item.unitPriceMinor * item.quantity, item.currency)}</strong>
                          {item.gameSlug === "magic-the-gathering" && (
                            <LiveBestOfferAction printingId={item.printingId} gameSlug={item.gameSlug} />
                          )}
                          <button className="text-button" type="button" onClick={() => removeItem(key)}>
                            <Trash2 size={14} aria-hidden="true" /> Remove
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>

              <aside className="shopping-list-summary">
                <p className="eyebrow eyebrow--mint">Estimated total</p>
                {Object.entries(summary.subtotals).map(([currency, value]) => (
                  <strong key={currency}>{formatMoney(value, currency)}</strong>
                ))}
                {summary.missingPriceQuantity > 0 && (
                  <p>{summary.missingPriceQuantity} card{summary.missingPriceQuantity === 1 ? " has" : "s have"} no cached price and is not included.</p>
                )}
                <p className="shopping-list-summary__disclosure">Reference prices are not offers. TCGRec seller inventory, condition, taxes, fees, and shipping determine the final total.</p>
                <button className="button button--outline" type="button" onClick={copyText}>
                  <Clipboard size={16} aria-hidden="true" /> Copy text list
                </button>
                <button
                  className="button button--outline"
                  type="button"
                  onClick={() => downloadFile("tcgrec-shopping-list.csv", shoppingListCsv(visibleItems), "text/csv;charset=utf-8")}
                >
                  <Download size={16} aria-hidden="true" /> Download CSV
                </button>
                <button
                  className="button button--outline"
                  type="button"
                  onClick={() => downloadFile("tcgrec-shopping-list.txt", shoppingListText(visibleItems), "text/plain;charset=utf-8")}
                >
                  <Download size={16} aria-hidden="true" /> Download text
                </button>
                <Link className="shopping-list-summary__continue" href={shopHref}>Continue shopping</Link>
                <p className="shopping-list-summary__storage"><Check size={14} aria-hidden="true" /> {savesToDevice ? "Saved in this browser" : "Available for this session only"}</p>
                <p className="sr-only" role="status" aria-live="polite">{status}</p>
              </aside>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
