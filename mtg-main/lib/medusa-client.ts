/**
 * medusa-client.ts
 *
 * Singleton Medusa JS SDK client for the mtg-main storefront.
 * Uses @medusajs/js-sdk which targets Medusa v2's Store API.
 *
 * Server-side: import and call directly in Server Components or tRPC procedures.
 * Client-side: import getMedusaClient() — it returns the same singleton.
 *
 * MEDUSA_BACKEND_URL  — base URL of the Medusa backend (default: http://localhost:9000)
 * NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY — publishable API key from the Medusa admin dashboard
 *   (Dashboard → Settings → API Key Management → Create publishable key)
 */

import Medusa from '@medusajs/js-sdk';

const BACKEND_URL = process.env.MEDUSA_BACKEND_URL ?? 'http://localhost:9000';
const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY ?? '';

let _client: Medusa | null = null;

/**
 * Returns the singleton Medusa SDK client.
 * Safe to call in both Server Components and Client Components.
 */
export function getMedusaClient(): Medusa {
  if (!_client) {
    _client = new Medusa({
      baseUrl: BACKEND_URL,
      debug: process.env.NODE_ENV === 'development',
      publishableKey: PUBLISHABLE_KEY,
    });
  }
  return _client;
}

// ── Re-exported helpers ───────────────────────────────────────────────────────
// These thin wrappers make server-component data fetching concise and
// consistently typed without importing the full SDK everywhere.

/** Fetch a paginated list of published products. */
export async function listProducts(params?: {
  limit?: number;
  offset?: number;
  category_id?: string[];
  q?: string;
}) {
  const client = getMedusaClient();
  const { products, count } = await client.store.product.list({
    limit: params?.limit ?? 20,
    offset: params?.offset ?? 0,
    ...(params?.category_id ? { category_id: params.category_id } : {}),
    ...(params?.q ? { q: params.q } : {}),
  });
  return { products, count };
}

/** Fetch a single product by its handle. Returns null if not found. */
export async function getProduct(handle: string) {
  const client = getMedusaClient();
  try {
    const { products } = await client.store.product.list({ handle });
    return products[0] ?? null;
  } catch {
    return null;
  }
}

/** Fetch all product categories. */
export async function listCategories() {
  const client = getMedusaClient();
  const { product_categories } = await client.store.category.list({ limit: 100 });
  return product_categories;
}

/** Retrieve an existing cart by ID. Returns null if not found. */
export async function getCart(cartId: string) {
  const client = getMedusaClient();
  try {
    const { cart } = await client.store.cart.retrieve(cartId);
    return cart;
  } catch {
    return null;
  }
}

/** Create a new cart, optionally for a region. */
export async function createCart(regionId?: string) {
  const client = getMedusaClient();
  const { cart } = await client.store.cart.create(regionId ? { region_id: regionId } : {});
  return cart;
}

/** Add a line item to a cart. */
export async function addLineItem(cartId: string, variantId: string, quantity = 1) {
  const client = getMedusaClient();
  const { cart } = await client.store.cart.createLineItem(cartId, {
    variant_id: variantId,
    quantity,
  });
  return cart;
}

/** Update a line item's quantity. */
export async function updateLineItem(cartId: string, lineItemId: string, quantity: number) {
  const client = getMedusaClient();
  const { cart } = await client.store.cart.updateLineItem(cartId, lineItemId, { quantity });
  return cart;
}

/** Delete a line item from a cart. */
export async function deleteLineItem(cartId: string, lineItemId: string) {
  const client = getMedusaClient();
  const { cart } = await client.store.cart.deleteLineItem(cartId, lineItemId);
  return cart;
}

/** Fetch available regions. */
export async function listRegions() {
  const client = getMedusaClient();
  const { regions } = await client.store.region.list({ limit: 50 });
  return regions;
}

/** Get the default (first) region. */
export async function getDefaultRegion() {
  const regions = await listRegions();
  return regions[0] ?? null;
}

/** Format a Medusa amount (stored in smallest currency unit, e.g. cents) as a price string. */
export function formatPrice(amount: number, currencyCode = 'usd'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currencyCode.toUpperCase(),
    minimumFractionDigits: 2,
  }).format(amount / 100);
}
