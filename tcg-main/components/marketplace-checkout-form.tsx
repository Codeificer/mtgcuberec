"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Lock } from "lucide-react";
import type {
  MarketplaceCartGroup,
  MarketplaceShippingService,
} from "@/lib/marketplace-cart";
import { CART_CHANGED_EVENT } from "@/lib/storefront.mjs";

function money(minor: number, currency: string) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
  }).format(minor / 100);
}
function shipping(
  service: MarketplaceShippingService,
  group: MarketplaceCartGroup,
) {
  if (
    service.freeShippingThresholdMinor !== null &&
    group.subtotalMinor >= service.freeShippingThresholdMinor
  )
    return 0;
  const quantity = group.items.reduce((sum, item) => sum + item.quantity, 0);
  return (
    service.baseAmountMinor +
    Math.max(0, quantity - 1) * service.incrementalAmountMinor
  );
}

export function MarketplaceCheckoutForm({
  group,
  storeCreditMinor,
  defaultAddress,
}: {
  group: MarketplaceCartGroup;
  storeCreditMinor: number;
  defaultAddress?: Record<string, unknown> | null;
}) {
  const [serviceCode, setServiceCode] = useState(
    group.shippingServices[0]?.code ?? "",
  );
  const [couponCode, setCouponCode] = useState("");
  const [coupon, setCoupon] = useState<{
    code: string;
    name: string;
    discountMinor: number;
  } | null>(null);
  const [couponBusy, setCouponBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [useCredit, setUseCredit] = useState(storeCreditMinor > 0);
  const selected = group.shippingServices.find(
    (service) => service.code === serviceCode,
  );
  const shippingMinor = selected ? shipping(selected, group) : 0;
  const totalMinor =
    group.subtotalMinor - (coupon?.discountMinor ?? 0) + shippingMinor;
  const creditMinor = useCredit ? Math.min(storeCreditMinor, totalMinor) : 0;
  const payableMinor = totalMinor - creditMinor;
  async function applyCoupon() {
    setCouponBusy(true);
    setError("");
    try {
      const response = await fetch("/api/marketplace/coupons/quote", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sellerId: group.sellerId, code: couponCode }),
      });
      const result = (await response.json().catch(() => ({}))) as {
        error?: string;
        coupon?: { code: string; name: string; discountMinor: number };
      };
      if (!response.ok || !result.coupon)
        throw new Error(result.error ?? "That coupon could not be applied.");
      setCoupon(result.coupon);
      setCouponCode(result.coupon.code);
    } catch (couponError) {
      setCoupon(null);
      setError(
        couponError instanceof Error
          ? couponError.message
          : "That coupon could not be applied.",
      );
    } finally {
      setCouponBusy(false);
    }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const data = new FormData(event.currentTarget);
    const body = Object.fromEntries(
      [
        "firstName",
        "lastName",
        "address1",
        "address2",
        "city",
        "region",
        "postalCode",
      ].map((name) => [name, String(data.get(name) ?? "")]),
    );
    try {
      const response = await fetch("/api/marketplace/checkout", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-idempotency-key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          ...body,
          countryCode: "US",
          sellerId: group.sellerId,
          shippingServiceCode: serviceCode,
          confirmedTotalMinor: totalMinor,
          couponCode: coupon?.code,
          useStoreCredit: useCredit,
        }),
      });
      const result = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        setError(result.error ?? "Could not place this marketplace order.");
        setBusy(false);
        return;
      }
      window.dispatchEvent(new Event(CART_CHANGED_EVENT));
      window.location.assign("/checkout/confirmation");
    } catch {
      setError("Could not reach the marketplace.");
      setBusy(false);
    }
  }
  return (
    <div className="cart-layout">
      <form className="checkout-form" onSubmit={submit}>
        <fieldset>
          <legend>Shipping address</legend>
          <div className="checkout-row">
            <label className="checkout-field">
              First name
              <input
                name="firstName"
                defaultValue={String(defaultAddress?.firstName ?? "")}
                required
              />
            </label>
            <label className="checkout-field">
              Last name
              <input
                name="lastName"
                defaultValue={String(defaultAddress?.lastName ?? "")}
                required
              />
            </label>
          </div>
          <label className="checkout-field">
            Address
            <input
              name="address1"
              defaultValue={String(defaultAddress?.address1 ?? "")}
              required
            />
          </label>
          <label className="checkout-field">
            Apartment, suite, etc.
            <input
              name="address2"
              defaultValue={String(defaultAddress?.address2 ?? "")}
            />
          </label>
          <div className="checkout-row checkout-row--3">
            <label className="checkout-field">
              City
              <input
                name="city"
                defaultValue={String(defaultAddress?.city ?? "")}
                required
              />
            </label>
            <label className="checkout-field">
              State
              <input
                name="region"
                defaultValue={String(defaultAddress?.region ?? "")}
                maxLength={2}
                required
              />
            </label>
            <label className="checkout-field">
              ZIP code
              <input
                name="postalCode"
                defaultValue={String(defaultAddress?.postalCode ?? "")}
                required
              />
            </label>
          </div>
        </fieldset>
        <fieldset>
          <legend>Shipping from {group.sellerName}</legend>
          <div className="shipping-choices">
            {group.shippingServices.map((service) => (
              <label className="shipping-choice" key={service.code}>
                <input
                  type="radio"
                  checked={service.code === serviceCode}
                  onChange={() => setServiceCode(service.code)}
                />
                <span>
                  {service.name}
                  {service.tracked ? " · tracked" : ""}
                </span>
                <strong>
                  {money(shipping(service, group), group.currency)}
                </strong>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Seller coupon</legend>
          <div className="coupon-entry">
            <input
              className="field"
              aria-label="Coupon code"
              value={couponCode}
              onChange={(event) => {
                setCouponCode(event.target.value.toUpperCase());
                if (coupon) setCoupon(null);
              }}
              placeholder="Coupon code"
            />
            <button
              className="button button--outline button--small"
              type="button"
              disabled={couponBusy || !couponCode.trim()}
              onClick={applyCoupon}
            >
              {couponBusy ? "Checking…" : "Apply"}
            </button>
          </div>
          {coupon && (
            <p className="coupon-applied" role="status">
              {coupon.name} applied ·{" "}
              {money(coupon.discountMinor, group.currency)} off
            </p>
          )}
        </fieldset>
        <fieldset>
          <legend>Payment</legend>
          <p className="checkout-note">
            <Lock /> Sandbox marketplace checkout: no real charge or payout is
            created.
          </p>
          {storeCreditMinor > 0 && (
            <label className="shipping-choice">
              <input
                type="checkbox"
                checked={useCredit}
                onChange={(event) => setUseCredit(event.target.checked)}
              />
              <span>Apply TCGRec trade-in credit</span>
              <strong>−{money(creditMinor, group.currency)}</strong>
            </label>
          )}
        </fieldset>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="button" disabled={busy || !selected}>
          {busy
            ? "Placing sandbox order…"
            : `Place seller order · ${money(payableMinor, group.currency)}`}
        </button>
      </form>
      <aside className="cart-summary">
        <h2>{group.sellerName}</h2>
        <ul className="summary-lines">
          {group.items.map((item) => (
            <li key={item.id}>
              <span>
                {item.title} × {item.quantity}
              </span>
              <span>{money(item.totalMinor, item.currency)}</span>
            </li>
          ))}
        </ul>
        <dl>
          <div>
            <dt>Subtotal</dt>
            <dd>{money(group.subtotalMinor, group.currency)}</dd>
          </div>
          {coupon && (
            <div className="coupon-summary-line">
              <dt>Coupon · {coupon.code}</dt>
              <dd>−{money(coupon.discountMinor, group.currency)}</dd>
            </div>
          )}
          <div>
            <dt>Shipping</dt>
            <dd>{money(shippingMinor, group.currency)}</dd>
          </div>
          {creditMinor > 0 && (
            <div className="coupon-summary-line">
              <dt>TCGRec credit</dt>
              <dd>−{money(creditMinor, group.currency)}</dd>
            </div>
          )}
        </dl>
        <div className="cart-summary__total">
          <span>Total</span>
          <strong>{money(payableMinor, group.currency)}</strong>
        </div>
        <Link href="/cart">Edit cart</Link>
      </aside>
    </div>
  );
}
