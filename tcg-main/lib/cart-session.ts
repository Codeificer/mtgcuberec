/**
 * cart-session.ts  (server-side only)
 *
 * Cart/order cookie handling and generic error mapping shared by the
 * /api/cart and /api/checkout route handlers and the cart/checkout pages.
 */

import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { StoreError } from "@/lib/medusa-store";
import {
  CART_COOKIE,
  ORDER_COOKIE,
  cartCookieOptions,
  isSameOrigin,
  isStoreId,
  orderCookieOptions,
} from "@/lib/storefront.mjs";

const isProduction = () => process.env.NODE_ENV === "production";

type CartSession = {
  v: 2;
  platformCartId: string | null;
  marketplaceCartId: string | null;
};

function parseCartSession(value?: string): CartSession {
  const raw = value ?? "";
  if (/^cart_[A-Za-z0-9]{10,64}$/.test(raw))
    return { v: 2, platformCartId: raw, marketplaceCartId: null };
  if (!raw.startsWith("v2."))
    return { v: 2, platformCartId: null, marketplaceCartId: null };
  try {
    const parsed = JSON.parse(
      Buffer.from(raw.slice(3), "base64url").toString("utf8"),
    ) as Partial<CartSession>;
    return {
      v: 2,
      platformCartId: isStoreId("cart", parsed.platformCartId)
        ? parsed.platformCartId
        : null,
      marketplaceCartId: isStoreId("marketplaceCart", parsed.marketplaceCartId)
        ? parsed.marketplaceCartId
        : null,
    };
  } catch {
    return { v: 2, platformCartId: null, marketplaceCartId: null };
  }
}

function encodedCartSession(value: CartSession) {
  return `v2.${Buffer.from(JSON.stringify(value)).toString("base64url")}`;
}

export function readCartSession(): CartSession {
  return parseCartSession(cookies().get(CART_COOKIE)?.value);
}

export function readCartId(): string | null {
  return readCartSession().platformCartId;
}

export function readMarketplaceCartId(): string | null {
  return readCartSession().marketplaceCartId;
}

export function readOrderId(): string | null {
  const value = cookies().get(ORDER_COOKIE)?.value;
  return isStoreId("order", value) ? value : null;
}

export function setCartCookie(response: NextResponse, cartId: string) {
  response.cookies.set(
    CART_COOKIE,
    encodedCartSession({ ...readCartSession(), platformCartId: cartId }),
    cartCookieOptions(isProduction()),
  );
}

export function setMarketplaceCartCookie(
  response: NextResponse,
  marketplaceCartId: string,
) {
  response.cookies.set(
    CART_COOKIE,
    encodedCartSession({ ...readCartSession(), marketplaceCartId }),
    cartCookieOptions(isProduction()),
  );
}

export function clearCartCookie(response: NextResponse) {
  const current = readCartSession();
  if (current.marketplaceCartId) {
    response.cookies.set(
      CART_COOKIE,
      encodedCartSession({ ...current, platformCartId: null }),
      cartCookieOptions(isProduction()),
    );
  } else {
    response.cookies.set(CART_COOKIE, "", {
      ...cartCookieOptions(isProduction()),
      maxAge: 0,
    });
  }
}

export function clearMarketplaceCartCookie(response: NextResponse) {
  const current = readCartSession();
  if (current.platformCartId) {
    response.cookies.set(
      CART_COOKIE,
      encodedCartSession({ ...current, marketplaceCartId: null }),
      cartCookieOptions(isProduction()),
    );
  } else {
    response.cookies.set(CART_COOKIE, "", {
      ...cartCookieOptions(isProduction()),
      maxAge: 0,
    });
  }
}

export function setOrderCookie(response: NextResponse, orderId: string) {
  response.cookies.set(
    ORDER_COOKIE,
    orderId,
    orderCookieOptions(isProduction()),
  );
}

/** Returns a 403 response when a mutation does not come from this origin. */
export function rejectCrossOrigin(request: NextRequest): NextResponse | null {
  const ok = isSameOrigin({
    origin: request.headers.get("origin"),
    host: request.headers.get("host"),
    forwardedHost: request.headers.get("x-forwarded-host"),
    secFetchSite: request.headers.get("sec-fetch-site"),
  });
  return ok
    ? null
    : NextResponse.json({ error: "Request not allowed." }, { status: 403 });
}

export function storeErrorResponse(error: unknown) {
  if (error instanceof StoreError) {
    const messages = {
      inventory: "There isn't enough stock for that quantity.",
      not_found: "We couldn't find that item.",
      invalid:
        "We couldn't complete that request. Check your cart and try again.",
      unavailable:
        "The shop is temporarily unavailable. Please try again shortly.",
    } as const;
    return NextResponse.json(
      { error: error.userMessage ?? messages[error.kind], code: error.kind },
      { status: error.status },
    );
  }
  console.error("[TCGRec shop] unexpected storefront error");
  return NextResponse.json(
    { error: "Something went wrong. Please try again.", code: "unknown" },
    { status: 500 },
  );
}
