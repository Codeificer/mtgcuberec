"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ShoppingCart } from "lucide-react";
import type { GearVariant } from "@/lib/medusa-store";
import { cartPath } from "@/lib/game-routes";
import {
  CART_CHANGED_EVENT,
  MAX_LINE_QUANTITY,
  clampQuantity,
  formatMoney,
} from "@/lib/storefront.mjs";
import type { Game } from "@/lib/site-data";

type Status =
  | { kind: "idle" }
  | { kind: "busy" }
  | { kind: "added" }
  | { kind: "error"; message: string };

export function AddToCartForm({
  variants,
  optionLabel,
  game,
}: {
  variants: GearVariant[];
  optionLabel: string | null;
  game?: Game;
}) {
  const firstAvailable = variants.find((variant) => variant.inStock) ?? variants[0];
  const [variantId, setVariantId] = useState(firstAvailable?.id ?? "");
  const [quantity, setQuantity] = useState(1);
  const router = useRouter();
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const selected = variants.find((variant) => variant.id === variantId);
  const maxQuantity = Math.min(MAX_LINE_QUANTITY, selected?.available ?? MAX_LINE_QUANTITY);

  async function addToCart() {
    if (!selected?.inStock) return;
    setStatus({ kind: "busy" });
    try {
      const response = await fetch("/api/cart/items", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ variantId, quantity: clampQuantity(quantity, maxQuantity) }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setStatus({ kind: "error", message: data.error ?? "We couldn't add that to your cart." });
        return;
      }
      window.dispatchEvent(new Event(CART_CHANGED_EVENT));
      router.refresh();
      setStatus({ kind: "added" });
    } catch {
      setStatus({ kind: "error", message: "We couldn't reach the shop. Please try again." });
    }
  }

  return (
    <div className="gear-buy">
      {variants.length > 1 && (
        <label className="gear-buy__field">
          <span>{optionLabel ?? "Option"}</span>
          <select
            value={variantId}
            onChange={(event) => {
              setVariantId(event.target.value);
              setStatus({ kind: "idle" });
            }}
          >
            {variants.map((variant) => (
              <option key={variant.id} value={variant.id} disabled={!variant.inStock}>
                {variant.title}
                {variant.inStock ? "" : " — sold out"}
              </option>
            ))}
          </select>
        </label>
      )}

      <p className="gear-buy__price">
        {formatMoney(selected?.price, selected?.currency)}
        <span className={selected?.inStock ? "gear-stock gear-stock--in" : "gear-stock gear-stock--out"}>
          {selected?.inStock ? "In stock" : "Sold out"}
        </span>
      </p>

      <div className="gear-buy__row">
        <label className="gear-buy__field gear-buy__field--qty">
          <span>Quantity</span>
          <input
            type="number"
            min={1}
            max={maxQuantity}
            value={quantity}
            onChange={(event) => setQuantity(clampQuantity(event.target.value, maxQuantity))}
          />
        </label>
        <button
          type="button"
          className="button"
          onClick={addToCart}
          disabled={!selected?.inStock || status.kind === "busy"}
        >
          <ShoppingCart size={18} aria-hidden="true" />
          {status.kind === "busy" ? "Adding…" : "Add to cart"}
        </button>
      </div>

      <div className="gear-buy__status" role="status" aria-live="polite">
        {status.kind === "added" && (
          <span className="gear-buy__ok">
            <Check size={16} aria-hidden="true" /> Added to your cart.{" "}
            <Link href={cartPath(game)}>View cart</Link>
          </span>
        )}
        {status.kind === "error" && <span className="gear-buy__error">{status.message}</span>}
      </div>
    </div>
  );
}
