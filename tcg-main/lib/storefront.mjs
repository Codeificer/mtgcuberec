// Pure, browser-safe helpers for the TCGRec gear storefront (cart + checkout).
// Prices from Medusa v2 are already in major units (9.99 = $9.99): never divide by 100.

export const CART_COOKIE = "tcgrec_cart";
export const ORDER_COOKIE = "tcgrec_order";
export const MAX_LINE_QUANTITY = 10;
export const CART_CHANGED_EVENT = "tcgrec:cart-changed";

const CART_COOKIE_DAYS = 30;
const ORDER_COOKIE_DAYS = 1;

const ID_PATTERNS = {
  cart: /^cart_[A-Za-z0-9]{10,64}$/,
  line: /^cali_[A-Za-z0-9]{10,64}$/,
  variant: /^variant_[A-Za-z0-9]{10,64}$/,
  shippingOption: /^so_[A-Za-z0-9]{10,64}$/,
  order: /^(?:order|mord)_[A-Za-z0-9]{10,64}$/,
  marketplaceCart: /^mcart_[A-Za-z0-9_-]{16,80}$/,
  marketplaceLine: /^mcli_[A-Za-z0-9]{10,64}$/,
  offer: /^coff_[A-Za-z0-9]{10,64}$/,
  seller: /^msel_[A-Za-z0-9]{10,64}$/,
};

export function isStoreId(kind, value) {
  const pattern = ID_PATTERNS[kind];
  return Boolean(pattern) && typeof value === "string" && pattern.test(value);
}

export function formatMoney(amount, currency = "usd") {
  const value = Number(amount);
  if (amount === null || amount === undefined || !Number.isFinite(value)) return "—";
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: String(currency).toUpperCase(),
    }).format(value);
  } catch {
    return `$${value.toFixed(2)}`;
  }
}

/** Coerces any input to an integer between 1 and `max` (for UI controls). */
export function clampQuantity(value, max = MAX_LINE_QUANTITY) {
  const parsed = Math.floor(Number(value));
  if (!Number.isFinite(parsed)) return 1;
  return Math.min(Math.max(parsed, 1), max);
}

/** Strict quantity parsing for API input. Returns null when invalid. */
export function parseQuantity(value, max = MAX_LINE_QUANTITY) {
  if (typeof value !== "number" || !Number.isInteger(value)) return null;
  return value >= 1 && value <= max ? value : null;
}

export function cartCookieOptions(production = false) {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: Boolean(production),
    path: "/",
    maxAge: CART_COOKIE_DAYS * 24 * 60 * 60,
  };
}

export function orderCookieOptions(production = false) {
  return { ...cartCookieOptions(production), maxAge: ORDER_COOKIE_DAYS * 24 * 60 * 60 };
}

/**
 * CSRF guard for cookie-authenticated mutations. Browsers always send Origin on
 * cross-site and same-site POST/PATCH/DELETE fetches, so a missing Origin is only
 * accepted when Fetch Metadata proves the request is same-origin.
 */
export function isSameOrigin({ origin, host, forwardedHost, secFetchSite } = {}) {
  const expected = (forwardedHost || host || "").split(",")[0].trim().toLowerCase();
  if (!expected) return false;
  if (origin) {
    try {
      return new URL(origin).host.toLowerCase() === expected;
    } catch {
      return false;
    }
  }
  return secFetchSite === "same-origin";
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const US_STATES = new Set(
  "AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY AS GU MP PR VI".split(
    " ",
  ),
);
export const US_STATE_CODES = [...US_STATES];

function text(value, max = 200) {
  if (typeof value !== "string") return "";
  return value.replace(/[\r\n\t]+/g, " ").trim().slice(0, max);
}

export function validateCheckoutPayload(value, options = {}) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ok: false, error: "Enter your contact and shipping details." };
  }

  if (text(value.website)) return { ok: false, error: "Could not place this order." };

  const email = text(value.email, 254).toLowerCase();
  const firstName = text(value.firstName, 60);
  const lastName = text(value.lastName, 60);
  const address1 = text(value.address1, 120);
  const address2 = text(value.address2, 120);
  const city = text(value.city, 80);
  const province = text(value.province, 2).toUpperCase();
  const postalCode = text(value.postalCode, 10);
  const phone = text(value.phone, 30);
  const shippingOptionId = typeof value.shippingOptionId === "string" ? value.shippingOptionId : "";

  if (!emailPattern.test(email)) return { ok: false, field: "email", error: "Enter a valid email address." };
  if (firstName.length < 1) return { ok: false, field: "firstName", error: "Enter your first name." };
  if (lastName.length < 1) return { ok: false, field: "lastName", error: "Enter your last name." };
  if (address1.length < 3) return { ok: false, field: "address1", error: "Enter your street address." };
  if (city.length < 2) return { ok: false, field: "city", error: "Enter your city." };
  if (!US_STATES.has(province)) {
    return { ok: false, field: "province", error: "Enter a two-letter US state code, like CA." };
  }
  if (!/^\d{5}(-\d{4})?$/.test(postalCode)) {
    return { ok: false, field: "postalCode", error: "Enter a valid US ZIP code." };
  }
  if (phone && !/^[0-9+().\-\s]{7,30}$/.test(phone)) {
    return { ok: false, field: "phone", error: "Enter a valid phone number or leave it blank." };
  }
  if (options.requiresShipping !== false && !isStoreId("shippingOption", shippingOptionId)) {
    return { ok: false, field: "shippingOptionId", error: "Choose a shipping method." };
  }

  return {
    ok: true,
    data: {
      email,
      firstName,
      lastName,
      address1,
      address2,
      city,
      province,
      postalCode,
      phone,
      shippingOptionId,
    },
  };
}
