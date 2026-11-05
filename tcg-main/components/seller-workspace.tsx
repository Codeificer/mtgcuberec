"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  BookOpenCheck,
  CheckCircle2,
  Grid2X2,
  Image as ImageIcon,
  List,
  MessageSquare,
  PackagePlus,
  Pause,
  Play,
  ShoppingBag,
  Star,
  Store,
  TicketPercent,
  Truck,
  Upload,
  Video,
  XCircle,
} from "lucide-react";
import { ACCESSORY_CATEGORIES } from "@repo/commerce-links";
import type { TcgCard } from "@/lib/card-search-client";
import { parseSellerInventoryCsv } from "@/lib/seller-inventory-file";
import { sellerFeedbackStatus } from "@/lib/seller-feedback";
import { buyerOrderProgress } from "@/lib/buyer-order-progress";
import { selectListingImage } from "@/lib/listing-images";
import { useShoppingList } from "@/components/shopping-list-provider";

function key() {
  return crypto.randomUUID();
}
function minor(value: FormDataEntryValue | null) {
  return Math.round(Number(value) * 100);
}
function money(value: number, currency = "USD") {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
  }).format(value / 100);
}
function objectRecord(value: unknown): Record<string, any> {
  if (value && typeof value === "object" && !Array.isArray(value))
    return value as Record<string, any>;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? parsed
        : {};
    } catch {
      return {};
    }
  }
  return {};
}
function inventoryFinish(value?: string | null) {
  const normalized = String(value ?? "").toUpperCase();
  return normalized === "ETCHED"
    ? "ETCHED"
    : normalized === "FOIL" || normalized.includes("FOIL")
      ? "FOIL"
      : "NONFOIL";
}
function inventoryCondition(value?: string | null) {
  const normalized = String(value ?? "")
    .toUpperCase()
    .replace(/[ -]+/g, "_");
  return (
    (
      {
        NM: "NEAR_MINT",
        NEAR_MINT: "NEAR_MINT",
        LP: "LIGHTLY_PLAYED",
        LIGHTLY_PLAYED: "LIGHTLY_PLAYED",
        MP: "MODERATELY_PLAYED",
        MODERATELY_PLAYED: "MODERATELY_PLAYED",
        HP: "HEAVILY_PLAYED",
        HEAVILY_PLAYED: "HEAVILY_PLAYED",
        DAMAGED: "DAMAGED",
      } as Record<string, string>
    )[normalized] ?? "NEAR_MINT"
  );
}

async function mutate(url: string, body: unknown, method = "POST") {
  const response = await fetch(url, {
    method,
    headers: { "content-type": "application/json", "x-idempotency-key": key() },
    body: JSON.stringify(body),
  });
  const data = (await response.json().catch(() => ({}))) as Record<string, any>;
  if (!response.ok)
    throw new Error(String(data.error ?? "Marketplace request failed."));
  return data;
}

export function SellNav() {
  return (
    <nav className="sell-nav" aria-label="Seller workspace">
      <Link href="/sell">Dashboard</Link>
      <Link href="/sell/guide">
        <BookOpenCheck size={15} /> Guide
      </Link>
      <Link href="/sell/inventory">Inventory</Link>
      <Link href="/sell/import">Import</Link>
      <Link href="/sell/listings">Listings</Link>
      <Link href="/sell/coupons">
        <TicketPercent size={15} /> Promotions
      </Link>
      <Link href="/sell/orders">Orders</Link>
      <Link href="/sell/operations">Operations</Link>
      <Link href="/sell/analytics">Insights</Link>
      <Link href="/sell/settings">Settings</Link>
    </nav>
  );
}

export function CouponManager({
  coupons,
  offers,
}: {
  coupons: Array<Record<string, any>>;
  offers: Array<Record<string, any>>;
}) {
  const [scope, setScope] = useState<"SHOP" | "OFFERS">("SHOP");
  const [discountType, setDiscountType] = useState<"PERCENTAGE" | "FIXED">(
    "PERCENTAGE",
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  async function createCoupon(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy("create");
    setMessage("");
    const form = new FormData(event.currentTarget);
    const selectedOffers = form.getAll("offerIds").map(String);
    const numberOrNull = (name: string, multiplier = 1) => {
      const raw = String(form.get(name) ?? "").trim();
      return raw ? Math.round(Number(raw) * multiplier) : null;
    };
    const isoOrNull = (name: string) => {
      const raw = String(form.get(name) ?? "").trim();
      return raw ? new Date(raw).toISOString() : null;
    };
    try {
      await mutate("/api/marketplace/coupons", {
        code: String(form.get("code")),
        name: String(form.get("name")),
        discountType,
        discountValue:
          discountType === "PERCENTAGE"
            ? Math.round(Number(form.get("discountValue")) * 100)
            : minor(form.get("discountValue")),
        currency: "USD",
        scope,
        offerIds: scope === "OFFERS" ? selectedOffers : [],
        minimumSubtotalMinor: numberOrNull("minimumSubtotal", 100) ?? 0,
        maximumDiscountMinor: numberOrNull("maximumDiscount", 100),
        startsAt: isoOrNull("startsAt"),
        endsAt: isoOrNull("endsAt"),
        redemptionLimit: numberOrNull("redemptionLimit"),
        perBuyerLimit: Number(form.get("perBuyerLimit") ?? 1),
        freeShipping: form.get("freeShipping") === "on",
      });
      window.location.reload();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not create coupon.",
      );
      setBusy(null);
    }
  }
  async function setStatus(coupon: Record<string, any>) {
    setBusy(coupon.id);
    setMessage("");
    try {
      await mutate(
        `/api/marketplace/coupons/${coupon.id}`,
        {
          status: coupon.status === "ACTIVE" ? "PAUSED" : "ACTIVE",
          version: Number(coupon.version),
        },
        "PATCH",
      );
      window.location.reload();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not update coupon.",
      );
      setBusy(null);
    }
  }
  const label = (offer: Record<string, any>) =>
    `${offer.inventory?.card_name ?? offer.catalog_snapshot?.cardName ?? "Listing"} · ${money(Number(offer.unit_price_minor))}`;
  return (
    <div className="coupon-workspace">
      <form className="form-card coupon-form" onSubmit={createCoupon}>
        <div>
          <p className="eyebrow">Create a coupon</p>
          <h2>Promotion details</h2>
        </div>
        <div className="seller-form-grid">
          <label>
            Internal name
            <input className="field" name="name" maxLength={80} required />
          </label>
          <label>
            Customer code
            <input
              className="field"
              name="code"
              pattern="[A-Za-z0-9]+(?:[-_][A-Za-z0-9]+)*"
              minLength={3}
              maxLength={32}
              required
            />
          </label>
          <label>
            Discount type
            <select
              className="field"
              value={discountType}
              onChange={(event) =>
                setDiscountType(event.target.value as "PERCENTAGE" | "FIXED")
              }
            >
              <option value="PERCENTAGE">Percentage</option>
              <option value="FIXED">Fixed USD amount</option>
            </select>
          </label>
          <label>
            {discountType === "PERCENTAGE" ? "Percent off" : "USD off"}
            <input
              className="field"
              name="discountValue"
              type="number"
              min="0.01"
              max={discountType === "PERCENTAGE" ? "100" : undefined}
              step="0.01"
              required
            />
          </label>
          <label>
            Applies to
            <select
              className="field"
              value={scope}
              onChange={(event) =>
                setScope(event.target.value as "SHOP" | "OFFERS")
              }
            >
              <option value="SHOP">Entire shop</option>
              <option value="OFFERS">Selected listings</option>
            </select>
          </label>
          <label>
            Minimum eligible spend (USD)
            <input
              className="field"
              name="minimumSubtotal"
              type="number"
              min="0"
              step="0.01"
            />
          </label>
          <label>
            Maximum discount (optional USD)
            <input
              className="field"
              name="maximumDiscount"
              type="number"
              min="0"
              step="0.01"
            />
          </label>
          <label>
            Total redemption limit
            <input
              className="field"
              name="redemptionLimit"
              type="number"
              min="1"
            />
          </label>
          <label>
            Uses per buyer
            <input
              className="field"
              name="perBuyerLimit"
              type="number"
              min="1"
              max="100"
              defaultValue="1"
              required
            />
          </label>
          <label>
            Starts (optional)
            <input className="field" name="startsAt" type="datetime-local" />
          </label>
          <label>
            Ends (optional)
            <input className="field" name="endsAt" type="datetime-local" />
          </label>
          <label className="check-row">
            <input type="checkbox" name="freeShipping" /> Include free shipping
          </label>
        </div>
        {scope === "OFFERS" && (
          <fieldset className="coupon-targets">
            <legend>Eligible listings</legend>
            {offers.map((offer) => (
              <label key={offer.id}>
                <input type="checkbox" name="offerIds" value={offer.id} />
                <span>{label(offer)}</span>
              </label>
            ))}
            {!offers.length && <p>Create a listing before targeting one.</p>}
          </fieldset>
        )}
        <button className="button" disabled={busy === "create"}>
          {busy === "create" ? "Creating…" : "Create active coupon"}
        </button>
      </form>
      <section className="coupon-list" aria-labelledby="coupon-list-title">
        <div>
          <p className="eyebrow">Current promotions</p>
          <h2 id="coupon-list-title">Coupons</h2>
        </div>
        {coupons.map((coupon) => (
          <article className="info-card coupon-card" key={coupon.id}>
            <div>
              <code>{coupon.code}</code>
              <span
                className={`status-badge status-badge--${String(coupon.status).toLowerCase()}`}
              >
                {coupon.status}
              </span>
            </div>
            <h3>{coupon.name}</h3>
            <p>
              {coupon.discount_type === "PERCENTAGE"
                ? `${Number(coupon.discount_value) / 100}% off`
                : `${money(Number(coupon.discount_value), coupon.currency)} off`}{" "}
              {coupon.scope === "SHOP"
                ? "the entire shop"
                : `${coupon.offerIds?.length ?? 0} selected listing(s)`}
              {coupon.free_shipping ? " · free shipping" : ""}
            </p>
            <p className="form-note">
              {coupon.redemption_count} redeemed
              {coupon.redemption_limit === null
                ? ""
                : ` of ${coupon.redemption_limit}`}
            </p>
            <button
              className="button button--outline button--small"
              disabled={busy === coupon.id}
              onClick={() => setStatus(coupon)}
              type="button"
            >
              {coupon.status === "ACTIVE" ? "Pause coupon" : "Activate coupon"}
            </button>
          </article>
        ))}
        {!coupons.length && <p className="form-note">No coupons yet.</p>}
      </section>
      {message && (
        <p className="form-error" role="alert">
          {message}
        </p>
      )}
    </div>
  );
}

export function SellerOnboardingForm({
  defaultEmail,
  defaultName,
}: {
  defaultEmail: string;
  defaultName: string;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const form = new FormData(event.currentTarget);
    try {
      await mutate("/api/marketplace/seller", {
        slug: String(form.get("slug")),
        displayName: String(form.get("displayName")),
        countryCode: String(form.get("shipFromCountry")),
        defaultCurrency: "USD",
        termsVersion: "2026-10-21",
        acceptsTerms: true,
        acceptsProhibitedItems: true,
        confirmsEligibility: true,
        returnPolicy: String(form.get("returnPolicy")),
        customerServiceEmail: String(form.get("email")),
        shipFromAddress: {
          name: String(form.get("shipFromName")),
          company: String(form.get("shipFromCompany") || "") || undefined,
          street1: String(form.get("shipFromStreet1")),
          street2: String(form.get("shipFromStreet2") || "") || undefined,
          city: String(form.get("shipFromCity")),
          state: String(form.get("shipFromState")),
          zip: String(form.get("shipFromZip")),
          country: String(form.get("shipFromCountry")),
          phone: String(form.get("shipFromPhone") || "") || undefined,
          email: String(form.get("email")),
        },
        shippingProfile: {
          name: "Default card shipping",
          originCountry: String(form.get("shipFromCountry")),
          originRegion: String(form.get("shipFromState")),
          destinations: ["US"],
          handlingDays: Number(form.get("handlingDays")),
          active: true,
          services: [
            {
              code: "tracked-letter",
              name: "Tracked letter",
              tracked: true,
              baseAmountMinor: minor(form.get("shipping")),
              incrementalAmountMinor: minor(form.get("additionalShipping")),
              freeShippingThresholdMinor: null,
            },
          ],
        },
      });
      window.location.assign("/sell/inventory/add");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not create seller profile.",
      );
      setBusy(false);
    }
  }
  return (
    <form className="form-card seller-onboarding" onSubmit={submit}>
      <Store />
      <p className="eyebrow">Step 2 of 3</p>
      <h2>Open your seller workspace</h2>
      <p>
        This creates sale inventory only. Nothing in your collection or lists is
        offered until you explicitly import it.
      </p>
      <div className="seller-form-grid">
        <label>
          Public shop name
          <input
            className="field"
            name="displayName"
            defaultValue={defaultName}
            minLength={2}
            maxLength={80}
            required
          />
        </label>
        <label>
          Store URL slug
          <input
            className="field"
            name="slug"
            defaultValue={defaultName
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, "-")
              .replace(/^-|-$/g, "")}
            pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
            required
          />
        </label>
        <label>
          Customer service email
          <input
            className="field"
            name="email"
            type="email"
            defaultValue={defaultEmail}
            required
          />
        </label>
        <fieldset className="seller-address-fields">
          <legend>Ship-from and return address</legend>
          <p>
            This private address is used to create shipping labels. You can
            override it for an individual order.
          </p>
          <div className="seller-form-grid">
            <label>
              Full name
              <input
                className="field"
                name="shipFromName"
                defaultValue={defaultName}
                maxLength={120}
                required
              />
            </label>
            <label>
              Company (optional)
              <input className="field" name="shipFromCompany" maxLength={120} />
            </label>
            <label>
              Street address
              <input
                className="field"
                name="shipFromStreet1"
                autoComplete="address-line1"
                maxLength={120}
                required
              />
            </label>
            <label>
              Unit or suite (optional)
              <input
                className="field"
                name="shipFromStreet2"
                autoComplete="address-line2"
                maxLength={120}
              />
            </label>
            <label>
              City
              <input
                className="field"
                name="shipFromCity"
                autoComplete="address-level2"
                maxLength={80}
                required
              />
            </label>
            <label>
              State / province
              <input
                className="field"
                name="shipFromState"
                autoComplete="address-level1"
                placeholder="IN"
                maxLength={80}
                required
              />
            </label>
            <label>
              Postal code
              <input
                className="field"
                name="shipFromZip"
                autoComplete="postal-code"
                maxLength={20}
                required
              />
            </label>
            <label>
              Country code
              <input
                className="field"
                name="shipFromCountry"
                autoComplete="country"
                defaultValue="US"
                maxLength={2}
                required
              />
            </label>
            <label>
              Phone (optional)
              <input
                className="field"
                name="shipFromPhone"
                type="tel"
                autoComplete="tel"
                maxLength={30}
              />
            </label>
          </div>
        </fieldset>
        <label>
          Handling time (days)
          <input
            className="field"
            name="handlingDays"
            type="number"
            min="0"
            max="30"
            defaultValue="2"
            required
          />
        </label>
        <label>
          Tracked shipping
          <input
            className="field"
            name="shipping"
            type="number"
            min="0"
            step="0.01"
            defaultValue="1.50"
            required
          />
        </label>
        <label>
          Each additional card
          <input
            className="field"
            name="additionalShipping"
            type="number"
            min="0"
            step="0.01"
            defaultValue="0.15"
            required
          />
        </label>
      </div>
      <label>
        Return policy
        <textarea
          className="field"
          name="returnPolicy"
          minLength={10}
          maxLength={2000}
          defaultValue="Returns are accepted within 14 days when cards are returned in the condition shipped."
          required
        />
      </label>
      <label className="seller-consent">
        <input type="checkbox" required />{" "}
        <span>
          I am eligible to sell, accept the{" "}
          <Link href="/terms">seller terms and prohibited-item policy</Link>,
          and understand that this environment uses sandbox payment and payouts.
        </span>
      </label>
      {message && (
        <p className="form-error" role="alert">
          {message}
        </p>
      )}
      <button className="button" disabled={busy}>
        {busy ? "Creating…" : "Create profile and add a card"}
      </button>
    </form>
  );
}

export function SellerShipFromAddressForm({
  address,
}: {
  address: Record<string, any>;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const form = new FormData(event.currentTarget);
    try {
      await mutate(
        "/api/marketplace/seller",
        {
          shipFromAddress: {
            name: form.get("name"),
            company: form.get("company") || undefined,
            street1: form.get("street1"),
            street2: form.get("street2") || undefined,
            city: form.get("city"),
            state: form.get("state"),
            zip: form.get("zip"),
            country: form.get("country"),
            phone: form.get("phone") || undefined,
            email: form.get("email") || undefined,
          },
        },
        "PATCH",
      );
      setMessage("Default ship-from address replaced.");
      window.setTimeout(() => window.location.reload(), 350);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not update the address.",
      );
      setBusy(false);
    }
  }
  return (
    <form className="info-card seller-address-settings" onSubmit={submit}>
      <div>
        <p className="eyebrow">Private fulfillment default</p>
        <h2>Ship-from and return address</h2>
        <p>
          Future label forms start with this address. You can still override it
          for one shipment from the order page.
        </p>
      </div>
      <div className="seller-form-grid">
        <label>
          Full name
          <input
            className="field"
            name="name"
            defaultValue={address.name ?? ""}
            required
          />
        </label>
        <label>
          Company (optional)
          <input
            className="field"
            name="company"
            defaultValue={address.company ?? ""}
          />
        </label>
        <label>
          Street address
          <input
            className="field"
            name="street1"
            autoComplete="address-line1"
            defaultValue={address.street1 ?? ""}
            required
          />
        </label>
        <label>
          Unit or suite (optional)
          <input
            className="field"
            name="street2"
            autoComplete="address-line2"
            defaultValue={address.street2 ?? ""}
          />
        </label>
        <label>
          City
          <input
            className="field"
            name="city"
            autoComplete="address-level2"
            defaultValue={address.city ?? ""}
            required
          />
        </label>
        <label>
          State / province
          <input
            className="field"
            name="state"
            autoComplete="address-level1"
            defaultValue={address.state ?? ""}
            required
          />
        </label>
        <label>
          Postal code
          <input
            className="field"
            name="zip"
            autoComplete="postal-code"
            defaultValue={address.zip ?? ""}
            required
          />
        </label>
        <label>
          Country code
          <input
            className="field"
            name="country"
            autoComplete="country"
            defaultValue={address.country ?? "US"}
            maxLength={2}
            required
          />
        </label>
        <label>
          Phone (optional)
          <input
            className="field"
            name="phone"
            type="tel"
            autoComplete="tel"
            defaultValue={address.phone ?? ""}
          />
        </label>
        <label>
          Label email (optional)
          <input
            className="field"
            name="email"
            type="email"
            autoComplete="email"
            defaultValue={address.email ?? ""}
          />
        </label>
      </div>
      <button className="button button--small" disabled={busy}>
        {busy ? "Saving…" : "Replace default address"}
      </button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}

export function InventoryAddForm({
  card,
  scanSessionId,
  scanResultId,
  scanConfirmed = false,
}: {
  card: TcgCard;
  scanSessionId?: string;
  scanResultId?: string;
  scanConfirmed?: boolean;
}) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  if (!card.collectorNumber || !card.setName) return null;
  const referencePrices = [
    card.prices?.usd ? `nonfoil $${card.prices.usd}` : null,
    card.prices?.usd_foil ? `foil $${card.prices.usd_foil}` : null,
    card.prices?.usd_etched ? `etched $${card.prices.usd_etched}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const form = new FormData(event.currentTarget);
    try {
      if (scanSessionId && !scanConfirmed) {
        const confirmationResponse = await fetch(
          `/api/card-scan/sessions/${scanSessionId}/confirm`,
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              scryfallId: card.scryfallId,
              scanResultId,
              manualCard: {
                name: card.name,
                set: card.set,
                collectorNumber: card.collectorNumber,
              },
            }),
          },
        );
        const confirmation = (await confirmationResponse
          .json()
          .catch(() => ({}))) as { error?: string };
        if (!confirmationResponse.ok)
          throw new Error(
            confirmation.error ??
              "Could not confirm this printing for the retained scan.",
          );
      }
      const photo = form.get("photo");
      let photoUrls: string[] = [];
      if (scanSessionId && form.get("useScanPhotos") === "on") {
        const scanResponse = await fetch(
          `/api/card-scan/sessions/${scanSessionId}/listing-photos`,
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ scanResultId }),
          },
        );
        const scanned = (await scanResponse.json().catch(() => ({}))) as {
          urls?: string[];
          error?: string;
        };
        if (!scanResponse.ok)
          throw new Error(scanned.error ?? "Could not attach the scan photos.");
        photoUrls = scanned.urls ?? [];
      }
      if (photo instanceof File && photo.size > 0) {
        const upload = new FormData();
        upload.set("image", photo);
        const uploadResponse = await fetch("/api/marketplace/images", {
          method: "POST",
          headers: { "x-idempotency-key": key() },
          body: upload,
        });
        const uploaded = (await uploadResponse.json().catch(() => ({}))) as {
          url?: string;
          error?: string;
        };
        if (!uploadResponse.ok || !uploaded.url)
          throw new Error(uploaded.error ?? "Could not upload the card photo.");
        photoUrls = [...photoUrls, uploaded.url];
      }
      await mutate("/api/marketplace/inventory", {
        itemType: "CARD",
        catalog: {
          itemType: "CARD",
          gameSlug: "magic-the-gathering",
          catalogProvider: "scryfall",
          providerPrintingId: card.scryfallId,
          cardName: card.name,
          cardSlug: card.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
          setCode: card.set,
          setName: card.setName,
          collectorNumber: card.collectorNumber,
          imageUrl: card.imageUrl ?? card.previewImageUrl ?? null,
        },
        finish: String(form.get("finish")),
        language: String(form.get("language")),
        condition: String(form.get("condition")),
        conditionNotes: String(form.get("notes")) || null,
        quantity: Number(form.get("quantity")),
        provenance: "MANUAL",
        photoUrls,
      });
      setMessage("Added to sale inventory.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not add inventory.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      className={`inventory-add-card${scanSessionId ? " inventory-add-card--scan-confirmed" : ""}`}
      onSubmit={submit}
    >
      <div>
        {(card.previewImageUrl ?? card.imageUrl) && (
          <img src={card.previewImageUrl ?? card.imageUrl} alt="" />
        )}
        <span>
          <strong>{card.name}</strong>
          <small>
            {card.setName} · {card.set.toUpperCase()} #{card.collectorNumber} ·{" "}
            {card.rarity}
          </small>
          {referencePrices && (
            <small>Catalog reference: {referencePrices}</small>
          )}
          {scanSessionId && (
            <small className="scan-confirmed-label">
              <CheckCircle2 size={14} />{" "}
              {scanConfirmed
                ? "Confirmed from card scan"
                : "Scan photos retained · adding confirms this printing"}
            </small>
          )}
        </span>
      </div>
      <div className="inventory-add-fields">
        <label>
          Finish
          <select name="finish">
            <option value="NONFOIL">Nonfoil</option>
            <option value="FOIL">Foil</option>
            <option value="ETCHED">Etched</option>
          </select>
        </label>
        <label>
          Condition
          <select name="condition">
            <option value="NEAR_MINT">Near mint</option>
            <option value="LIGHTLY_PLAYED">Lightly played</option>
            <option value="MODERATELY_PLAYED">Moderately played</option>
            <option value="HEAVILY_PLAYED">Heavily played</option>
            <option value="DAMAGED">Damaged</option>
          </select>
        </label>
        <label>
          Language
          <input name="language" defaultValue="en" maxLength={12} />
        </label>
        <label>
          Quantity
          <input
            name="quantity"
            type="number"
            min="1"
            max="999"
            defaultValue="1"
          />
        </label>
        <label className="inventory-notes">
          Notes
          <input name="notes" maxLength={1000} />
        </label>
        <label className="inventory-notes">
          Optional listing photo
          <input
            name="photo"
            type="file"
            accept="image/jpeg,image/png,image/webp"
          />
        </label>
        {scanSessionId && (
          <label className="seller-consent inventory-scan-photo-consent">
            <input type="checkbox" name="useScanPhotos" />{" "}
            <span>
              Use the front and back scan as listing photos. Identification
              photos remain temporary unless I select this.
            </span>
          </label>
        )}
        <button className="button button--small" disabled={busy}>
          <PackagePlus size={15} /> {busy ? "Adding…" : "Add this printing"}
        </button>
      </div>
      <span role="status">{message}</span>
    </form>
  );
}

export function AccessoryInventoryAddForm() {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const form = new FormData(event.currentTarget);
    try {
      const photo = form.get("photo");
      const photoUrls: string[] = [];
      if (photo instanceof File && photo.size > 0) {
        const upload = new FormData();
        upload.set("image", photo);
        const uploadResponse = await fetch("/api/marketplace/images", {
          method: "POST",
          headers: { "x-idempotency-key": key() },
          body: upload,
        });
        const uploaded = (await uploadResponse.json().catch(() => ({}))) as {
          url?: string;
          error?: string;
        };
        if (!uploadResponse.ok || !uploaded.url)
          throw new Error(uploaded.error ?? "Could not upload the item photo.");
        photoUrls.push(uploaded.url);
      }
      await mutate("/api/marketplace/inventory", {
        itemType: "ACCESSORY",
        accessory: {
          category: String(form.get("category")),
          title: String(form.get("title")),
          description: String(form.get("description")),
        },
        condition: String(form.get("condition")),
        conditionNotes: String(form.get("notes")) || null,
        quantity: Number(form.get("quantity")),
        provenance: "MANUAL",
        photoUrls,
      });
      setMessage(
        "Accessory added to sale inventory. You can price it from the inventory table.",
      );
      event.currentTarget.reset();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not add this accessory.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="form-card accessory-inventory-form" onSubmit={submit}>
      <div>
        <p className="eyebrow">Non-card inventory</p>
        <h2>Describe the item you own</h2>
        <p>
          Use a specific title and an original photo when possible. TCGRec
          groups identical titles in the same category and condition into one
          inventory row.
        </p>
      </div>
      <div className="seller-form-grid">
        <label>
          Category
          <select className="field" name="category" required>
            {ACCESSORY_CATEGORIES.map((category) => (
              <option value={category.handle} key={category.handle}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Item title
          <input
            className="field"
            name="title"
            minLength={2}
            maxLength={200}
            placeholder="Stitched nebula playmat"
            required
          />
        </label>
        <label>
          Condition
          <select className="field" name="condition" defaultValue="NEAR_MINT">
            <option value="NEAR_MINT">Near mint</option>
            <option value="LIGHTLY_PLAYED">Lightly used</option>
            <option value="MODERATELY_PLAYED">Moderately used</option>
            <option value="HEAVILY_PLAYED">Heavily used</option>
            <option value="DAMAGED">Damaged</option>
          </select>
        </label>
        <label>
          Quantity
          <input
            className="field"
            name="quantity"
            type="number"
            min="1"
            max="999"
            defaultValue="1"
            required
          />
        </label>
      </div>
      <label>
        Description
        <textarea
          className="field"
          name="description"
          minLength={10}
          maxLength={2000}
          placeholder="Include size, materials, brand, compatibility, and what is included."
          required
        />
      </label>
      <label>
        Condition notes
        <input
          className="field"
          name="notes"
          maxLength={1000}
          placeholder="Call out wear, missing packaging, stains, or other defects."
        />
      </label>
      <label>
        Optional listing photo
        <input
          className="field"
          name="photo"
          type="file"
          accept="image/jpeg,image/png,image/webp"
        />
      </label>
      <p className="form-note">
        Cards, sealed card products, counterfeit goods, and prohibited items do
        not belong in accessory categories.
      </p>
      <button className="button" disabled={busy}>
        <PackagePlus size={16} /> {busy ? "Adding…" : "Add accessory"}
      </button>
      <p role="status">{message}</p>
    </form>
  );
}

export type SellerInventory = Record<string, any>;
export function InventoryTable({
  items,
  shippingProfileId,
}: {
  items: SellerInventory[];
  shippingProfileId?: string;
}) {
  const [message, setMessage] = useState("");
  async function draft(item: SellerInventory, form: HTMLFormElement) {
    const data = new FormData(form);
    setMessage("");
    try {
      await mutate("/api/marketplace/offers/manage", {
        inventoryItemId: item.id,
        unitPriceMinor: minor(data.get("price")),
        currency: "USD",
        minimumQuantity: 1,
        maximumQuantity: Number(item.available_quantity),
        shippingProfileId,
      });
      setMessage(`Draft listing created for ${item.card_name}.`);
      window.location.reload();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not create listing.",
      );
    }
  }
  async function adjust(item: SellerInventory, quantityDelta: number) {
    setMessage("");
    try {
      await mutate(
        `/api/marketplace/inventory/${item.id}`,
        {
          quantityDelta,
          reason: "MANUAL_CORRECTION",
          version: Number(item.version),
        },
        "PATCH",
      );
      window.location.reload();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not adjust inventory.",
      );
    }
  }
  return (
    <>
      <div className="seller-table-wrap">
        <table className="seller-table">
          <thead>
            <tr>
              <th>Item</th>
              <th>Identity</th>
              <th>Quantity</th>
              <th>Sale status</th>
              <th>Draft offer</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const accessory = item.item_type === "ACCESSORY";
              return (
                <tr key={item.id}>
                  <td>
                    <strong>{item.card_name}</strong>
                    <small>
                      {accessory
                        ? item.set_name
                        : `${item.set_code.toUpperCase()} #${item.collector_number}`}
                    </small>
                  </td>
                  <td>
                    {accessory
                      ? `${item.set_name} · `
                      : `${item.finish} · ${item.language.toUpperCase()} · `}
                    {item.condition.replaceAll("_", " ")}
                  </td>
                  <td>
                    {item.available_quantity} available / {item.total_quantity}{" "}
                    total
                    <div className="listing-actions">
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => adjust(item, 1)}
                      >
                        +1
                      </button>
                      <button
                        type="button"
                        className="text-button"
                        disabled={Number(item.available_quantity) < 1}
                        onClick={() => adjust(item, -1)}
                      >
                        −1
                      </button>
                      {!item.offer &&
                        Number(item.reserved_quantity) === 0 &&
                        Number(item.total_quantity) > 0 && (
                          <button
                            type="button"
                            className="text-button"
                            onClick={() =>
                              adjust(item, -Number(item.total_quantity))
                            }
                          >
                            Remove unsold
                          </button>
                        )}
                    </div>
                  </td>
                  <td>
                    {item.offer?.status ?? "INVENTORY ONLY"}
                    {item.source_reference && (
                      <small>
                        Linked to{" "}
                        {item.provenance.toLowerCase().replace("_", " ")}
                      </small>
                    )}
                  </td>
                  <td>
                    {item.offer ? (
                      <Link href={`/sell/listings/${item.offer.slug}`}>
                        Manage
                      </Link>
                    ) : (
                      <form
                        onSubmit={(event) => {
                          event.preventDefault();
                          void draft(item, event.currentTarget);
                        }}
                      >
                        <label>
                          <span className="sr-only">Price</span>
                          <input
                            name="price"
                            type="number"
                            min="0.01"
                            step="0.01"
                            placeholder="Price"
                            required
                          />
                        </label>
                        <button
                          className="button button--small"
                          disabled={!shippingProfileId}
                        >
                          Create draft
                        </button>
                      </form>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!items.length && (
        <div className="empty-state">
          <PackagePlus />
          <h2>No sale inventory yet</h2>
          <div className="seller-quick-actions">
            <Link className="button" href="/sell/inventory/add">
              Add a card
            </Link>
            <Link
              className="button button--outline"
              href="/sell/inventory/add/accessory"
            >
              Add an accessory
            </Link>
          </div>
        </div>
      )}
      <p role="status">{message}</p>
    </>
  );
}

export function ListingsTable({
  offers,
}: {
  offers: Array<Record<string, any>>;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [selected, setSelected] = useState(() => new Set<string>());
  const [bulkAction, setBulkAction] = useState("publish");
  const [bulkPrice, setBulkPrice] = useState("");
  const [bulkPercentage, setBulkPercentage] = useState("5");
  const [view, setView] = useState<"table" | "cards">("table");
  function toggleSelected(id: string, checked: boolean) {
    const next = new Set(selected);
    checked ? next.add(id) : next.delete(id);
    setSelected(next);
  }
  function imageFor(offer: Record<string, any>) {
    return selectListingImage(
      offer.inventory?.photo_urls,
      offer.inventory?.image_url ?? offer.catalog_snapshot?.imageUrl,
    );
  }
  function itemName(offer: Record<string, any>) {
    return (
      offer.inventory?.card_name ??
      offer.catalog_snapshot?.cardName ??
      "Unnamed item"
    );
  }
  function itemDetail(offer: Record<string, any>) {
    const accessory = offer.inventory?.item_type === "ACCESSORY";
    const identity = accessory
      ? offer.inventory?.set_name
      : `${offer.inventory?.set_code?.toUpperCase() ?? "—"} #${offer.inventory?.collector_number ?? "—"}`;
    const condition = offer.inventory?.condition
      ?.replaceAll("_", " ")
      .toLowerCase();
    return [identity, condition].filter(Boolean).join(" · ");
  }
  function available(offer: Record<string, any>) {
    return Math.max(
      0,
      Number(offer.inventory?.total_quantity ?? 0) -
        Number(offer.inventory?.reserved_quantity ?? 0),
    );
  }
  async function action(id: string, value: "publish" | "pause" | "remove") {
    setBusy(id);
    setMessage("");
    try {
      await mutate(`/api/marketplace/offers/manage/${id}/${value}`, {});
      window.location.reload();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Listing update failed.",
      );
      setBusy(null);
    }
  }
  async function runBulk() {
    const chosen = offers.filter((offer) => selected.has(offer.id));
    if (!chosen.length) return setMessage("Select at least one listing.");
    setBusy("bulk");
    setMessage(`Updating ${chosen.length} listings…`);
    try {
      for (const offer of chosen) {
        if (
          ["price", "increase-percent", "decrease-percent"].includes(bulkAction)
        ) {
          const percentage = Number(bulkPercentage);
          const unitPriceMinor =
            bulkAction === "price"
              ? minor(bulkPrice)
              : Math.max(
                  1,
                  Math.round(
                    Number(offer.unit_price_minor) *
                      (1 +
                        (bulkAction === "increase-percent"
                          ? percentage
                          : -percentage) /
                          100),
                  ),
                );
          if (!Number.isInteger(unitPriceMinor) || unitPriceMinor < 1)
            throw new Error("Enter a valid price.");
          if (
            bulkAction !== "price" &&
            (!Number.isFinite(percentage) || percentage <= 0 || percentage > 50)
          )
            throw new Error("Enter a percentage from 0.01 to 50.");
          await mutate(
            `/api/marketplace/offers/manage/${offer.id}`,
            { unitPriceMinor, version: Number(offer.version) },
            "PATCH",
          );
        } else
          await mutate(
            `/api/marketplace/offers/manage/${offer.id}/${bulkAction}`,
            {},
          );
      }
      window.location.reload();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Bulk update failed.",
      );
      setBusy(null);
    }
  }
  return (
    <>
      <div className="bulk-toolbar">
        <label>
          <input
            type="checkbox"
            checked={offers.length > 0 && selected.size === offers.length}
            onChange={(event) =>
              setSelected(
                event.target.checked
                  ? new Set(offers.map((offer) => offer.id))
                  : new Set(),
              )
            }
          />{" "}
          Select all
        </label>
        <label>
          Bulk action
          <select
            value={bulkAction}
            onChange={(event) => setBulkAction(event.target.value)}
          >
            <option value="publish">Publish</option>
            <option value="pause">Pause</option>
            <option value="remove">Remove</option>
            <option value="price">Set exact price</option>
            <option value="increase-percent">Raise price by %</option>
            <option value="decrease-percent">Lower price by %</option>
          </select>
        </label>
        {bulkAction === "price" && (
          <label>
            USD price
            <input
              value={bulkPrice}
              onChange={(event) => setBulkPrice(event.target.value)}
              type="number"
              min="0.01"
              step="0.01"
            />
          </label>
        )}
        {["increase-percent", "decrease-percent"].includes(bulkAction) && (
          <label>
            Percentage
            <input
              value={bulkPercentage}
              onChange={(event) => setBulkPercentage(event.target.value)}
              type="number"
              min="0.01"
              max="50"
              step="0.01"
            />
          </label>
        )}
        <button
          className="button button--small"
          type="button"
          disabled={busy === "bulk"}
          onClick={runBulk}
        >
          Apply to {selected.size}
        </button>
        <div
          className="listing-view-toggle"
          role="group"
          aria-label="Listing view"
        >
          <button
            type="button"
            aria-pressed={view === "table"}
            onClick={() => setView("table")}
          >
            <List aria-hidden="true" /> Table
          </button>
          <button
            type="button"
            aria-pressed={view === "cards"}
            onClick={() => setView("cards")}
          >
            <Grid2X2 aria-hidden="true" /> Cards
          </button>
        </div>
      </div>
      {view === "table" && offers.length > 0 && (
        <div className="seller-table-wrap listing-table-wrap">
          <table className="seller-table listing-table">
            <thead>
              <tr>
                <th>
                  <span className="sr-only">Select</span>
                </th>
                <th>Item</th>
                <th>Status</th>
                <th>Price</th>
                <th>Available</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {offers.map((offer) => {
                const image = imageFor(offer);
                const name = itemName(offer);
                return (
                  <tr key={offer.id}>
                    <td className="listing-table__select">
                      <input
                        type="checkbox"
                        aria-label={`Select ${name}`}
                        checked={selected.has(offer.id)}
                        onChange={(event) =>
                          toggleSelected(offer.id, event.target.checked)
                        }
                      />
                    </td>
                    <td>
                      <div className="listing-table__item">
                        <span className="listing-thumbnail listing-thumbnail--small">
                          {image.src ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={image.src}
                              alt={`${name} card`}
                              loading="lazy"
                            />
                          ) : (
                            <ImageIcon aria-hidden="true" />
                          )}
                        </span>
                        <span>
                          <Link href={`/sell/listings/${offer.slug}`}>
                            <strong>{name}</strong>
                          </Link>
                          <small>{itemDetail(offer)}</small>
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className="listing-status">
                        {offer.status.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td>
                      <strong>
                        {money(Number(offer.unit_price_minor), offer.currency)}
                      </strong>
                    </td>
                    <td>{available(offer)}</td>
                    <td>
                      <div className="listing-actions">
                        {["DRAFT", "PAUSED", "SOLD_OUT"].includes(
                          offer.status,
                        ) && (
                          <button
                            className="button button--small"
                            onClick={() => action(offer.id, "publish")}
                            disabled={busy === offer.id}
                          >
                            <Play /> Publish
                          </button>
                        )}
                        {offer.status === "ACTIVE" && (
                          <button
                            className="button button--small button--outline"
                            onClick={() => action(offer.id, "pause")}
                            disabled={busy === offer.id}
                          >
                            <Pause /> Pause
                          </button>
                        )}
                        {offer.status !== "REMOVED" && (
                          <button
                            className="text-button"
                            onClick={() => action(offer.id, "remove")}
                            disabled={busy === offer.id}
                          >
                            <XCircle /> Remove
                          </button>
                        )}
                        <Link href={`/sell/listings/${offer.slug}`}>
                          Manage
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {view === "cards" && (
        <div className="listing-grid listing-grid--cards">
          {offers.map((offer) => {
            const accessory = offer.inventory?.item_type === "ACCESSORY";
            const image = imageFor(offer);
            const name = itemName(offer);
            return (
              <article className="listing-card" key={offer.id}>
                <label className="seller-consent">
                  <input
                    type="checkbox"
                    checked={selected.has(offer.id)}
                    onChange={(event) =>
                      toggleSelected(offer.id, event.target.checked)
                    }
                  />{" "}
                  Select listing
                </label>
                <span className="listing-thumbnail">
                  {image.src ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={image.src} alt={`${name} card`} loading="lazy" />
                  ) : (
                    <ImageIcon aria-hidden="true" />
                  )}
                </span>
                <div>
                  <p className="eyebrow">
                    {offer.status} · {accessory ? "Accessory" : "Card"}
                  </p>
                  <h2>{name}</h2>
                  <p>
                    {accessory
                      ? offer.inventory?.set_name
                      : `${offer.inventory?.set_code?.toUpperCase()} #${offer.inventory?.collector_number}`}{" "}
                    · {offer.inventory?.condition?.replaceAll("_", " ")}
                  </p>
                </div>
                <strong>
                  {money(Number(offer.unit_price_minor), offer.currency)}
                </strong>
                <p>
                  {Math.max(
                    0,
                    Number(offer.inventory?.total_quantity ?? 0) -
                      Number(offer.inventory?.reserved_quantity ?? 0),
                  )}{" "}
                  available
                </p>
                <div className="listing-actions">
                  {["DRAFT", "PAUSED", "SOLD_OUT"].includes(offer.status) && (
                    <button
                      className="button button--small"
                      onClick={() => action(offer.id, "publish")}
                      disabled={busy === offer.id}
                    >
                      <Play /> Publish
                    </button>
                  )}
                  {offer.status === "ACTIVE" && (
                    <button
                      className="button button--small button--outline"
                      onClick={() => action(offer.id, "pause")}
                      disabled={busy === offer.id}
                    >
                      <Pause /> Pause
                    </button>
                  )}
                  {offer.status !== "REMOVED" && (
                    <button
                      className="text-button"
                      onClick={() => action(offer.id, "remove")}
                      disabled={busy === offer.id}
                    >
                      <XCircle /> Remove
                    </button>
                  )}
                  <Link href={`/sell/listings/${offer.slug}`}>Manage</Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {!offers.length && (
        <div className="empty-state">
          <Store />
          <h2>No listings</h2>
          <p>Create a draft offer from your sale inventory.</p>
        </div>
      )}
      <p role="status">{message}</p>
    </>
  );
}

export type ImportSourceRow = {
  key: string;
  source: string;
  sourceReference: string;
  sourceItemReference: string;
  scryfallId: string;
  cardName: string;
  setCode?: string | null;
  quantity: number;
  finish?: string | null;
  condition?: string | null;
};
export function ImportWorkspace({
  rows,
  shippingProfileId,
}: {
  rows: ImportSourceRow[];
  shippingProfileId?: string;
}) {
  const shoppingList = useShoppingList();
  const [fileRows, setFileRows] = useState<ImportSourceRow[]>([]);
  const [fileMessage, setFileMessage] = useState("");
  const localRows: ImportSourceRow[] = shoppingList.items
    .filter((item) => item.gameSlug === "magic-the-gathering")
    .map((item) => ({
      key: `shopping:${item.printingId}:${item.finish}`,
      source: "SHOPPING_LIST",
      sourceReference: "browser-shopping-list",
      sourceItemReference: `${item.printingId}:${item.finish}`,
      scryfallId: item.printingId,
      cardName: item.cardName,
      setCode: item.setCode,
      quantity: item.quantity,
      finish: item.finish,
      condition: item.condition,
    }));
  const [selected, setSelected] = useState(() => new Set<string>());
  const [mode, setMode] = useState("ADD_INVENTORY");
  const [message, setMessage] = useState("");
  const visible = [...fileRows, ...rows, ...localRows].slice(0, 100);
  async function submit() {
    const chosen = visible.filter((row) => selected.has(row.key));
    if (!chosen.length) return setMessage("Select at least one row.");
    setMessage("Resolving exact printings and importing…");
    const result = await mutate("/api/marketplace/imports", {
      mode,
      rows: chosen.map((row) => ({
        importRowKey: row.key,
        itemType: "CARD",
        catalog: {
          itemType: "CARD",
          gameSlug: "magic-the-gathering",
          catalogProvider: "scryfall",
          providerPrintingId: row.scryfallId,
          cardName: row.cardName,
          cardSlug: row.cardName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
          setCode: row.setCode ?? "unknown",
          setName: row.setCode ?? "Unknown set",
          collectorNumber: "unknown",
          imageUrl: null,
        },
        finish: inventoryFinish(row.finish),
        language: "en",
        condition: inventoryCondition(row.condition),
        quantity: row.quantity,
        conditionNotes: null,
        provenance: row.source,
        sourceReference: row.sourceReference,
        sourceItemReference: row.sourceItemReference,
        photoUrls: [],
        ...(mode === "ADD_DRAFT_OFFERS"
          ? { unitPriceMinor: 100, currency: "USD", shippingProfileId }
          : {}),
      })),
    });
    setMessage(
      `Imported ${result.succeeded} rows; ${result.failed} need attention.`,
    );
  }
  return (
    <div className="import-workspace">
      <section className="file-import-panel">
        <div>
          <p className="eyebrow">File listing tool</p>
          <h2>Upload inventory CSV</h2>
          <p>
            Upload up to 100 exact Magic printings. TCGRec rechecks every
            Scryfall ID against the authoritative catalog before adding stock.
          </p>
        </div>
        <div>
          <label className="button button--outline button--small">
            Choose CSV
            <input
              className="sr-only"
              type="file"
              accept=".csv,text/csv"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                if (file.size > 1_000_000)
                  return setFileMessage("CSV files must be 1 MB or smaller.");
                const parsed = parseSellerInventoryCsv(
                  await file.text(),
                  file.name,
                );
                setFileRows(parsed.rows);
                setSelected(new Set(parsed.rows.map((row) => row.key)));
                setFileMessage(
                  parsed.rows.length
                    ? `Loaded ${parsed.rows.length} row${parsed.rows.length === 1 ? "" : "s"}.${parsed.issues.length ? ` ${parsed.issues.length} row warning${parsed.issues.length === 1 ? "" : "s"}.` : ""}`
                    : (parsed.issues[0] ?? "No inventory rows found."),
                );
              }}
            />
          </label>
          <a
            className="text-button"
            href="/seller-inventory-template.csv"
            download
          >
            Download CSV template
          </a>
        </div>
        <p className="form-note">
          Required columns: scryfall_id and card_name. Optional: set_code,
          quantity, finish, condition.
        </p>
        <p role="status">{fileMessage}</p>
      </section>
      <div className="bulk-toolbar">
        <label>
          <input
            type="checkbox"
            checked={selected.size === visible.length && visible.length > 0}
            onChange={(event) =>
              setSelected(
                event.target.checked
                  ? new Set(visible.map((row) => row.key))
                  : new Set(),
              )
            }
          />{" "}
          Select all
        </label>
        <label>
          Action
          <select
            value={mode}
            onChange={(event) => setMode(event.target.value)}
          >
            <option value="ADD_INVENTORY">Add to inventory</option>
            <option value="ADD_DRAFT_OFFERS">
              Add and create $1 draft offers
            </option>
            <option value="UPDATE_EXISTING">Update existing</option>
          </select>
        </label>
        <button className="button button--small" onClick={submit}>
          Import selected
        </button>
      </div>
      <div className="import-rows">
        {visible.map((row) => (
          <label key={row.key}>
            <input
              type="checkbox"
              checked={selected.has(row.key)}
              onChange={(event) => {
                const next = new Set(selected);
                event.target.checked ? next.add(row.key) : next.delete(row.key);
                setSelected(next);
              }}
            />
            <span>
              <strong>{row.cardName}</strong>
              <small>
                {row.source.replaceAll("_", " ")} ·{" "}
                {row.setCode?.toUpperCase() ?? "printing resolves on import"} ·{" "}
                {row.quantity}×
              </small>
            </span>
          </label>
        ))}
      </div>
      {!visible.length && (
        <div className="empty-state">
          <p>
            No owned collection, list, shopping-list, or uploaded CSV rows are
            available to import.
          </p>
        </div>
      )}
      <p role="status">{message}</p>
    </div>
  );
}

function MarketplaceCaseThread({
  caseItem,
  onReply,
}: {
  caseItem: Record<string, any>;
  onReply: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const messages = Array.isArray(caseItem.messages) ? caseItem.messages : [];
  const closed = ["RESOLVED", "CLOSED"].includes(String(caseItem.status));
  return (
    <section className="marketplace-case">
      <header>
        <span>
          <MessageSquare size={17} />
          <strong>{caseItem.case_number}</strong>
        </span>
        <b>{String(caseItem.status).replaceAll("_", " ")}</b>
      </header>
      <h3>{caseItem.subject}</h3>
      <small>{String(caseItem.category).replaceAll("_", " ")}</small>
      <div className="marketplace-case__messages">
        {messages.map((entry: Record<string, any>) => (
          <article
            key={entry.id}
            className={`marketplace-case__message marketplace-case__message--${String(entry.author_type).toLowerCase()}`}
          >
            <strong>
              {entry.author_type === "MODERATOR"
                ? "TCGRec support"
                : String(entry.author_type).toLowerCase()}
            </strong>
            <p>{entry.body}</p>
            <time>{new Date(entry.created_at).toLocaleString()}</time>
          </article>
        ))}
      </div>
      {caseItem.resolution && (
        <p className="marketplace-case__resolution">
          <strong>Resolution:</strong> {caseItem.resolution}
        </p>
      )}
      {!closed && (
        <form className="marketplace-case__reply" onSubmit={onReply}>
          <input type="hidden" name="caseId" value={caseItem.id} />
          <label>
            Reply to this case
            <textarea name="message" minLength={2} maxLength={4000} required />
          </label>
          <button className="button button--small">Send reply</button>
        </form>
      )}
    </section>
  );
}

export function SellerOrders({
  orders,
  cases = [],
  defaultShipFromAddress = {},
}: {
  orders: Array<Record<string, any>>;
  cases?: Array<Record<string, any>>;
  defaultShipFromAddress?: Record<string, any>;
}) {
  const [message, setMessage] = useState("");
  const [quotes, setQuotes] = useState<
    Record<string, { shipmentId: string; rates: Array<Record<string, any>> }>
  >({});
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  async function ship(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await mutate("/api/marketplace/orders/fulfill", {
        sellerOrderNumber: form.get("orderNumber"),
        carrier: form.get("carrier"),
        trackingNumber: form.get("tracking"),
      });
      window.location.reload();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not record shipment.",
      );
    }
  }
  async function replyToCase(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const caseId = String(form.get("caseId"));
    try {
      await mutate(
        `/api/marketplace/cases/${encodeURIComponent(caseId)}/messages`,
        {
          caseId,
          message: form.get("message"),
        },
      );
      setMessage("Case reply sent to the buyer and support team.");
      window.location.reload();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not send the case reply.",
      );
    }
  }
  async function quoteLabel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const orderId = String(form.get("sellerOrderId"));
    setBusyOrderId(orderId);
    setMessage("");
    try {
      const result = await mutate("/api/marketplace/seller-tools", {
        action: "shipping.rates",
        input: {
          sellerOrderNumber: form.get("orderNumber"),
          fromAddress: {
            name: form.get("originName"),
            company: form.get("originCompany") || undefined,
            street1: form.get("originStreet1"),
            street2: form.get("originStreet2") || undefined,
            city: form.get("originCity"),
            state: form.get("originState"),
            zip: form.get("originZip"),
            country: form.get("originCountry"),
            phone: form.get("originPhone") || undefined,
            email: form.get("originEmail") || undefined,
          },
          parcel: {
            length: Number(form.get("length")),
            width: Number(form.get("width")),
            height: Number(form.get("height")),
            weight: Number(form.get("weight")),
          },
        },
      });
      setQuotes((current) => ({
        ...current,
        [orderId]: result as {
          shipmentId: string;
          rates: Array<Record<string, any>>;
        },
      }));
      setMessage("Live carrier rates are ready. Choose one to buy postage.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not retrieve rates.",
      );
    } finally {
      setBusyOrderId(null);
    }
  }
  async function purchaseLabel(
    order: Record<string, any>,
    shipmentId: string,
    rateId: string,
  ) {
    setBusyOrderId(order.id);
    setMessage("");
    try {
      const result = await mutate("/api/marketplace/seller-tools", {
        action: "shipping.purchase",
        input: {
          sellerOrderNumber: order.order_number,
          shipmentId,
          rateId,
        },
      });
      setMessage("Postage purchased. Your printable label is opening now.");
      if (result.label?.labelUrl)
        window.open(result.label.labelUrl, "_blank", "noopener,noreferrer");
      window.setTimeout(() => window.location.reload(), 500);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not purchase postage.",
      );
    } finally {
      setBusyOrderId(null);
    }
  }
  async function uploadPackingVideo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const sellerOrderId = String(form.get("sellerOrderId"));
    setBusyOrderId(sellerOrderId);
    setMessage("");
    try {
      const response = await fetch(
        `/api/marketplace/orders/packing-video?sellerOrderId=${encodeURIComponent(sellerOrderId)}`,
        {
          method: "POST",
          headers: { "x-idempotency-key": key() },
          body: form,
        },
      );
      const result = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new Error(result.error ?? "Could not save the packing video.");
      setMessage("Packing video saved as order evidence.");
      window.location.reload();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not save the packing video.",
      );
    } finally {
      setBusyOrderId(null);
    }
  }
  async function updatePackingSharing(
    sellerOrderId: string,
    shareWithBuyer: boolean,
  ) {
    setBusyOrderId(sellerOrderId);
    setMessage("");
    try {
      await mutate(
        "/api/marketplace/orders/packing-video",
        {
          sellerOrderId,
          shareWithBuyer,
        },
        "PATCH",
      );
      setMessage(
        shareWithBuyer
          ? "The buyer can now watch the packing video."
          : "The packing video is now private evidence.",
      );
      window.location.reload();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not update sharing.",
      );
    } finally {
      setBusyOrderId(null);
    }
  }
  return (
    <>
      <div className="order-stack">
        {orders.map((order) => {
          const address = objectRecord(
            order.marketplaceOrder?.shipping_address,
          );
          const lines = Array.isArray(order.lines) ? order.lines : [];
          const orderCases = cases.filter(
            (caseItem) => caseItem.seller_order_id === order.id,
          );
          const shippingLabel = objectRecord(order.shipping_label);
          const packingVideo = objectRecord(order.packingVideo);
          const quote = quotes[order.id];
          return (
            <article className="seller-order" key={order.id}>
              <header>
                <div>
                  <p className="eyebrow">{order.state}</p>
                  <h2>Order {order.order_number}</h2>
                </div>
                <strong>
                  {money(
                    Number(order.total_minor),
                    order.marketplaceOrder?.currency ?? "USD",
                  )}
                </strong>
              </header>
              <p>
                {order.marketplaceOrder?.email} · placed{" "}
                {new Date(order.created_at).toLocaleDateString()} ·{" "}
                {order.shipping_service}
              </p>
              {Number(order.discount_minor ?? 0) > 0 && (
                <p className="coupon-applied">
                  Coupon {order.coupon_code} · −
                  {money(
                    Number(order.discount_minor),
                    order.marketplaceOrder?.currency ?? "USD",
                  )}
                </p>
              )}
              {lines.length > 0 && (
                <section className="seller-order__pick-list">
                  <h3>Pick and verify</h3>
                  <ul>
                    {lines.map((line: Record<string, any>) => {
                      const catalog = objectRecord(line.catalog_snapshot);
                      const accessory = catalog.itemType === "ACCESSORY";
                      return (
                        <li key={line.id}>
                          <span>
                            <strong>
                              {catalog.cardName ?? "Item"} × {line.quantity}
                            </strong>
                            <small>
                              {accessory
                                ? catalog.setName
                                : `${catalog.setName ?? catalog.setCode?.toUpperCase()} #${catalog.collectorNumber} · ${String(line.finish).replaceAll("_", " ")} · ${String(line.language).toUpperCase()}`}{" "}
                              · {String(line.condition).replaceAll("_", " ")}
                            </small>
                          </span>
                          <b>
                            {money(
                              Number(line.line_total_minor),
                              order.marketplaceOrder?.currency ?? "USD",
                            )}
                          </b>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}
              {address.address1 && (
                <address className="seller-order__address">
                  <strong>Ship to</strong>
                  <span>
                    {address.firstName} {address.lastName}
                  </span>
                  <span>{address.address1}</span>
                  {address.address2 && <span>{address.address2}</span>}
                  <span>
                    {address.city}, {address.region} {address.postalCode}
                  </span>
                  <span>{address.countryCode}</span>
                </address>
              )}
              {order.tracking_number && (
                <p className="seller-order__tracking">
                  <Truck size={16} /> {order.carrier}:{" "}
                  <strong>{order.tracking_number}</strong>
                </p>
              )}
              {shippingLabel.labelUrl && (
                <p className="seller-order__label">
                  <a
                    className="button button--outline button--small"
                    href={shippingLabel.labelUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Print shipping label
                  </a>
                  <small>
                    {shippingLabel.service} ·{" "}
                    {money(
                      Number(shippingLabel.amountMinor ?? 0),
                      shippingLabel.currency ?? "USD",
                    )}
                  </small>
                </p>
              )}
              {orderCases.map((caseItem) => (
                <MarketplaceCaseThread
                  key={caseItem.id}
                  caseItem={caseItem}
                  onReply={replyToCase}
                />
              ))}
              {["PAID", "PROCESSING"].includes(order.state) && (
                <div className="seller-shipping-tools">
                  <details open>
                    <summary>Buy and print a shipping label</summary>
                    <p>
                      Compare discounted carrier rates through TCGRec. No
                      personal USPS, UPS, or FedEx account is needed. Your saved
                      seller address is prefilled below; edits apply only to
                      this label.
                    </p>
                    <form onSubmit={quoteLabel}>
                      <input
                        type="hidden"
                        name="sellerOrderId"
                        value={order.id}
                      />
                      <input
                        type="hidden"
                        name="orderNumber"
                        value={order.order_number}
                      />
                      <input
                        type="hidden"
                        name="originEmail"
                        value={defaultShipFromAddress.email ?? ""}
                      />
                      <fieldset>
                        <legend>Return address</legend>
                        <label>
                          Full name
                          <input
                            name="originName"
                            defaultValue={defaultShipFromAddress.name ?? ""}
                            required
                          />
                        </label>
                        <label>
                          Company (optional)
                          <input
                            name="originCompany"
                            defaultValue={defaultShipFromAddress.company ?? ""}
                          />
                        </label>
                        <label>
                          Street address
                          <input
                            name="originStreet1"
                            defaultValue={defaultShipFromAddress.street1 ?? ""}
                            required
                          />
                        </label>
                        <label>
                          Unit (optional)
                          <input
                            name="originStreet2"
                            defaultValue={defaultShipFromAddress.street2 ?? ""}
                          />
                        </label>
                        <label>
                          City
                          <input
                            name="originCity"
                            defaultValue={defaultShipFromAddress.city ?? ""}
                            required
                          />
                        </label>
                        <label>
                          State / province
                          <input
                            name="originState"
                            defaultValue={defaultShipFromAddress.state ?? ""}
                            required
                          />
                        </label>
                        <label>
                          Postal code
                          <input
                            name="originZip"
                            defaultValue={defaultShipFromAddress.zip ?? ""}
                            required
                          />
                        </label>
                        <label>
                          Country
                          <input
                            name="originCountry"
                            defaultValue={
                              defaultShipFromAddress.country ?? "US"
                            }
                            maxLength={2}
                            required
                          />
                        </label>
                        <label>
                          Phone (optional)
                          <input
                            name="originPhone"
                            type="tel"
                            defaultValue={defaultShipFromAddress.phone ?? ""}
                          />
                        </label>
                      </fieldset>
                      <fieldset>
                        <legend>Package size (inches and ounces)</legend>
                        <label>
                          Length
                          <input
                            name="length"
                            type="number"
                            min="0.1"
                            step="0.1"
                            defaultValue="10"
                            required
                          />
                        </label>
                        <label>
                          Width
                          <input
                            name="width"
                            type="number"
                            min="0.1"
                            step="0.1"
                            defaultValue="7"
                            required
                          />
                        </label>
                        <label>
                          Height
                          <input
                            name="height"
                            type="number"
                            min="0.1"
                            step="0.1"
                            defaultValue="1"
                            required
                          />
                        </label>
                        <label>
                          Weight
                          <input
                            name="weight"
                            type="number"
                            min="0.1"
                            step="0.1"
                            defaultValue="4"
                            required
                          />
                        </label>
                      </fieldset>
                      <button
                        className="button button--small"
                        disabled={busyOrderId === order.id}
                      >
                        <Truck />{" "}
                        {busyOrderId === order.id
                          ? "Checking rates…"
                          : "Compare live rates"}
                      </button>
                    </form>
                    {quote?.rates?.length > 0 && (
                      <div className="seller-shipping-rates">
                        {quote.rates.map((rate) => (
                          <button
                            type="button"
                            key={rate.id}
                            disabled={busyOrderId === order.id}
                            onClick={() =>
                              void purchaseLabel(
                                order,
                                quote.shipmentId,
                                rate.id,
                              )
                            }
                          >
                            <strong>
                              {rate.carrier} {rate.service}
                            </strong>
                            <span>
                              {money(rate.amountMinor, rate.currency)}
                              {rate.etaDays ? ` · ${rate.etaDays} days` : ""}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </details>
                  <details>
                    <summary>Already have tracking?</summary>
                    <form onSubmit={ship}>
                      <input
                        type="hidden"
                        name="orderNumber"
                        value={order.order_number}
                      />
                      <label>
                        Carrier
                        <input name="carrier" required />
                      </label>
                      <label>
                        Tracking number
                        <input name="tracking" required />
                      </label>
                      <button className="button button--outline button--small">
                        <Truck /> Mark shipped
                      </button>
                    </form>
                  </details>
                </div>
              )}
              {packingVideo.id ? (
                <div className="seller-packing-video seller-packing-video--saved">
                  <Video size={18} aria-hidden="true" />
                  <span>
                    <strong>Packing evidence saved</strong>
                    <small>
                      {packingVideo.share_with_buyer
                        ? "Shared with the buyer"
                        : "Private to you and TCGRec support"}
                    </small>
                  </span>
                  <a href={packingVideo.url} target="_blank" rel="noreferrer">
                    Watch
                  </a>
                  <button
                    type="button"
                    className="button button--outline button--small"
                    disabled={busyOrderId === order.id}
                    onClick={() =>
                      void updatePackingSharing(
                        order.id,
                        !packingVideo.share_with_buyer,
                      )
                    }
                  >
                    {packingVideo.share_with_buyer
                      ? "Make private"
                      : "Share with buyer"}
                  </button>
                </div>
              ) : (
                !["CANCELLED", "REFUNDED"].includes(order.state) && (
                  <form
                    className="seller-packing-video"
                    onSubmit={uploadPackingVideo}
                  >
                    <input
                      type="hidden"
                      name="sellerOrderId"
                      value={order.id}
                    />
                    <div>
                      <Video size={18} aria-hidden="true" />
                      <span>
                        <strong>Add a packing video</strong>
                        <small>
                          Capture the verified items, protection, sealed
                          package, and label in one take. The original is
                          retained as order evidence.
                        </small>
                      </span>
                    </div>
                    <label>
                      <span className="sr-only">Choose packing video</span>
                      <input
                        type="file"
                        name="video"
                        accept="video/mp4,video/webm,video/quicktime,video/x-m4v,.m4v"
                        capture="environment"
                        required
                      />
                    </label>
                    <label className="check-row">
                      <input type="checkbox" name="shareWithBuyer" /> Share this
                      video with the customer
                    </label>
                    <button
                      className="button button--small"
                      disabled={busyOrderId === order.id}
                    >
                      <Upload size={16} aria-hidden="true" />{" "}
                      {busyOrderId === order.id
                        ? "Uploading…"
                        : "Save packing video"}
                    </button>
                  </form>
                )
              )}
            </article>
          );
        })}
      </div>
      {!orders.length && (
        <div className="empty-state">
          <CheckCircle2 />
          <h2>No seller orders yet</h2>
        </div>
      )}
      <p role="status">{message}</p>
    </>
  );
}

export function BuyerMarketplaceOrders({
  orders,
  cases = [],
}: {
  orders: Array<Record<string, any>>;
  cases?: Array<Record<string, any>>;
}) {
  const [message, setMessage] = useState("");
  const [uploadingOrderId, setUploadingOrderId] = useState<string | null>(null);
  async function requestHelp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setMessage("");
    try {
      const result = await mutate("/api/marketplace/orders/request", {
        orderId: form.get("orderId"),
        requestType: form.get("requestType"),
        reason: form.get("reason"),
      });
      setMessage(`Request received: ${result.status}.`);
      window.location.reload();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not submit the order request.",
      );
    }
  }
  async function leaveFeedback(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setMessage("");
    try {
      await mutate("/api/marketplace/orders/feedback", {
        sellerOrderId: form.get("sellerOrderId"),
        rating: Number(form.get("rating")),
        comment: form.get("comment"),
        itemAsDescribed: form.get("itemAsDescribed") === "yes",
        confirmsReceipt: form.get("confirmsReceipt") === "on",
      });
      setMessage("Feedback published. Thank you for helping other buyers.");
      window.location.reload();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not publish feedback.",
      );
    }
  }
  async function uploadUnpackingVideo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const sellerOrderId = String(form.get("sellerOrderId"));
    setMessage("");
    setUploadingOrderId(sellerOrderId);
    try {
      const response = await fetch(
        `/api/marketplace/orders/unpacking-video?sellerOrderId=${encodeURIComponent(sellerOrderId)}`,
        {
          method: "POST",
          headers: { "x-idempotency-key": key() },
          body: form,
        },
      );
      const data = (await response.json().catch(() => ({}))) as Record<
        string,
        any
      >;
      if (!response.ok)
        throw new Error(String(data.error ?? "Could not upload the video."));
      setMessage("Your unpacking video is attached to this seller order.");
      window.location.reload();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not upload the video.",
      );
    } finally {
      setUploadingOrderId(null);
    }
  }
  async function openCase(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setMessage("");
    try {
      const result = await mutate("/api/marketplace/cases", {
        sellerOrderId: form.get("sellerOrderId"),
        category: form.get("category"),
        subject: form.get("subject"),
        message: form.get("caseMessage"),
      });
      setMessage(
        `Case ${result.case?.case_number ?? "opened"} is ready for review.`,
      );
      window.location.reload();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not open the case.",
      );
    }
  }
  async function replyToCase(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const caseId = String(form.get("caseId"));
    setMessage("");
    try {
      await mutate(
        `/api/marketplace/cases/${encodeURIComponent(caseId)}/messages`,
        {
          caseId,
          message: form.get("message"),
        },
      );
      setMessage("Your case reply was sent.");
      window.location.reload();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not send the case reply.",
      );
    }
  }
  return (
    <>
      <div className="order-stack">
        {orders.map((order) => {
          const sellerOrders = Array.isArray(order.sellerOrders)
            ? order.sellerOrders
            : [];
          return (
            <article className="seller-order buyer-order" key={order.id}>
              <header>
                <div>
                  <p className="eyebrow">
                    {String(order.status).replaceAll("_", " ")}
                  </p>
                  <h2>Order {order.order_number}</h2>
                </div>
                <strong>
                  {money(Number(order.total_minor), order.currency)}
                </strong>
              </header>
              <p>
                Placed {new Date(order.created_at).toLocaleDateString()} ·
                shipping {money(Number(order.shipping_minor), order.currency)}
              </p>
              {Number(order.discount_minor ?? 0) > 0 && (
                <p className="coupon-applied">
                  Coupon {order.coupon_code} · −
                  {money(Number(order.discount_minor), order.currency)}
                </p>
              )}
              {sellerOrders.map((sellerOrder: Record<string, any>) => {
                const feedbackStatus = sellerFeedbackStatus(
                  sellerOrder.state,
                  Boolean(sellerOrder.feedback),
                );
                const eligible = feedbackStatus === "available";
                const lines = Array.isArray(sellerOrder.lines)
                  ? sellerOrder.lines
                  : [];
                const orderCases = cases.filter(
                  (caseItem) => caseItem.seller_order_id === sellerOrder.id,
                );
                const hasActiveCase = orderCases.some(
                  (caseItem) =>
                    !["RESOLVED", "CLOSED"].includes(String(caseItem.status)),
                );
                const deliverySteps = buyerOrderProgress(sellerOrder.state);
                return (
                  <section className="buyer-order__seller" key={sellerOrder.id}>
                    <header>
                      <div>
                        <strong>
                          {sellerOrder.seller?.displayName ??
                            "Marketplace seller"}
                        </strong>
                        <small>
                          {String(sellerOrder.state).replaceAll("_", " ")} ·{" "}
                          {sellerOrder.shipping_service}
                        </small>
                      </div>
                      {sellerOrder.seller?.slug && (
                        <Link href={`/shop/sellers/${sellerOrder.seller.slug}`}>
                          Seller profile
                        </Link>
                      )}
                    </header>
                    {deliverySteps && (
                      <ol
                        className="buyer-delivery-progress"
                        aria-label="Delivery progress"
                      >
                        {deliverySteps.map((step) => (
                          <li
                            key={step.label}
                            className={`buyer-delivery-progress__${step.status}`}
                            aria-current={
                              step.status === "current" ? "step" : undefined
                            }
                          >
                            <span aria-hidden="true" />
                            {step.label}
                          </li>
                        ))}
                      </ol>
                    )}
                    {lines.length > 0 && (
                      <ul>
                        {lines.map((line: Record<string, any>) => {
                          const catalog = objectRecord(line.catalog_snapshot);
                          return (
                            <li key={line.id}>
                              {catalog.cardName ?? "Item"} × {line.quantity}
                              <small>
                                {String(line.condition).replaceAll("_", " ")}
                                {catalog.itemType === "ACCESSORY"
                                  ? ` · ${catalog.setName}`
                                  : ` · ${String(line.finish).replaceAll("_", " ")}`}
                              </small>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                    {sellerOrder.tracking_number && (
                      <p className="seller-order__tracking">
                        <Truck size={16} /> {sellerOrder.carrier}:{" "}
                        <strong>{sellerOrder.tracking_number}</strong>
                      </p>
                    )}
                    {sellerOrder.packingVideo && (
                      <div className="buyer-unpacking-video buyer-unpacking-video--saved">
                        <Video size={18} aria-hidden="true" />
                        <span>
                          <strong>Seller packing video</strong>
                          <small>
                            Shared by the seller so you can see how this order
                            was verified and packed.
                          </small>
                        </span>
                        <a
                          href={sellerOrder.packingVideo.url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Watch video
                        </a>
                      </div>
                    )}
                    {sellerOrder.unpackingVideo ? (
                      <div className="buyer-unpacking-video buyer-unpacking-video--saved">
                        <Video size={18} aria-hidden="true" />
                        <span>
                          <strong>Unpacking video attached</strong>
                          <small>
                            Added{" "}
                            {new Date(
                              sellerOrder.unpackingVideo.created_at,
                            ).toLocaleDateString()}
                          </small>
                        </span>
                        <a
                          href={sellerOrder.unpackingVideo.url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Watch video
                        </a>
                      </div>
                    ) : sellerOrder.shipped_at &&
                      ["SHIPPED", "DELIVERED", "DISPUTED"].includes(
                        String(sellerOrder.state),
                      ) ? (
                      <form
                        className="buyer-unpacking-video"
                        onSubmit={uploadUnpackingVideo}
                      >
                        <input
                          type="hidden"
                          name="sellerOrderId"
                          value={sellerOrder.id}
                        />
                        <div>
                          <Video size={18} aria-hidden="true" />
                          <span>
                            <strong>Add an unpacking video</strong>
                            <small>
                              Record before opening the package so its seal,
                              packing, and contents are captured in one take.
                            </small>
                          </span>
                        </div>
                        <label>
                          <span className="sr-only">
                            Choose unpacking video
                          </span>
                          <input
                            type="file"
                            name="video"
                            accept="video/mp4,video/webm,video/quicktime,video/x-m4v,.m4v"
                            capture="environment"
                            required
                          />
                        </label>
                        <button
                          className="button button--small"
                          disabled={uploadingOrderId === sellerOrder.id}
                        >
                          <Upload size={16} aria-hidden="true" />
                          {uploadingOrderId === sellerOrder.id
                            ? "Uploading…"
                            : "Upload video"}
                        </button>
                        <small>
                          MP4, WebM, MOV, or M4V · 100 MB maximum. Do not record
                          payment details or private documents.
                        </small>
                      </form>
                    ) : null}
                    {sellerOrder.feedback ? (
                      <div className="buyer-feedback-published">
                        <Star size={17} />
                        <span>
                          <strong>
                            {sellerOrder.feedback.rating}/5 feedback published
                          </strong>
                          <small>{sellerOrder.feedback.comment}</small>
                        </span>
                      </div>
                    ) : eligible ? (
                      <form
                        className="seller-feedback-form"
                        onSubmit={leaveFeedback}
                      >
                        <input
                          type="hidden"
                          name="sellerOrderId"
                          value={sellerOrder.id}
                        />
                        <h3>Confirm delivery and rate this seller</h3>
                        <label>
                          Rating
                          <select name="rating" defaultValue="5" required>
                            <option value="5">5 — Excellent</option>
                            <option value="4">4 — Good</option>
                            <option value="3">3 — Acceptable</option>
                            <option value="2">2 — Poor</option>
                            <option value="1">1 — Very poor</option>
                          </select>
                        </label>
                        <label>
                          Were the items as described?
                          <select
                            name="itemAsDescribed"
                            defaultValue="yes"
                            required
                          >
                            <option value="yes">Yes</option>
                            <option value="no">No</option>
                          </select>
                        </label>
                        <label className="seller-feedback-form__comment">
                          Public feedback
                          <textarea
                            name="comment"
                            minLength={10}
                            maxLength={1000}
                            required
                            placeholder="Describe the item condition, packing, and delivery experience."
                          />
                        </label>
                        <label className="seller-feedback-form__confirm">
                          <input
                            type="checkbox"
                            name="confirmsReceipt"
                            required
                          />{" "}
                          I confirm that I received this order.
                        </label>
                        <button className="button button--small">
                          Publish verified feedback
                        </button>
                      </form>
                    ) : feedbackStatus === "waiting" ? (
                      <p className="form-note">
                        Feedback opens after the seller records shipment.
                      </p>
                    ) : null}
                    {orderCases.map((caseItem) => (
                      <MarketplaceCaseThread
                        key={caseItem.id}
                        caseItem={caseItem}
                        onReply={replyToCase}
                      />
                    ))}
                    {!hasActiveCase &&
                      !["CANCELLED", "REFUNDED"].includes(
                        String(sellerOrder.state),
                      ) && (
                        <details className="marketplace-case-open">
                          <summary>Open a case about this seller order</summary>
                          <form onSubmit={openCase}>
                            <input
                              type="hidden"
                              name="sellerOrderId"
                              value={sellerOrder.id}
                            />
                            <label>
                              Issue type
                              <select
                                name="category"
                                defaultValue="ITEM_NOT_RECEIVED"
                              >
                                <option value="ITEM_NOT_RECEIVED">
                                  Item not received
                                </option>
                                <option value="ITEM_NOT_AS_DESCRIBED">
                                  Item not as described
                                </option>
                                <option value="DAMAGED_ITEM">
                                  Damaged item
                                </option>
                                <option value="COUNTERFEIT_CONCERN">
                                  Counterfeit concern
                                </option>
                                <option value="CANCELLATION">
                                  Cancellation
                                </option>
                                <option value="REFUND">Refund</option>
                                <option value="PAYMENT_OR_SCAM_CONCERN">
                                  Payment or scam concern
                                </option>
                                <option value="OTHER">Other</option>
                              </select>
                            </label>
                            <label>
                              Subject
                              <input
                                name="subject"
                                minLength={5}
                                maxLength={160}
                                required
                              />
                            </label>
                            <label className="marketplace-case-open__message">
                              What happened?
                              <textarea
                                name="caseMessage"
                                minLength={20}
                                maxLength={4000}
                                required
                              />
                            </label>
                            <button className="button button--small">
                              Open case
                            </button>
                          </form>
                        </details>
                      )}
                  </section>
                );
              })}
              {["PLACED", "PROCESSING", "SHIPPED", "DELIVERED"].includes(
                order.status,
              ) && (
                <form className="buyer-order__help" onSubmit={requestHelp}>
                  <input type="hidden" name="orderId" value={order.id} />
                  <label>
                    Order help
                    <select name="requestType">
                      <option value="REFUND">Refund review</option>
                      {["PLACED", "PROCESSING"].includes(order.status) && (
                        <option value="CANCELLATION">Cancellation</option>
                      )}
                    </select>
                  </label>
                  <label>
                    Reason
                    <input
                      name="reason"
                      minLength={10}
                      maxLength={2000}
                      required
                    />
                  </label>
                  <button className="button button--small">
                    Submit request
                  </button>
                </form>
              )}
            </article>
          );
        })}
      </div>
      {!orders.length && (
        <div className="empty-state">
          <ShoppingBag />
          <h2>No marketplace orders yet</h2>
          <Link className="button" href="/shop">
            Browse Shop
          </Link>
        </div>
      )}
      <p role="status">{message}</p>
    </>
  );
}
