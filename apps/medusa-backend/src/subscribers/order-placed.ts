import type { SubscriberArgs, SubscriberConfig } from '@medusajs/framework';

/**
 * order-placed.ts
 *
 * Fires when an order is placed in the Medusa store.
 * Emits an HTTP notification to core-rec's API so the user receives
 * an in-app notification.  Fails silently — a notification failure
 * must never prevent the order from completing.
 */
export default async function orderPlacedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  const logger = container.resolve('logger') as any;

  const notifyUrl = process.env.CORE_REC_NOTIFY_URL;
  const notifySecret = process.env.CORE_REC_NOTIFY_SECRET;

  if (!notifyUrl || !notifySecret) {
    // No notification endpoint configured — skip silently
    return;
  }

  try {
    await fetch(notifyUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Notify-Secret': notifySecret,
      },
      body: JSON.stringify({
        event: 'order.placed',
        orderId: data.id,
      }),
    });
  } catch (err) {
    // Log but never throw — order processing must not be blocked
    logger.warn(`[order-placed] Failed to notify core-rec: ${(err as Error).message}`);
  }
}

export const config: SubscriberConfig = {
  event: 'order.placed',
};
