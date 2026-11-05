import { createHmac, timingSafeEqual } from "node:crypto";

export type MarketplaceActor = { userId: string; requestId: string };
export type ServiceAssertion = MarketplaceActor & {
  audience: string;
  issuedAt: number;
  expiresAt: number;
};

function encode(value: string): string {
  return Buffer.from(value).toString("base64url");
}

function signature(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function createServiceAssertion(
  input: MarketplaceActor & {
    audience: string;
    secret: string;
    now?: number;
    ttlSeconds?: number;
  },
): string {
  if (input.secret.length < 32)
    throw new Error(
      "Marketplace assertion secret must be at least 32 characters.",
    );
  const now = input.now ?? Math.floor(Date.now() / 1000);
  const claims: ServiceAssertion = {
    userId: input.userId,
    requestId: input.requestId,
    audience: input.audience,
    issuedAt: now,
    expiresAt: now + Math.min(Math.max(input.ttlSeconds ?? 30, 5), 60),
  };
  const payload = encode(JSON.stringify(claims));
  return `v1.${payload}.${signature(payload, input.secret)}`;
}

export function verifyServiceAssertion(
  token: string,
  input: { audience: string; secret: string; now?: number },
): ServiceAssertion | null {
  if (input.secret.length < 32) return null;
  const [version, payload, supplied] = token.split(".");
  if (version !== "v1" || !payload || !supplied) return null;
  const expected = signature(payload, input.secret);
  const a = Buffer.from(supplied);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const claims = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as ServiceAssertion;
    const now = input.now ?? Math.floor(Date.now() / 1000);
    if (
      !claims.userId ||
      !claims.requestId ||
      claims.audience !== input.audience
    )
      return null;
    if (
      !Number.isInteger(claims.issuedAt) ||
      !Number.isInteger(claims.expiresAt)
    )
      return null;
    if (
      claims.issuedAt > now + 5 ||
      claims.expiresAt < now ||
      claims.expiresAt - claims.issuedAt > 60
    )
      return null;
    return claims;
  } catch {
    return null;
  }
}

export class MarketplaceClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "MarketplaceClientError";
  }
}

export function createMarketplaceClient(options: {
  baseUrl: string;
  secret: string;
  audience?: string;
  publishableKey?: string;
  fetchImpl?: typeof fetch;
}) {
  const fetchImpl = options.fetchImpl ?? fetch;
  const base = options.baseUrl.replace(/\/+$/, "");
  const audience = options.audience ?? "tcgrec-medusa-marketplace";

  async function request<T>(
    path: string,
    init: {
      actor?: MarketplaceActor;
      method?: string;
      body?: unknown;
      idempotencyKey?: string;
      query?: URLSearchParams;
    } = {},
  ): Promise<T> {
    const url = new URL(`${base}${path}`);
    if (init.query) url.search = init.query.toString();
    const headers = new Headers({ accept: "application/json" });
    if (options.publishableKey)
      headers.set("x-publishable-api-key", options.publishableKey);
    if (init.actor)
      headers.set(
        "x-tcgrec-assertion",
        createServiceAssertion({
          ...init.actor,
          audience,
          secret: options.secret,
        }),
      );
    if (init.idempotencyKey)
      headers.set("x-idempotency-key", init.idempotencyKey);
    if (init.body !== undefined)
      headers.set("content-type", "application/json");
    let response: Response;
    try {
      response = await fetchImpl(url, {
        method: init.method ?? "GET",
        headers,
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new MarketplaceClientError(
        503,
        "unavailable",
        "The marketplace is temporarily unavailable.",
      );
    }
    const data = (await response.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    if (!response.ok)
      throw new MarketplaceClientError(
        response.status,
        String(data.code ?? "request_failed"),
        String(data.message ?? data.error ?? "Marketplace request failed."),
      );
    return data as T;
  }

  return {
    publicOffers: <T>(query: URLSearchParams) =>
      request<T>("/store/marketplace/offers", { query }),
    publicSellers: <T>(query?: URLSearchParams) =>
      request<T>("/store/marketplace/sellers", { query }),
    publicSeller: <T>(slug: string, query?: URLSearchParams) =>
      request<T>(`/store/marketplace/sellers/${encodeURIComponent(slug)}`, {
        query,
      }),
    seller: <T>(actor: MarketplaceActor) =>
      request<T>("/marketplace/internal/seller", { actor }),
    sellerTools: <T>(actor: MarketplaceActor) =>
      request<T>("/marketplace/internal/seller-tools", { actor }),
    updateSellerTools: <T>(
      actor: MarketplaceActor,
      body: unknown,
      idempotencyKey: string,
    ) =>
      request<T>("/marketplace/internal/seller-tools", {
        actor,
        method: "POST",
        body,
        idempotencyKey,
      }),
    onboardSeller: <T>(
      actor: MarketplaceActor,
      body: unknown,
      idempotencyKey: string,
    ) =>
      request<T>("/marketplace/internal/seller", {
        actor,
        method: "POST",
        body,
        idempotencyKey,
      }),
    updateSellerShipFromAddress: <T>(
      actor: MarketplaceActor,
      body: unknown,
      idempotencyKey: string,
    ) =>
      request<T>("/marketplace/internal/seller", {
        actor,
        method: "PATCH",
        body,
        idempotencyKey,
      }),
    inventory: <T>(actor: MarketplaceActor, query?: URLSearchParams) =>
      request<T>("/marketplace/internal/inventory", { actor, query }),
    addInventory: <T>(
      actor: MarketplaceActor,
      body: unknown,
      idempotencyKey: string,
    ) =>
      request<T>("/marketplace/internal/inventory", {
        actor,
        method: "POST",
        body,
        idempotencyKey,
      }),
    updateInventory: <T>(
      actor: MarketplaceActor,
      id: string,
      body: unknown,
      idempotencyKey: string,
    ) =>
      request<T>(`/marketplace/internal/inventory/${encodeURIComponent(id)}`, {
        actor,
        method: "PATCH",
        body,
        idempotencyKey,
      }),
    importInventory: <T>(
      actor: MarketplaceActor,
      body: unknown,
      idempotencyKey: string,
    ) =>
      request<T>("/marketplace/internal/imports", {
        actor,
        method: "POST",
        body,
        idempotencyKey,
      }),
    offers: <T>(actor: MarketplaceActor, query?: URLSearchParams) =>
      request<T>("/marketplace/internal/offers", { actor, query }),
    coupons: <T>(actor: MarketplaceActor) =>
      request<T>("/marketplace/internal/coupons", { actor }),
    createCoupon: <T>(
      actor: MarketplaceActor,
      body: unknown,
      idempotencyKey: string,
    ) =>
      request<T>("/marketplace/internal/coupons", {
        actor,
        method: "POST",
        body,
        idempotencyKey,
      }),
    updateCoupon: <T>(
      actor: MarketplaceActor,
      id: string,
      body: unknown,
      idempotencyKey: string,
    ) =>
      request<T>(`/marketplace/internal/coupons/${encodeURIComponent(id)}`, {
        actor,
        method: "PATCH",
        body,
        idempotencyKey,
      }),
    quoteCoupon: <T>(actor: MarketplaceActor, body: unknown) =>
      request<T>("/marketplace/internal/coupons/quote", {
        actor,
        method: "POST",
        body,
      }),
    createOffer: <T>(
      actor: MarketplaceActor,
      body: unknown,
      idempotencyKey: string,
    ) =>
      request<T>("/marketplace/internal/offers", {
        actor,
        method: "POST",
        body,
        idempotencyKey,
      }),
    updateOffer: <T>(
      actor: MarketplaceActor,
      id: string,
      body: unknown,
      idempotencyKey: string,
    ) =>
      request<T>(`/marketplace/internal/offers/${encodeURIComponent(id)}`, {
        actor,
        method: "PATCH",
        body,
        idempotencyKey,
      }),
    offerAction: <T>(
      actor: MarketplaceActor,
      id: string,
      action: string,
      idempotencyKey: string,
    ) =>
      request<T>(
        `/marketplace/internal/offers/${encodeURIComponent(id)}/${action}`,
        { actor, method: "POST", body: {}, idempotencyKey },
      ),
    marketplaceCart: <T>(actor: MarketplaceActor, cartReference: string) =>
      request<T>(
        `/marketplace/internal/carts/${encodeURIComponent(cartReference)}`,
        { actor },
      ),
    addCartItem: <T>(
      actor: MarketplaceActor,
      cartReference: string,
      body: unknown,
      idempotencyKey: string,
    ) =>
      request<T>(
        `/marketplace/internal/carts/${encodeURIComponent(cartReference)}/items`,
        { actor, method: "POST", body, idempotencyKey },
      ),
    updateCartItem: <T>(
      actor: MarketplaceActor,
      cartReference: string,
      lineId: string,
      body: unknown,
      idempotencyKey: string,
      method = "PATCH",
    ) =>
      request<T>(
        `/marketplace/internal/carts/${encodeURIComponent(cartReference)}/items/${encodeURIComponent(lineId)}`,
        { actor, method, body, idempotencyKey },
      ),
    checkout: <T>(
      actor: MarketplaceActor,
      body: unknown,
      idempotencyKey: string,
    ) =>
      request<T>("/marketplace/internal/checkout", {
        actor,
        method: "POST",
        body,
        idempotencyKey,
      }),
    orders: <T>(actor: MarketplaceActor, query?: URLSearchParams) =>
      request<T>("/marketplace/internal/orders", { actor, query }),
    orderRequest: <T>(
      actor: MarketplaceActor,
      body: unknown,
      idempotencyKey: string,
    ) =>
      request<T>("/marketplace/internal/orders/request", {
        actor,
        method: "POST",
        body,
        idempotencyKey,
      }),
    leaveFeedback: <T>(
      actor: MarketplaceActor,
      body: unknown,
      idempotencyKey: string,
    ) =>
      request<T>("/marketplace/internal/orders/feedback", {
        actor,
        method: "POST",
        body,
        idempotencyKey,
      }),
    unpackingVideo: <T>(actor: MarketplaceActor, sellerOrderId: string) =>
      request<T>("/marketplace/internal/orders/unpacking-video", {
        actor,
        query: new URLSearchParams({ sellerOrderId }),
      }),
    registerUnpackingVideo: <T>(
      actor: MarketplaceActor,
      body: unknown,
      idempotencyKey: string,
    ) =>
      request<T>("/marketplace/internal/orders/unpacking-video", {
        actor,
        method: "POST",
        body,
        idempotencyKey,
      }),
    packingVideo: <T>(actor: MarketplaceActor, sellerOrderId: string) =>
      request<T>("/marketplace/internal/orders/packing-video", {
        actor,
        query: new URLSearchParams({ sellerOrderId }),
      }),
    registerPackingVideo: <T>(
      actor: MarketplaceActor,
      body: unknown,
      idempotencyKey: string,
    ) =>
      request<T>("/marketplace/internal/orders/packing-video", {
        actor,
        method: "POST",
        body,
        idempotencyKey,
      }),
    updatePackingVideoSharing: <T>(
      actor: MarketplaceActor,
      body: unknown,
      idempotencyKey: string,
    ) =>
      request<T>("/marketplace/internal/orders/packing-video", {
        actor,
        method: "PATCH",
        body,
        idempotencyKey,
      }),
    cases: <T>(actor: MarketplaceActor, query?: URLSearchParams) =>
      request<T>("/marketplace/internal/cases", { actor, query }),
    openCase: <T>(
      actor: MarketplaceActor,
      body: unknown,
      idempotencyKey: string,
    ) =>
      request<T>("/marketplace/internal/cases", {
        actor,
        method: "POST",
        body,
        idempotencyKey,
      }),
    caseMessage: <T>(
      actor: MarketplaceActor,
      caseId: string,
      body: unknown,
      idempotencyKey: string,
    ) =>
      request<T>(
        `/marketplace/internal/cases/${encodeURIComponent(caseId)}/messages`,
        { actor, method: "POST", body, idempotencyKey },
      ),
    fulfill: <T>(
      actor: MarketplaceActor,
      body: unknown,
      idempotencyKey: string,
    ) =>
      request<T>("/marketplace/internal/orders/fulfill", {
        actor,
        method: "POST",
        body,
        idempotencyKey,
      }),
    report: <T>(
      actor: MarketplaceActor,
      body: unknown,
      idempotencyKey: string,
    ) =>
      request<T>("/marketplace/internal/reports", {
        actor,
        method: "POST",
        body,
        idempotencyKey,
      }),
    admin: <T>(
      actor: MarketplaceActor,
      resource: string,
      query?: URLSearchParams,
    ) =>
      request<T>(`/marketplace/internal/admin/${resource}`, { actor, query }),
    adminAction: <T>(
      actor: MarketplaceActor,
      resource: string,
      id: string,
      action: string,
      body: unknown,
      idempotencyKey: string,
    ) =>
      request<T>(
        `/marketplace/internal/admin/${resource}/${encodeURIComponent(id)}/${action}`,
        { actor, method: "POST", body, idempotencyKey },
      ),
  };
}
