"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import type { CartView, ShippingChoice } from "@/lib/medusa-store";
import {
  cartPath,
  checkoutConfirmationPath,
  gearPath,
} from "@/lib/game-routes";
import { CART_CHANGED_EVENT, formatMoney } from "@/lib/storefront.mjs";
import type { Game } from "@/lib/site-data";

type ApiError = { error?: string; field?: string };

export function CheckoutForm({
  cart,
  shippingChoices,
  game,
  defaultEmail,
  defaultAddress,
}: {
  cart: CartView | null;
  shippingChoices: ShippingChoice[];
  game?: Game;
  defaultEmail?: string | null;
  defaultAddress?: Record<string, unknown> | null;
}) {
  const router = useRouter();
  const [shippingOptionId, setShippingOptionId] = useState(
    shippingChoices[0]?.id ?? "",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [giftCardCode, setGiftCardCode] = useState("");
  const [giftCardBusy, setGiftCardBusy] = useState(false);
  const [giftCardMessage, setGiftCardMessage] = useState<string | null>(null);

  if (!cart || cart.items.length === 0) {
    return (
      <div className="empty-state gear-empty">
        <h2>Your cart is empty</h2>
        <p>Add something to your cart before checking out.</p>
        <Link className="button button--small" href={gearPath(game)}>
          Browse gear
        </Link>
      </div>
    );
  }

  const chosen = shippingChoices.find(
    (choice) => choice.id === shippingOptionId,
  );
  const total = Math.max(
    0,
    cart.total + (cart.requiresShipping ? (chosen?.amount ?? 0) : 0),
  );

  async function applyCode() {
    if (giftCardBusy || !giftCardCode.trim()) return;
    setGiftCardBusy(true);
    setGiftCardMessage(null);
    try {
      const response = await fetch("/api/gift-cards/apply", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: giftCardCode }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        applied?: number;
        lastFour?: string;
      };
      if (!response.ok)
        setGiftCardMessage(data.error ?? "We couldn't apply that gift card.");
      else {
        setGiftCardMessage(`Gift card ending ${data.lastFour} applied.`);
        setGiftCardCode("");
        router.refresh();
      }
    } catch {
      setGiftCardMessage("We couldn't reach the shop. Please try again.");
    } finally {
      setGiftCardBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);

    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(
      [
        "email",
        "firstName",
        "lastName",
        "address1",
        "address2",
        "city",
        "province",
        "postalCode",
        "phone",
        "website",
      ].map((name) => [name, String(form.get(name) ?? "")]),
    );

    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...body, shippingOptionId }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as ApiError;
        setError({
          error: data.error ?? "We couldn't place your order.",
          field: data.field,
        });
        setBusy(false);
        return;
      }
      window.dispatchEvent(new Event(CART_CHANGED_EVENT));
      router.push(checkoutConfirmationPath(game));
      router.refresh();
    } catch {
      setError({ error: "We couldn't reach the shop. Please try again." });
      setBusy(false);
    }
  }

  const invalid = (field: string) =>
    error?.field === field ? true : undefined;

  return (
    <div className="cart-layout">
      <form className="checkout-form" onSubmit={submit} noValidate>
        <fieldset>
          <legend>Contact</legend>
          <label className="checkout-field">
            <span>Email</span>
            <input
              name="email"
              type="email"
              autoComplete="email"
              defaultValue={defaultEmail ?? ""}
              required
              aria-invalid={invalid("email")}
            />
          </label>
        </fieldset>

        <fieldset>
          <legend>
            {cart.requiresShipping
              ? "Shipping and billing address"
              : "Billing address"}{" "}
            (United States)
          </legend>
          <div className="checkout-row">
            <label className="checkout-field">
              <span>First name</span>
              <input
                name="firstName"
                autoComplete="given-name"
                defaultValue={String(defaultAddress?.firstName ?? "")}
                required
                aria-invalid={invalid("firstName")}
              />
            </label>
            <label className="checkout-field">
              <span>Last name</span>
              <input
                name="lastName"
                autoComplete="family-name"
                defaultValue={String(defaultAddress?.lastName ?? "")}
                required
                aria-invalid={invalid("lastName")}
              />
            </label>
          </div>
          <label className="checkout-field">
            <span>Address</span>
            <input
              name="address1"
              autoComplete="address-line1"
              defaultValue={String(defaultAddress?.address1 ?? "")}
              required
              aria-invalid={invalid("address1")}
            />
          </label>
          <label className="checkout-field">
            <span>Apartment, suite, etc. (optional)</span>
            <input
              name="address2"
              autoComplete="address-line2"
              defaultValue={String(defaultAddress?.address2 ?? "")}
            />
          </label>
          <div className="checkout-row checkout-row--3">
            <label className="checkout-field">
              <span>City</span>
              <input
                name="city"
                autoComplete="address-level2"
                defaultValue={String(defaultAddress?.city ?? "")}
                required
                aria-invalid={invalid("city")}
              />
            </label>
            <label className="checkout-field">
              <span>State</span>
              <input
                name="province"
                autoComplete="address-level1"
                maxLength={2}
                placeholder="CA"
                defaultValue={String(defaultAddress?.region ?? "")}
                required
                aria-invalid={invalid("province")}
              />
            </label>
            <label className="checkout-field">
              <span>ZIP code</span>
              <input
                name="postalCode"
                autoComplete="postal-code"
                inputMode="numeric"
                defaultValue={String(defaultAddress?.postalCode ?? "")}
                required
                aria-invalid={invalid("postalCode")}
              />
            </label>
          </div>
          <label className="checkout-field">
            <span>Phone (optional)</span>
            <input
              name="phone"
              type="tel"
              autoComplete="tel"
              aria-invalid={invalid("phone")}
            />
          </label>
          {/* Honeypot: real visitors never see or fill this. */}
          <label className="sr-only" aria-hidden="true">
            Website
            <input name="website" tabIndex={-1} autoComplete="off" />
          </label>
        </fieldset>

        {cart.requiresShipping && (
          <fieldset>
            <legend>Shipping method</legend>
            {shippingChoices.length ? (
              <div className="shipping-choices">
                {shippingChoices.map((choice) => (
                  <label key={choice.id} className="shipping-choice">
                    <input
                      type="radio"
                      name="shippingOption"
                      value={choice.id}
                      checked={shippingOptionId === choice.id}
                      onChange={() => setShippingOptionId(choice.id)}
                    />
                    <span>{choice.name}</span>
                    <strong>
                      {formatMoney(choice.amount, choice.currency)}
                    </strong>
                  </label>
                ))}
              </div>
            ) : (
              <p className="gear-buy__error">
                No shipping methods are available right now.
              </p>
            )}
          </fieldset>
        )}

        {!cart.items.some((item) => item.isGiftCard) && (
          <fieldset>
            <legend>Gift card</legend>
            <div className="gift-card-code-row">
              <label className="checkout-field">
                <span>Gift card code</span>
                <input
                  value={giftCardCode}
                  onChange={(event) => setGiftCardCode(event.target.value)}
                  placeholder="TCGR-XXXX-XXXX-XXXX"
                  autoComplete="off"
                />
              </label>
              <button
                className="button button--outline button--small"
                type="button"
                onClick={applyCode}
                disabled={giftCardBusy || !giftCardCode.trim()}
              >
                {giftCardBusy ? "Applying…" : "Apply"}
              </button>
            </div>
            {giftCardMessage && (
              <p className="form-note" role="status">
                {giftCardMessage}
              </p>
            )}
          </fieldset>
        )}

        <fieldset>
          <legend>Payment</legend>
          <p className="checkout-note">
            <Lock size={14} aria-hidden="true" /> Online card payment isn&apos;t
            enabled yet. Orders are placed as pending and confirmed by email —
            you won&apos;t be charged now.
          </p>
          {cart.items.some((item) => item.isGiftCard) && (
            <p className="checkout-note">
              The gift card stays inactive until this order&apos;s payment is
              captured.
            </p>
          )}
        </fieldset>

        <div role="alert" className="gear-buy__error">
          {error?.error}
        </div>
        <button
          className="button"
          type="submit"
          disabled={busy || (cart.requiresShipping && !chosen)}
        >
          {busy
            ? "Placing order…"
            : `Place order · ${formatMoney(total, cart.currency)}`}
        </button>
      </form>

      <aside className="cart-summary" aria-label="Order summary">
        <h2>Order summary</h2>
        <ul className="summary-lines">
          {cart.items.map((line) => (
            <li key={line.id}>
              <span>
                {line.title}
                {line.variantTitle && line.variantTitle !== "Default"
                  ? ` · ${line.variantTitle}`
                  : ""}{" "}
                × {line.quantity}
              </span>
              <span>{formatMoney(line.total, cart.currency)}</span>
            </li>
          ))}
        </ul>
        <dl>
          <div>
            <dt>Subtotal</dt>
            <dd>{formatMoney(cart.subtotal, cart.currency)}</dd>
          </div>
          <div>
            <dt>Shipping</dt>
            <dd>
              {cart.requiresShipping
                ? chosen
                  ? formatMoney(chosen.amount, chosen.currency)
                  : "—"
                : "Digital delivery"}
            </dd>
          </div>
          {cart.taxTotal > 0 && (
            <div>
              <dt>Tax</dt>
              <dd>{formatMoney(cart.taxTotal, cart.currency)}</dd>
            </div>
          )}
          {cart.creditLineTotal > 0 && (
            <div>
              <dt>Gift card</dt>
              <dd>−{formatMoney(cart.creditLineTotal, cart.currency)}</dd>
            </div>
          )}
        </dl>
        <div className="cart-summary__total">
          <span>Total</span>
          <strong>{formatMoney(total, cart.currency)}</strong>
        </div>
        <Link className="cart-summary__continue" href={cartPath(game)}>
          Edit cart
        </Link>
      </aside>
    </div>
  );
}
