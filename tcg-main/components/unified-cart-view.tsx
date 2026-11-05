"use client";

import { useState } from "react";
import Link from "next/link";
import { Minus, Plus, ShoppingCart, Store, Trash } from "lucide-react";
import { CartPanel } from "@/components/cart-view";
import type { CartView } from "@/lib/medusa-store";
import type { MarketplaceCartGroup } from "@/lib/marketplace-cart";
import { CART_CHANGED_EVENT } from "@/lib/storefront.mjs";
import type { Game } from "@/lib/site-data";

function money(minor: number, currency: string) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
  }).format(minor / 100);
}

export function UnifiedCartPanel({
  cart,
  marketplaceGroups,
  game,
}: {
  cart: CartView | null;
  marketplaceGroups: MarketplaceCartGroup[];
  game?: Game;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  async function update(
    lineId: string,
    method: "PATCH" | "DELETE",
    quantity?: number,
  ) {
    setBusy(lineId);
    setError("");
    try {
      const response = await fetch(`/api/cart/marketplace-items/${lineId}`, {
        method,
        headers: {
          "content-type": "application/json",
          "x-idempotency-key": crypto.randomUUID(),
        },
        body: method === "PATCH" ? JSON.stringify({ quantity }) : undefined,
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok)
        setError(data.error ?? "Could not update the marketplace cart.");
      else {
        window.dispatchEvent(new Event(CART_CHANGED_EVENT));
        window.location.reload();
      }
    } catch {
      setError("Could not reach the marketplace.");
    } finally {
      setBusy(null);
    }
  }
  const hasPlatform = Boolean(cart?.items.length);
  if (!hasPlatform && !marketplaceGroups.length)
    return (
      <div className="empty-state gear-empty">
        <ShoppingCart />
        <h2>Your cart is empty</h2>
        <p>
          Add an exact seller offer or a TCGRec-owned product to get started.
        </p>
        <Link
          className="button button--small"
          href={game ? `/${game.slug}/shop` : "/shop"}
        >
          Browse Shop
        </Link>
      </div>
    );
  return (
    <div className="unified-cart">
      {hasPlatform && (
        <section className="fulfillment-group">
          <header>
            <div>
              <p className="eyebrow">Fulfillment group</p>
              <h2>Sold by TCGRec</h2>
            </div>
            <span>Platform stock</span>
          </header>
          <CartPanel cart={cart} game={game} />
        </section>
      )}
      {marketplaceGroups.map((group) => (
        <section className="fulfillment-group" key={group.id}>
          <header>
            <div>
              <p className="eyebrow">Seller shipment</p>
              <h2>Sold by {group.sellerName}</h2>
            </div>
            <span>{group.handlingDays ?? "—"} day handling</span>
          </header>
          <ul className="cart-lines">
            {group.items.map((line) => (
              <li className="cart-line" key={line.id}>
                <div className="cart-line__art">
                  {line.imageUrl ? (
                    <img src={line.imageUrl} alt="" />
                  ) : (
                    <Store />
                  )}
                </div>
                <div className="cart-line__main">
                  <h3>{line.title}</h3>
                  <p className="cart-line__variant">
                    {line.printing}
                    {line.finish
                      ? ` · ${line.finish.toLowerCase()}`
                      : ""} ·{" "}
                    {line.condition.replaceAll("_", " ").toLowerCase()}
                  </p>
                  <p className="cart-line__unit">
                    {money(line.unitPriceMinor, line.currency)} each
                  </p>
                  <div className="cart-line__controls">
                    <div className="qty-stepper">
                      <button
                        aria-label={`Decrease ${line.title} quantity`}
                        disabled={busy === line.id || line.quantity <= 1}
                        onClick={() =>
                          update(line.id, "PATCH", line.quantity - 1)
                        }
                      >
                        <Minus />
                      </button>
                      <output>{line.quantity}</output>
                      <button
                        aria-label={`Increase ${line.title} quantity`}
                        disabled={
                          busy === line.id ||
                          line.quantity >= line.availableQuantity
                        }
                        onClick={() =>
                          update(line.id, "PATCH", line.quantity + 1)
                        }
                      >
                        <Plus />
                      </button>
                    </div>
                    <button
                      className="text-button"
                      disabled={busy === line.id}
                      onClick={() => update(line.id, "DELETE")}
                    >
                      <Trash /> Remove
                    </button>
                  </div>
                </div>
                <strong>{money(line.totalMinor, line.currency)}</strong>
              </li>
            ))}
          </ul>
          <aside className="cart-summary">
            <dl>
              <div>
                <dt>Seller subtotal</dt>
                <dd>{money(group.subtotalMinor, group.currency)}</dd>
              </div>
              <div>
                <dt>Shipping</dt>
                <dd>Choose at checkout</dd>
              </div>
            </dl>
            <Link
              className="button"
              aria-disabled={!group.checkoutEligible}
              href={
                group.checkoutEligible
                  ? `/checkout?group=${encodeURIComponent(group.id)}`
                  : "/cart"
              }
            >
              Checkout this seller group
            </Link>
            <p className="form-note">
              This checkout includes only {group.sellerName}. Other cart groups
              remain in your cart.
            </p>
          </aside>
        </section>
      ))}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
