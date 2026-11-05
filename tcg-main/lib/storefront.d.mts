export const CART_COOKIE: string;
export const ORDER_COOKIE: string;
export const MAX_LINE_QUANTITY: number;
export const CART_CHANGED_EVENT: string;
export const US_STATE_CODES: string[];

export type StoreIdKind = "cart" | "line" | "variant" | "shippingOption" | "order" | "marketplaceCart" | "marketplaceLine" | "offer" | "seller";

export type StorefrontCookieOptions = {
  httpOnly: true;
  sameSite: "lax";
  secure: boolean;
  path: string;
  maxAge: number;
};

export type CheckoutPayload = {
  email: string;
  firstName: string;
  lastName: string;
  address1: string;
  address2: string;
  city: string;
  province: string;
  postalCode: string;
  phone: string;
  shippingOptionId: string;
};

export type CheckoutValidationResult =
  | { ok: false; error: string; field?: string }
  | { ok: true; data: CheckoutPayload };

export function isStoreId(kind: StoreIdKind, value: unknown): value is string;
export function formatMoney(amount: number | string | null | undefined, currency?: string): string;
export function clampQuantity(value: unknown, max?: number): number;
export function parseQuantity(value: unknown, max?: number): number | null;
export function cartCookieOptions(production?: boolean): StorefrontCookieOptions;
export function orderCookieOptions(production?: boolean): StorefrontCookieOptions;
export function isSameOrigin(headers?: {
  origin?: string | null;
  host?: string | null;
  forwardedHost?: string | null;
  secFetchSite?: string | null;
}): boolean;
export function validateCheckoutPayload(value: unknown, options?: { requiresShipping?: boolean }): CheckoutValidationResult;
