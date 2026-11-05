import "server-only";
import {
  NOTIFICATION_TRIGGERS,
  planNotificationDeliveries,
  resolveNotificationPolicy,
  type NotificationEventInput,
} from "@repo/notifications";
import { getCoreDb } from "@repo/core-db";

const db = getCoreDb();

export async function publishTcgNotification(
  input: Omit<NotificationEventInput, "site">,
) {
  const trigger = NOTIFICATION_TRIGGERS.find(
    (candidate) =>
      candidate.site === "TCGREC" && candidate.key === input.triggerKey,
  );
  if (!trigger)
    throw new Error(
      `Notification trigger is not registered: TCGREC:${input.triggerKey}`,
    );
  const stored = await db.notificationTriggerPolicy.findUnique({
    where: {
      site_triggerKey: { site: "TCGREC", triggerKey: input.triggerKey },
    },
  });
  const account = await db.tcgMarketplaceAccount.findUnique({
    where: { userId: input.recipientUserId },
    select: { notificationPreferences: true },
  });
  const preferenceMap =
    account?.notificationPreferences &&
    typeof account.notificationPreferences === "object" &&
    !Array.isArray(account.notificationPreferences)
      ? (account.notificationPreferences as Record<
          string,
          Record<string, unknown>
        >)
      : {};
  const userPreference = preferenceMap[input.triggerKey];
  const deliveries = planNotificationDeliveries(
    resolveNotificationPolicy(trigger, {
      ...stored,
      ...(userPreference ?? {}),
      enabled: stored?.enabled ?? true,
    }),
  );
  if (!deliveries.length) return { eventId: null, deliveries: 0 };
  const link =
    input.link &&
    input.link.startsWith("/") &&
    !input.link.startsWith("//") &&
    !input.link.includes("\\")
      ? input.link.slice(0, 1000)
      : null;
  const title = input.title.trim().slice(0, 200);
  const body = input.body.trim().slice(0, 4000);
  if (!title || !body)
    throw new Error("Notification title and body are required.");
  return db.$transaction(async (transaction) => {
    const event = await transaction.notificationEvent.create({
      data: {
        site: "TCGREC",
        triggerKey: input.triggerKey,
        recipientUserId: input.recipientUserId,
        title,
        body,
        link,
        actorImage: input.actorImage?.slice(0, 2000) ?? null,
        metadata: input.metadata as never,
      },
    });
    for (const delivery of deliveries) {
      if (delivery.channel === "IN_APP")
        await transaction.notification.create({
          data: {
            userId: input.recipientUserId,
            type: input.triggerKey,
            title,
            body,
            link,
          },
        });
      await transaction.notificationDelivery.create({
        data: {
          eventId: event.id,
          channel: delivery.channel,
          mode: delivery.mode,
          scheduledAt: delivery.scheduledAt,
          status: delivery.channel === "IN_APP" ? "SENT" : "PENDING",
          deliveredAt:
            delivery.channel === "IN_APP" ? delivery.scheduledAt : null,
        },
      });
    }
    return { eventId: event.id, deliveries: deliveries.length };
  });
}
