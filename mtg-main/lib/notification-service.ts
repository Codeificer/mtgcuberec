import { createEmailService, escapeHtml } from '@repo/email';
import {
  NOTIFICATION_TRIGGERS,
  planNotificationDeliveries,
  renderDailyDigest,
  resolveNotificationPolicy,
  type NotificationEventInput,
  type NotificationSite,
} from '@repo/notifications';
import { db } from '@/lib/db';
import { sendNotification as sendSms } from '@/lib/sms/twilio';

const DELIVERY_BATCH_SIZE = 200;
const MAX_ATTEMPTS = 3;
const STALE_PROCESSING_MS = 15 * 60_000;
const SITE_LABELS: Record<NotificationSite, string> = {
  MTGCUBEREC: 'MTGCubeRec',
  TCGREC: 'TCGRec',
};

type PublishInput = NotificationEventInput & { inAppType?: string };

function registryTrigger(site: NotificationSite, triggerKey: string) {
  const trigger = NOTIFICATION_TRIGGERS.find(
    (candidate) => candidate.site === site && candidate.key === triggerKey
  );
  if (!trigger) throw new Error(`Notification trigger is not registered: ${site}:${triggerKey}`);
  return trigger;
}

function safeRelativeLink(link?: string | null) {
  if (!link) return null;
  if (!link.startsWith('/') || link.startsWith('//') || link.includes('\\'))
    throw new Error('Notification links must be same-origin paths.');
  return link.slice(0, 1000);
}

export async function publishNotificationEvent(input: PublishInput) {
  const trigger = registryTrigger(input.site, input.triggerKey);
  const stored = await db.notificationTriggerPolicy.findUnique({
    where: { site_triggerKey: { site: input.site, triggerKey: input.triggerKey } },
  });
  const policy = resolveNotificationPolicy(trigger, stored);
  const deliveries = planNotificationDeliveries(policy);
  if (!deliveries.length) return { eventId: null, deliveries: 0 };

  const link = safeRelativeLink(input.link);
  const title = input.title.trim().slice(0, 200);
  const body = input.body.trim().slice(0, 4000);
  if (!title || !body) throw new Error('Notification title and body are required.');

  return db.$transaction(async (transaction) => {
    const event = await transaction.notificationEvent.create({
      data: {
        site: input.site,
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
      if (delivery.channel === 'IN_APP') {
        await transaction.notification.create({
          data: {
            userId: input.recipientUserId,
            type: input.inAppType ?? input.triggerKey,
            title,
            body,
            link,
            actorImage: input.actorImage?.slice(0, 2000) ?? null,
          },
        });
      }
      await transaction.notificationDelivery.create({
        data: {
          eventId: event.id,
          channel: delivery.channel,
          mode: delivery.mode,
          scheduledAt: delivery.scheduledAt,
          status: delivery.channel === 'IN_APP' ? 'SENT' : 'PENDING',
          deliveredAt: delivery.channel === 'IN_APP' ? delivery.scheduledAt : null,
        },
      });
    }
    return { eventId: event.id, deliveries: deliveries.length };
  });
}

type DueDelivery = Awaited<ReturnType<typeof loadDueDeliveries>>[number];

async function loadDueDeliveries(now: Date) {
  return db.notificationDelivery.findMany({
    where: {
      status: 'PENDING',
      scheduledAt: { lte: now },
      channel: { in: ['EMAIL', 'SMS'] },
    },
    orderBy: [{ scheduledAt: 'asc' }, { createdAt: 'asc' }],
    take: DELIVERY_BATCH_SIZE,
    include: {
      event: {
        include: {
          recipient: {
            select: { email: true, emailVerified: true, phone: true, phoneVerified: true },
          },
        },
      },
    },
  });
}

function publicLink(site: NotificationSite, link: string | null) {
  if (!link) return null;
  const origin =
    site === 'TCGREC'
      ? (process.env.TCGREC_PUBLIC_URL ?? 'http://localhost:3003')
      : (process.env.NEXTAUTH_URL ?? 'http://localhost:3001');
  return new URL(link, origin).toString();
}

function digestHtml(site: NotificationSite, deliveries: DueDelivery[]) {
  const items = deliveries.map(({ event }) => {
    const link = publicLink(site, event.link);
    return `<li style="margin-bottom:16px"><strong>${escapeHtml(event.title)}</strong><br><span>${escapeHtml(event.body)}</span>${link ? `<br><a href="${escapeHtml(link)}">Open in ${SITE_LABELS[site]}</a>` : ''}</li>`;
  });
  return `<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;padding:24px"><h1>${SITE_LABELS[site]} daily update</h1><p>Here is the activity you asked us to collect into one daily message.</p><ul style="padding-left:20px">${items.join('')}</ul></div>`;
}

async function claim(deliveries: DueDelivery[]) {
  const results = await Promise.all(
    deliveries.map((delivery) =>
      db.notificationDelivery.updateMany({
        where: { id: delivery.id, status: 'PENDING' },
        data: { status: 'PROCESSING' },
      })
    )
  );
  return deliveries.filter((_, index) => results[index]?.count === 1);
}

async function complete(deliveries: DueDelivery[], status: 'SENT' | 'SUPPRESSED') {
  await db.notificationDelivery.updateMany({
    where: { id: { in: deliveries.map((delivery) => delivery.id) }, status: 'PROCESSING' },
    data: { status, deliveredAt: new Date(), lastError: null },
  });
}

async function fail(deliveries: DueDelivery[], error: unknown) {
  const message = (error instanceof Error ? error.message : 'Notification delivery failed').slice(
    0,
    500
  );
  await Promise.all(
    deliveries.map((delivery) => {
      const attempts = delivery.attempts + 1;
      return db.notificationDelivery.update({
        where: { id: delivery.id },
        data: {
          attempts: { increment: 1 },
          lastError: message,
          status: attempts >= MAX_ATTEMPTS ? 'FAILED' : 'PENDING',
          scheduledAt:
            attempts >= MAX_ATTEMPTS
              ? delivery.scheduledAt
              : new Date(Date.now() + attempts * 5 * 60_000),
        },
      });
    })
  );
}

async function deliverGroup(candidates: DueDelivery[]) {
  const deliveries = await claim(candidates);
  if (!deliveries.length) return { status: 'skipped' as const, claimed: 0 };
  const first = deliveries[0]!;
  const { recipient } = first.event;
  const site = first.event.site;
  try {
    if (first.channel === 'EMAIL') {
      if (!recipient.email || !recipient.emailVerified || !process.env.EMAIL_SERVER) {
        await complete(deliveries, 'SUPPRESSED');
        return { status: 'suppressed' as const, claimed: deliveries.length };
      }
      const email = createEmailService({
        server: process.env.EMAIL_SERVER,
        defaultFrom: process.env.EMAIL_FROM ?? 'noreply@cuberec.app',
      });
      const digest = renderDailyDigest(
        SITE_LABELS[site],
        deliveries.map(({ event }) => ({
          title: event.title,
          body: event.body,
          link: publicLink(site, event.link),
        }))
      );
      await email.send({
        to: recipient.email,
        subject: first.mode === 'DAILY' ? digest.subject : first.event.title,
        text:
          first.mode === 'DAILY'
            ? digest.text
            : `${first.event.body}${publicLink(site, first.event.link) ? `\n\n${publicLink(site, first.event.link)}` : ''}`,
        html:
          first.mode === 'DAILY'
            ? digestHtml(site, deliveries)
            : `<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;padding:24px"><h1>${escapeHtml(first.event.title)}</h1><p>${escapeHtml(first.event.body)}</p>${publicLink(site, first.event.link) ? `<p><a href="${escapeHtml(publicLink(site, first.event.link)!)}">Open in ${SITE_LABELS[site]}</a></p>` : ''}</div>`,
      });
    } else {
      if (!recipient.phone || !recipient.phoneVerified) {
        await complete(deliveries, 'SUPPRESSED');
        return { status: 'suppressed' as const, claimed: deliveries.length };
      }
      const digest = renderDailyDigest(
        SITE_LABELS[site],
        deliveries.map(({ event }) => ({ title: event.title, body: event.body }))
      );
      const message =
        first.mode === 'DAILY'
          ? digest.sms
          : `${SITE_LABELS[site]}: ${first.event.title}. ${first.event.body}`.slice(0, 480);
      if (!(await sendSms(recipient.phone, message)))
        throw new Error('SMS provider did not accept the message.');
    }
    await complete(deliveries, 'SENT');
    return { status: 'sent' as const, claimed: deliveries.length };
  } catch (error) {
    await fail(deliveries, error);
    return { status: 'failed' as const, claimed: deliveries.length };
  }
}

export async function dispatchDueNotifications(now = new Date()) {
  await db.notificationDelivery.updateMany({
    where: {
      status: 'PROCESSING',
      updatedAt: { lt: new Date(now.getTime() - STALE_PROCESSING_MS) },
    },
    data: {
      status: 'PENDING',
      scheduledAt: now,
      lastError: 'Recovered after an interrupted delivery attempt.',
    },
  });
  const due = await loadDueDeliveries(now);
  const groups = new Map<string, DueDelivery[]>();
  for (const delivery of due) {
    const key =
      delivery.mode === 'DAILY'
        ? `${delivery.channel}:${delivery.event.site}:${delivery.event.recipientUserId}`
        : delivery.id;
    groups.set(key, [...(groups.get(key) ?? []), delivery]);
  }
  const totals = { selected: due.length, sent: 0, suppressed: 0, failed: 0, skipped: 0 };
  for (const deliveries of groups.values()) {
    const result = await deliverGroup(deliveries);
    totals.skipped += deliveries.length - result.claimed;
    totals[result.status] += result.claimed;
  }
  return totals;
}
