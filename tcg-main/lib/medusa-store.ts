/**
 * medusa-store.ts  (server-side only — never import from a "use client" file,
 * except for `import type`).
 *
 * Fetch-based wrapper around the Medusa v2 Store API used by the TCGRec gear
 * storefront. The backend URL and publishable key stay on the server; browsers
 * only talk to tcg-main's own /api/cart and /api/checkout routes.
 *
 * Medusa v2 returns prices in major units (9.99 = $9.99). Never divide by 100.
 */

import type { CheckoutPayload } from "@/lib/storefront.mjs";
import type { GiftCardPurchase, GiftCardView } from "@repo/gift-cards";

export type StoreErrorKind =
  "not_found" | "inventory" | "invalid" | "unavailable";

export class StoreError extends Error {
  constructor(
    public readonly kind: StoreErrorKind,
    public readonly status: number,
    public readonly userMessage?: string,
  ) {
    super(kind);
    this.name = "StoreError";
  }
}

export type GearVariant = {
  id: string;
  title: string;
  price: number | null;
  currency: string;
  /** null when the variant does not track inventory */
  available: number | null;
  inStock: boolean;
};

export type GearCategory = { id: string; handle: string; name: string };

export type GearProduct = {
  id: string;
  handle: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  optionLabel: string | null;
  category: GearCategory | null;
  variants: GearVariant[];
  fromPrice: number | null;
  currency: string;
  inStock: boolean;
  isGiftCard: boolean;
};

export type CartLine = {
  id: string;
  variantId: string;
  productHandle: string | null;
  title: string;
  variantTitle: string | null;
  quantity: number;
  unitPrice: number;
  total: number;
  /** Filled by the cart page from the catalog; Medusa can't expand it on cart lines. */
  categoryHandle: string | null;
  requiresShipping: boolean;
  isGiftCard: boolean;
};

export type CartView = {
  id: string;
  currency: string;
  items: CartLine[];
  itemCount: number;
  subtotal: number;
  shippingTotal: number;
  taxTotal: number;
  total: number;
  shippingMethodName: string | null;
  requiresShipping: boolean;
  creditLineTotal: number;
};

export type ShippingChoice = {
  id: string;
  name: string;
  amount: number;
  currency: string;
};

export type OrderView = {
  id: string;
  displayId: string;
  email: string | null;
  currency: string;
  items: Pick<
    CartLine,
    "id" | "title" | "variantTitle" | "quantity" | "unitPrice" | "total"
  >[];
  subtotal: number;
  shippingTotal: number;
  taxTotal: number;
  total: number;
  shippingMethodName: string | null;
  shippingAddress: {
    name: string;
    address1: string;
    address2: string;
    city: string;
    province: string;
    postalCode: string;
  } | null;
};

const REQUEST_TIMEOUT_MS = 10_000;
const REGION_TTL_MS = 5 * 60_000;

type Json = Record<string, any>;

function config() {
  const base = (
    process.env.MEDUSA_BACKEND_URL ?? "http://localhost:9000"
  ).replace(/\/+$/, "");
  const key = process.env.MEDUSA_PUBLISHABLE_KEY ?? "";
  return { base, key };
}

export function isStoreConfigured() {
  return Boolean(process.env.MEDUSA_PUBLISHABLE_KEY);
}

async function storeFetch(
  path: string,
  init: { method?: string; body?: unknown; revalidate?: number } = {},
): Promise<Json> {
  const { base, key } = config();
  if (!key) throw new StoreError("unavailable", 503);

  let response: Response;
  try {
    response = await fetch(`${base}/store${path}`, {
      method: init.method ?? "GET",
      headers: {
        "x-publishable-api-key": key,
        accept: "application/json",
        ...(init.body !== undefined
          ? { "content-type": "application/json" }
          : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      ...(init.revalidate && !init.method
        ? { next: { revalidate: init.revalidate } }
        : { cache: "no-store" as const }),
    });
  } catch {
    throw new StoreError("unavailable", 503);
  }

  let payload: Json = {};
  try {
    payload = (await response.json()) as Json;
  } catch {
    // Non-JSON bodies are treated as an empty payload.
  }

  if (!response.ok) {
    if (response.status === 404) throw new StoreError("not_found", 404);
    if (payload.code === "insufficient_inventory")
      throw new StoreError("inventory", 409);
    if (response.status >= 400 && response.status < 500) {
      throw new StoreError(
        "invalid",
        response.status,
        typeof payload.message === "string" ? payload.message : undefined,
      );
    }
    throw new StoreError("unavailable", 503);
  }
  return payload;
}

const num = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

// ── Region ──────────────────────────────────────────────────────────────────

let regionCache: { id: string; expires: number } | null = null;

async function getRegionId() {
  if (process.env.MEDUSA_REGION_ID) return process.env.MEDUSA_REGION_ID;
  if (regionCache && regionCache.expires > Date.now()) return regionCache.id;

  const { regions = [] } = await storeFetch("/regions");
  const region =
    regions.find((item: Json) =>
      (item.countries ?? []).some((country: Json) => country.iso_2 === "us"),
    ) ?? regions[0];
  if (!region) throw new StoreError("unavailable", 503);

  regionCache = { id: region.id, expires: Date.now() + REGION_TTL_MS };
  return region.id as string;
}

// ── Catalog ─────────────────────────────────────────────────────────────────

const PRODUCT_FIELDS = [
  "id",
  "title",
  "handle",
  "subtitle",
  "description",
  "is_giftcard",
  "*categories",
  "*options",
  "*variants",
  "*variants.calculated_price",
  "+variants.inventory_quantity",
].join(",");

function toProduct(raw: Json): GearProduct {
  const variants: GearVariant[] = (raw.variants ?? []).map((variant: Json) => {
    const tracked = variant.manage_inventory !== false;
    const available = tracked ? num(variant.inventory_quantity, 0) : null;
    const price = variant.calculated_price?.calculated_amount;
    return {
      id: variant.id,
      title: variant.title ?? "Default",
      price: price === undefined || price === null ? null : num(price),
      currency: variant.calculated_price?.currency_code ?? "usd",
      available,
      inStock:
        available === null || available > 0 || variant.allow_backorder === true,
    };
  });
  const prices = variants
    .map((variant) => variant.price)
    .filter((v): v is number => v !== null);
  const category = (raw.categories ?? [])[0];

  return {
    id: raw.id,
    handle: raw.handle,
    title: raw.title,
    subtitle: raw.subtitle ?? null,
    description: raw.description ?? null,
    optionLabel: (raw.options ?? [])[0]?.title ?? null,
    category: category
      ? { id: category.id, handle: category.handle, name: category.name }
      : null,
    variants,
    fromPrice: prices.length ? Math.min(...prices) : null,
    currency: variants[0]?.currency ?? "usd",
    inStock: variants.some((variant) => variant.inStock),
    isGiftCard: raw.is_giftcard === true,
  };
}

export async function listCategories(): Promise<GearCategory[]> {
  const { product_categories = [] } = await storeFetch(
    "/product-categories?limit=50",
    {
      revalidate: 60,
    },
  );
  return product_categories.map((category: Json) => ({
    id: category.id,
    handle: category.handle,
    name: category.name,
  }));
}

export async function listProducts(
  params: {
    q?: string;
    categoryId?: string;
    limit?: number;
    offset?: number;
  } = {},
): Promise<{ products: GearProduct[]; count: number }> {
  const regionId = await getRegionId();
  const query = new URLSearchParams({
    fields: PRODUCT_FIELDS,
    region_id: regionId,
    limit: String(params.limit ?? 24),
    offset: String(params.offset ?? 0),
  });
  if (params.q) query.set("q", params.q);
  if (params.categoryId) query.append("category_id", params.categoryId);

  const data = await storeFetch(`/products?${query.toString()}`, {
    revalidate: 30,
  });
  return {
    products: (data.products ?? []).map(toProduct),
    count: num(data.count, 0),
  };
}

export async function getProductByHandle(
  handle: string,
): Promise<GearProduct | null> {
  if (!/^[a-z0-9-]{1,120}$/.test(handle)) return null;
  const regionId = await getRegionId();
  const query = new URLSearchParams({
    fields: PRODUCT_FIELDS,
    region_id: regionId,
    handle,
    limit: "1",
  });
  const data = await storeFetch(`/products?${query.toString()}`, {
    revalidate: 30,
  });
  const raw = (data.products ?? [])[0];
  return raw ? toProduct(raw) : null;
}

// ── Cart ────────────────────────────────────────────────────────────────────

const CART_FIELDS =
  "id,currency_code,completed_at,subtotal,shipping_total,tax_total,total,credit_line_total,*credit_lines,*items,+items.requires_shipping,+items.is_giftcard,*shipping_methods";

function toCart(raw: Json): CartView {
  const items: CartLine[] = (raw.items ?? []).map((item: Json) => ({
    id: item.id,
    variantId: item.variant_id,
    productHandle: item.product_handle ?? null,
    title: item.product_title ?? item.title,
    variantTitle: item.variant_title ?? null,
    quantity: num(item.quantity, 1),
    unitPrice: num(item.unit_price),
    total: num(item.total),
    categoryHandle: null,
    requiresShipping: item.requires_shipping !== false,
    isGiftCard: item.is_giftcard === true,
  }));

  return {
    id: raw.id,
    currency: raw.currency_code ?? "usd",
    items,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotal: num(raw.subtotal),
    shippingTotal: num(raw.shipping_total),
    taxTotal: num(raw.tax_total),
    total: num(raw.total),
    shippingMethodName: raw.shipping_methods?.[0]?.name ?? null,
    requiresShipping: items.some((item) => item.requiresShipping),
    creditLineTotal: num(raw.credit_line_total),
  };
}

/** Returns null when the cart is missing or already checked out. */
export async function getCart(cartId: string): Promise<CartView | null> {
  try {
    const { cart } = await storeFetch(
      `/carts/${cartId}?fields=${encodeURIComponent(CART_FIELDS)}`,
    );
    if (!cart || cart.completed_at) return null;
    return toCart(cart);
  } catch (error) {
    if (error instanceof StoreError && error.kind === "not_found") return null;
    throw error;
  }
}

export async function createCart(): Promise<string> {
  const regionId = await getRegionId();
  const { cart } = await storeFetch("/carts", {
    method: "POST",
    body: { region_id: regionId, shipping_address: { country_code: "us" } },
  });
  return cart.id as string;
}

export async function addLineItem(
  cartId: string,
  variantId: string,
  quantity: number,
) {
  await storeFetch(`/carts/${cartId}/line-items`, {
    method: "POST",
    body: { variant_id: variantId, quantity },
  });
}

export async function addGiftCardLine(
  cartId: string,
  purchase: GiftCardPurchase,
) {
  await storeFetch("/gift-cards/cart-items", {
    method: "POST",
    body: { cartId, ...purchase },
  });
}

export async function applyGiftCard(
  cartId: string,
  code: string,
): Promise<{ applied: number; lastFour: string }> {
  return storeFetch("/gift-cards/apply", {
    method: "POST",
    body: { cartId, code },
  }) as Promise<{ applied: number; lastFour: string }>;
}

export async function validateGiftCardCredits(cartId: string): Promise<void> {
  await storeFetch("/gift-cards/validate-cart", {
    method: "POST",
    body: { cartId },
  });
}

export async function getGiftCard(
  accessToken: string,
): Promise<GiftCardView | null> {
  if (!/^[A-Za-z0-9_-]{32,64}$/.test(accessToken)) return null;
  try {
    const data = await storeFetch(
      `/gift-cards/${encodeURIComponent(accessToken)}`,
    );
    return (data.giftCard ?? null) as GiftCardView | null;
  } catch (error) {
    if (error instanceof StoreError && error.kind === "not_found") return null;
    throw error;
  }
}

export async function updateLineItem(
  cartId: string,
  lineId: string,
  quantity: number,
) {
  await storeFetch(`/carts/${cartId}/line-items/${lineId}`, {
    method: "POST",
    body: { quantity },
  });
}

export async function removeLineItem(cartId: string, lineId: string) {
  await storeFetch(`/carts/${cartId}/line-items/${lineId}`, {
    method: "DELETE",
  });
}

export async function listShippingChoices(
  cartId: string,
): Promise<ShippingChoice[]> {
  const { shipping_options = [] } = await storeFetch(
    `/shipping-options?cart_id=${encodeURIComponent(cartId)}`,
  );
  return shipping_options.map((option: Json) => ({
    id: option.id,
    name: option.name,
    amount: num(option.amount),
    currency: option.currency_code ?? "usd",
  }));
}

// ── Checkout ────────────────────────────────────────────────────────────────

/**
 * Runs the full Store API checkout: contact + addresses, shipping method,
 * payment collection/session (system provider), then cart completion.
 * Returns the placed order id.
 */
export async function completeCheckout(
  cartId: string,
  payload: CheckoutPayload,
  requiresShipping = true,
): Promise<string> {
  const address = {
    first_name: payload.firstName,
    last_name: payload.lastName,
    address_1: payload.address1,
    address_2: payload.address2 || undefined,
    city: payload.city,
    province: payload.province,
    postal_code: payload.postalCode,
    country_code: "us",
    phone: payload.phone || undefined,
  };

  await storeFetch(`/carts/${cartId}`, {
    method: "POST",
    body: {
      email: payload.email,
      ...(requiresShipping ? { shipping_address: address } : {}),
      billing_address: address,
    },
  });
  if (requiresShipping) {
    await storeFetch(`/carts/${cartId}/shipping-methods`, {
      method: "POST",
      body: { option_id: payload.shippingOptionId },
    });
  }

  const { payment_collection } = await storeFetch("/payment-collections", {
    method: "POST",
    body: { cart_id: cartId },
  });
  await storeFetch(
    `/payment-collections/${payment_collection.id}/payment-sessions`,
    {
      method: "POST",
      body: { provider_id: "pp_system_default" },
    },
  );

  const result = await storeFetch(`/carts/${cartId}/complete`, {
    method: "POST",
    body: {},
  });
  if (result.type !== "order" || !result.order?.id)
    throw new StoreError("invalid", 400);
  return result.order.id as string;
}

export async function getOrder(orderId: string): Promise<OrderView | null> {
  try {
    const { order } = await storeFetch(
      `/orders/${orderId}?fields=${encodeURIComponent("id,display_id,email,currency_code,subtotal,shipping_total,tax_total,total,*items,*shipping_address,*shipping_methods")}`,
    );
    if (!order) return null;
    const address = order.shipping_address;
    return {
      id: order.id,
      displayId: String(order.display_id ?? ""),
      email: order.email ?? null,
      currency: order.currency_code ?? "usd",
      items: (order.items ?? []).map((item: Json) => ({
        id: item.id,
        title: item.product_title ?? item.title,
        variantTitle: item.variant_title ?? null,
        quantity: num(item.quantity, 1),
        unitPrice: num(item.unit_price),
        total: num(item.total),
      })),
      subtotal: num(order.subtotal),
      shippingTotal: num(order.shipping_total),
      taxTotal: num(order.tax_total),
      total: num(order.total),
      shippingMethodName: order.shipping_methods?.[0]?.name ?? null,
      shippingAddress: address
        ? {
            name: [address.first_name, address.last_name]
              .filter(Boolean)
              .join(" "),
            address1: address.address_1 ?? "",
            address2: address.address_2 ?? "",
            city: address.city ?? "",
            province: address.province ?? "",
            postalCode: address.postal_code ?? "",
          }
        : null,
    };
  } catch (error) {
    if (error instanceof StoreError && error.kind === "not_found") return null;
    throw error;
  }
}
