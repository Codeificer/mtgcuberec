"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Mail, Printer, ShoppingCart } from "lucide-react";
import type { GearVariant } from "@/lib/medusa-store";
import { CART_CHANGED_EVENT, formatMoney } from "@/lib/storefront.mjs";

export function GiftCardPurchaseForm({
  variants,
}: {
  variants: GearVariant[];
}) {
  const router = useRouter();
  const available = variants.filter(
    (variant) => variant.price !== null && variant.inStock,
  );
  const [variantId, setVariantId] = useState(available[0]?.id ?? "");
  const [deliveryMethod, setDeliveryMethod] = useState<"EMAIL" | "PRINT">(
    "EMAIL",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ error: string; field?: string } | null>(
    null,
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const form = new FormData(event.currentTarget);
    const body = {
      variantId,
      deliveryMethod,
      recipientName: String(form.get("recipientName") ?? ""),
      recipientEmail: String(form.get("recipientEmail") ?? ""),
      senderName: String(form.get("senderName") ?? ""),
      message: String(form.get("message") ?? ""),
    };
    try {
      const response = await fetch("/api/gift-cards/cart", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        field?: string;
      };
      if (!response.ok) {
        setError({
          error: data.error ?? "We couldn't add the gift card.",
          field: data.field,
        });
        return;
      }
      window.dispatchEvent(new Event(CART_CHANGED_EVENT));
      router.push("/cart");
      router.refresh();
    } catch {
      setError({ error: "We couldn't reach the shop. Please try again." });
    } finally {
      setBusy(false);
    }
  }

  const invalid = (field: string) => error?.field === field || undefined;

  return (
    <form className="gift-card-form" onSubmit={submit} noValidate>
      <fieldset>
        <legend>Choose an amount</legend>
        <div className="gift-card-amounts">
          {available.map((variant) => (
            <label key={variant.id}>
              <input
                type="radio"
                name="amount"
                value={variant.id}
                checked={variantId === variant.id}
                onChange={() => setVariantId(variant.id)}
              />
              <span>{formatMoney(variant.price, variant.currency)}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>Delivery</legend>
        <div className="gift-card-delivery">
          <label>
            <input
              type="radio"
              name="delivery"
              checked={deliveryMethod === "EMAIL"}
              onChange={() => setDeliveryMethod("EMAIL")}
            />
            <span>
              <Mail aria-hidden="true" /> <strong>Email it</strong>
              <small>Sent automatically after payment is captured.</small>
            </span>
          </label>
          <label>
            <input
              type="radio"
              name="delivery"
              checked={deliveryMethod === "PRINT"}
              onChange={() => setDeliveryMethod("PRINT")}
            />
            <span>
              <Printer aria-hidden="true" /> <strong>Print it yourself</strong>
              <small>
                A private print link is sent to your checkout email after
                payment is captured.
              </small>
            </span>
          </label>
        </div>
      </fieldset>

      <div className="checkout-row">
        <label className="checkout-field">
          <span>To</span>
          <input
            name="recipientName"
            required
            maxLength={80}
            aria-invalid={invalid("recipientName")}
          />
        </label>
        <label className="checkout-field">
          <span>From</span>
          <input
            name="senderName"
            required
            maxLength={80}
            aria-invalid={invalid("senderName")}
          />
        </label>
      </div>
      {deliveryMethod === "EMAIL" && (
        <label className="checkout-field">
          <span>Recipient email</span>
          <input
            name="recipientEmail"
            type="email"
            required
            autoComplete="email"
            aria-invalid={invalid("recipientEmail")}
          />
        </label>
      )}
      <label className="checkout-field">
        <span>Personal message (optional)</span>
        <textarea name="message" rows={4} maxLength={400} />
      </label>
      {error && (
        <p className="gear-buy__error" role="alert">
          {error.error}
        </p>
      )}
      <button className="button" type="submit" disabled={busy || !variantId}>
        <ShoppingCart size={17} aria-hidden="true" />{" "}
        {busy ? "Adding…" : "Add gift card to cart"}
      </button>
      <p className="form-note">
        Gift cards are sold in a separate order and remain inactive until
        payment is captured.
      </p>
    </form>
  );
}
