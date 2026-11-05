import "server-only";
import { randomUUID } from "node:crypto";
import { createServiceAssertion } from "@repo/marketplace-client";
import type { GiftCardView } from "@repo/gift-cards";

export async function giftCardsForOrder(
  orderId: string,
): Promise<GiftCardView[]> {
  const base = (
    process.env.MEDUSA_BACKEND_URL ?? "http://localhost:9000"
  ).replace(/\/+$/, "");
  const secret =
    process.env.MARKETPLACE_ASSERTION_SECRET ??
    (process.env.NODE_ENV === "production"
      ? ""
      : "tcgrec-local-marketplace-assertion-secret-v1");
  if (!secret) return [];
  const assertion = createServiceAssertion({
    userId: "tcgrec-storefront",
    requestId: randomUUID(),
    audience:
      process.env.MARKETPLACE_ASSERTION_AUDIENCE ?? "tcgrec-medusa-marketplace",
    secret,
  });
  try {
    const response = await fetch(
      `${base}/gift-cards/internal/orders/${encodeURIComponent(orderId)}`,
      {
        headers: {
          accept: "application/json",
          "x-tcgrec-assertion": assertion,
        },
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!response.ok) return [];
    const data = (await response.json()) as { giftCards?: GiftCardView[] };
    return data.giftCards ?? [];
  } catch {
    return [];
  }
}
