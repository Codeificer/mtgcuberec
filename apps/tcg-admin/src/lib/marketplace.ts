import "server-only";
import { randomUUID } from "node:crypto";
import { createMarketplaceClient } from "@repo/marketplace-client";
import type { AdminIdentity } from "@/lib/auth";

export function adminMarketplaceClient() {
  const secret = process.env.MARKETPLACE_ASSERTION_SECRET
    ?? (process.env.NODE_ENV === "production" ? "" : "tcgrec-local-marketplace-assertion-secret-v1");
  return createMarketplaceClient({
    baseUrl: process.env.MEDUSA_BACKEND_URL ?? "http://localhost:9000",
    secret,
    audience: process.env.MARKETPLACE_ASSERTION_AUDIENCE ?? "tcgrec-medusa-marketplace",
  });
}

export function adminMarketplaceActor(actor: AdminIdentity) {
  return { userId: actor.id, requestId: randomUUID() };
}
