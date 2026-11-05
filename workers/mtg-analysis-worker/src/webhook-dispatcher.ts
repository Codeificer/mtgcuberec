/**
 * Webhook dispatcher (Spec §15.5)
 *
 * Delivers signed webhook events to registered subscriber URLs.
 * HMAC-SHA256 signature computed over the JSON payload body.
 * Consumers validate with: HMAC-SHA256(secret, body) == X-MTG-Signature header.
 */

import { createHmac } from "crypto";
import { getMtgDb } from "@repo/mtg-db";
import type { WebhookEventType } from "@repo/mtg-types";

const db = getMtgDb();

export interface WebhookPayload {
  event_type: WebhookEventType;
  event_id: string;
  timestamp: string;
  payload: Record<string, unknown>;
}

/**
 * Dispatch a webhook event to all active subscribers for the given event type.
 * Failures are logged but do not throw — one broken subscriber must not block others.
 */
export async function dispatchWebhookEvent(
  eventType: WebhookEventType,
  payload: Record<string, unknown>
): Promise<void> {
  const eventId = crypto.randomUUID();
  const timestamp = new Date().toISOString();

  const body: WebhookPayload = {
    event_type: eventType,
    event_id: eventId,
    timestamp,
    payload,
  };

  const bodyString = JSON.stringify(body);

  // Find all active subscribers for this event type
  const subscriptions = await db.webhookSubscription.findMany({
    where: {
      isActive: true,
      eventTypes: { has: eventType },
    },
  });

  if (subscriptions.length === 0) return;

  await Promise.allSettled(
    subscriptions.map(async (sub) => {
      const signature = computeSignature(bodyString, sub.secretHash);

      try {
        const res = await fetch(sub.url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-MTG-Signature": signature,
            "X-MTG-Event-Type": eventType,
            "X-MTG-Event-ID": eventId,
            "X-MTG-Timestamp": timestamp,
          },
          body: bodyString,
          signal: AbortSignal.timeout(10_000),
        });

        if (!res.ok) {
          console.warn(
            `[Webhook] Delivery failed for ${sub.url}: HTTP ${res.status}`
          );
        }
      } catch (err) {
        console.error(
          `[Webhook] Delivery error for ${sub.url}:`,
          err instanceof Error ? err.message : err
        );
      }
    })
  );
}

/**
 * Compute HMAC-SHA256 of body using the subscriber's secret hash.
 * The secret is stored hashed in DB; in production, retrieve the plaintext
 * secret from a secrets manager. Here we use the hash directly as the HMAC key
 * (acceptable for dev; production should store encrypted plaintext).
 */
function computeSignature(body: string, secretHash: string): string {
  return createHmac("sha256", secretHash).update(body).digest("hex");
}

/**
 * Convenience: fire-and-forget webhook dispatch without awaiting.
 * Use this from job completions so webhook delivery doesn't block job processing.
 */
export function fireWebhook(
  eventType: WebhookEventType,
  payload: Record<string, unknown>
): void {
  dispatchWebhookEvent(eventType, payload).catch((err) =>
    console.error(`[Webhook] Dispatch error for ${eventType}:`, err)
  );
}
