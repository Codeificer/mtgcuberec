"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Minus, Plus, ShoppingCart, Trash } from "lucide-react";
import { GearArt } from "@/components/gear-art";
import type { CartView } from "@/lib/medusa-store";
import { checkoutPath, gearPath, gearProductPath } from "@/lib/game-routes";
import { CART_CHANGED_EVENT, MAX_LINE_QUANTITY, formatMoney } from "@/lib/storefront.mjs";
import type { Game } from "@/lib/site-data";

export function CartPanel({ cart, game }: { cart: CartView | null; game?: Game }) {
  const router = useRouter();
  const [busyLine, setBusyLine] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function mutate(lineId: string, method: "PATCH" | "DELETE", quantity?: number) {
    setBusyLine(lineId);
    setError(null);
    try {
      const response = await fetch(`/api/cart/items/${lineId}`, {
        method,
        headers: { "content-type": "application/json" },
        body: method === "PATCH" ? JSON.stringify({ quantity }) : undefined,
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "We couldn't update your cart.");
      } else {
        window.dispatchEvent(new Event(CART_CHANGED_EVENT));
        router.refresh();
      }
    } catch {
      setError("We couldn't reach the shop. Please try again.");
    } finally {
      setBusyLine(null);
    }
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="empty-state gear-empty">
        <ShoppingCart aria-hidden="true" />
        <h2>Your cart is empty</h2>
        <p>Add sleeves, deck boxes, or a playmat to get started.</p>
        <Link className="button button--small" href={gearPath(game)}>
          Browse gear
        </Link>
      </div>
    );
  }

  return (
    <div className="cart-layout">
      <ul className="cart-lines" aria-label="Cart items">
        {cart.items.map((line) => (
          <li className="cart-line" key={line.id}>
            <Link
              className="cart-line__art"
              href={line.productHandle ? gearProductPath(line.productHandle, game) : gearPath(game)}
              aria-hidden="true"
              tabIndex={-1}
            >
              <GearArt category={line.categoryHandle} />
            </Link>
            <div className="cart-line__main">
              <h3>
                {line.productHandle ? (
                  <Link href={gearProductPath(line.productHandle, game)}>{line.title}</Link>
                ) : (
                  line.title
                )}
              </h3>
              {line.variantTitle && line.variantTitle !== "Default" && (
                <p className="cart-line__variant">{line.variantTitle}</p>
              )}
              <p className="cart-line__unit">{formatMoney(line.unitPrice, cart.currency)} each</p>
              <div className="cart-line__controls">
                <div className="qty-stepper" role="group" aria-label={`Quantity for ${line.title}`}>
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    disabled={busyLine === line.id || line.quantity <= 1}
                    onClick={() => mutate(line.id, "PATCH", line.quantity - 1)}
                  >
                    <Minus size={14} aria-hidden="true" />
                  </button>
                  <output aria-live="polite">{line.quantity}</output>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    disabled={busyLine === line.id || line.quantity >= MAX_LINE_QUANTITY}
                    onClick={() => mutate(line.id, "PATCH", line.quantity + 1)}
                  >
                    <Plus size={14} aria-hidden="true" />
                  </button>
                </div>
                <button
                  type="button"
                  className="text-button"
                  disabled={busyLine === line.id}
                  onClick={() => mutate(line.id, "DELETE")}
                >
                  <Trash size={14} aria-hidden="true" /> Remove
                </button>
              </div>
            </div>
            <strong className="cart-line__total">{formatMoney(line.total, cart.currency)}</strong>
          </li>
        ))}
      </ul>

      <aside className="cart-summary" aria-label="Order summary">
        <h2>Order summary</h2>
        <dl>
          <div>
            <dt>Subtotal ({cart.itemCount} {cart.itemCount === 1 ? "item" : "items"})</dt>
            <dd>{formatMoney(cart.subtotal, cart.currency)}</dd>
          </div>
          <div>
            <dt>Shipping</dt>
            <dd>Calculated at checkout</dd>
          </div>
        </dl>
        <div className="cart-summary__total">
          <span>Estimated total</span>
          <strong>{formatMoney(cart.subtotal, cart.currency)}</strong>
        </div>
        <div role="alert" className="gear-buy__error">
          {error}
        </div>
        <Link className="button" href={checkoutPath(game)}>
          Checkout
        </Link>
        <Link className="cart-summary__continue" href={gearPath(game)}>
          Continue shopping
        </Link>
      </aside>
    </div>
  );
}
