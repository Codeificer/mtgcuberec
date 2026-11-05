export const NOTIFICATION_SITES = ["MTGCUBEREC", "TCGREC"] as const;
export const NOTIFICATION_CHANNELS = [
  "IN_APP",
  "EMAIL",
  "SMS",
  "PUSH",
] as const;
export const DELIVERY_MODES = ["OFF", "IMMEDIATE", "DAILY"] as const;

export type NotificationSite = (typeof NOTIFICATION_SITES)[number];
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];
export type DeliveryMode = (typeof DELIVERY_MODES)[number];

export type NotificationTriggerDefinition = {
  site: NotificationSite;
  key: string;
  label: string;
  description: string;
  category: string;
  channels: readonly NotificationChannel[];
  defaults: Partial<Record<NotificationChannel, DeliveryMode>>;
};
export type NotificationPolicyRecord = {
  site: NotificationSite;
  triggerKey: string;
  enabled: boolean;
  inAppMode: DeliveryMode;
  emailMode: DeliveryMode;
  smsMode: DeliveryMode;
  pushMode: DeliveryMode;
  dailyHourUtc: number;
};
export type StoredNotificationPolicy = {
  site?: NotificationSite | string;
  triggerKey?: string;
  enabled?: boolean;
  inAppMode?: DeliveryMode | string;
  emailMode?: DeliveryMode | string;
  smsMode?: DeliveryMode | string;
  pushMode?: DeliveryMode | string;
  dailyHourUtc?: number;
};
export type ResolvedNotificationPolicy = NotificationPolicyRecord & {
  trigger: NotificationTriggerDefinition;
};
export type NotificationEventInput = {
  site: NotificationSite;
  triggerKey: string;
  recipientUserId: string;
  title: string;
  body: string;
  link?: string | null;
  actorImage?: string | null;
  metadata?: Record<string, unknown>;
};
export type PlannedDelivery = {
  channel: NotificationChannel;
  mode: Exclude<DeliveryMode, "OFF">;
  scheduledAt: Date;
};

const CHANNEL_MODE_FIELD: Record<
  NotificationChannel,
  keyof Pick<
    NotificationPolicyRecord,
    "inAppMode" | "emailMode" | "smsMode" | "pushMode"
  >
> = {
  IN_APP: "inAppMode",
  EMAIL: "emailMode",
  SMS: "smsMode",
  PUSH: "pushMode",
};

export function defineNotificationTrigger(
  definition: NotificationTriggerDefinition,
): NotificationTriggerDefinition {
  if (!NOTIFICATION_SITES.includes(definition.site))
    throw new Error(`Unsupported notification site: ${definition.site}`);
  if (!/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/.test(definition.key))
    throw new Error(`Invalid notification trigger key: ${definition.key}`);
  if (
    !definition.label.trim() ||
    !definition.description.trim() ||
    !definition.category.trim()
  )
    throw new Error(
      "Notification triggers require labels, descriptions, and categories.",
    );
  if (
    !definition.channels.length ||
    new Set(definition.channels).size !== definition.channels.length
  )
    throw new Error(
      `Notification trigger ${definition.key} must define unique channels.`,
    );
  for (const channel of definition.channels) {
    if (!NOTIFICATION_CHANNELS.includes(channel))
      throw new Error(`Unsupported notification channel: ${channel}`);
    const mode = definition.defaults[channel] ?? "OFF";
    if (!DELIVERY_MODES.includes(mode))
      throw new Error(`Unsupported delivery mode: ${mode}`);
    if (channel === "IN_APP" && mode === "DAILY")
      throw new Error("In-app notifications cannot use daily digest mode.");
  }
  return Object.freeze({
    ...definition,
    channels: Object.freeze([...definition.channels]),
    defaults: Object.freeze({ ...definition.defaults }),
  });
}

export function defaultPolicy(
  trigger: NotificationTriggerDefinition,
): NotificationPolicyRecord {
  const mode = (channel: NotificationChannel): DeliveryMode =>
    trigger.channels.includes(channel)
      ? (trigger.defaults[channel] ?? "OFF")
      : "OFF";
  return {
    site: trigger.site,
    triggerKey: trigger.key,
    enabled: true,
    inAppMode: mode("IN_APP"),
    emailMode: mode("EMAIL"),
    smsMode: mode("SMS"),
    pushMode: mode("PUSH"),
    dailyHourUtc: 13,
  };
}

export function resolveNotificationPolicy(
  trigger: NotificationTriggerDefinition,
  stored?: StoredNotificationPolicy | null,
): ResolvedNotificationPolicy {
  const fallback = defaultPolicy(trigger);
  const validMode = (
    value: unknown,
    fallbackMode: DeliveryMode,
  ): DeliveryMode =>
    typeof value === "string" && DELIVERY_MODES.includes(value as DeliveryMode)
      ? (value as DeliveryMode)
      : fallbackMode;
  const next: NotificationPolicyRecord = {
    ...fallback,
    enabled:
      typeof stored?.enabled === "boolean" ? stored.enabled : fallback.enabled,
    inAppMode: validMode(stored?.inAppMode, fallback.inAppMode),
    emailMode: validMode(stored?.emailMode, fallback.emailMode),
    smsMode: validMode(stored?.smsMode, fallback.smsMode),
    pushMode: validMode(stored?.pushMode, fallback.pushMode),
    dailyHourUtc: stored?.dailyHourUtc ?? fallback.dailyHourUtc,
    site: trigger.site,
    triggerKey: trigger.key,
  };
  for (const channel of NOTIFICATION_CHANNELS) {
    const field = CHANNEL_MODE_FIELD[channel];
    if (!trigger.channels.includes(channel)) next[field] = "OFF";
    if (!DELIVERY_MODES.includes(next[field])) next[field] = fallback[field];
  }
  if (next.inAppMode === "DAILY") next.inAppMode = "IMMEDIATE";
  next.dailyHourUtc =
    Number.isInteger(next.dailyHourUtc) &&
    next.dailyHourUtc >= 0 &&
    next.dailyHourUtc <= 23
      ? next.dailyHourUtc
      : fallback.dailyHourUtc;
  return { ...next, trigger };
}

export function nextDailyDelivery(now: Date, hourUtc: number): Date {
  const scheduled = new Date(now);
  scheduled.setUTCMinutes(0, 0, 0);
  scheduled.setUTCHours(hourUtc);
  if (scheduled <= now) scheduled.setUTCDate(scheduled.getUTCDate() + 1);
  return scheduled;
}

export function planNotificationDeliveries(
  policy: ResolvedNotificationPolicy,
  now = new Date(),
): PlannedDelivery[] {
  if (!policy.enabled) return [];
  return NOTIFICATION_CHANNELS.flatMap((channel) => {
    if (!policy.trigger.channels.includes(channel)) return [];
    const mode = policy[CHANNEL_MODE_FIELD[channel]];
    if (mode === "OFF") return [];
    return [
      {
        channel,
        mode,
        scheduledAt:
          mode === "DAILY"
            ? nextDailyDelivery(now, policy.dailyHourUtc)
            : new Date(now),
      },
    ];
  });
}

export function notificationPolicyFromForm(
  input: Record<string, string>,
): NotificationPolicyRecord {
  const site = input.site as NotificationSite;
  const triggerKey = (input.triggerKey ?? "").trim();
  if (
    !NOTIFICATION_SITES.includes(site) ||
    !/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/.test(triggerKey)
  )
    throw new Error("Invalid notification trigger.");
  const mode = (value: string, channel: NotificationChannel): DeliveryMode => {
    if (!DELIVERY_MODES.includes(value as DeliveryMode))
      throw new Error(`Invalid ${channel.toLowerCase()} delivery mode.`);
    if (channel === "IN_APP" && value === "DAILY")
      throw new Error("In-app notifications cannot use daily digest mode.");
    return value as DeliveryMode;
  };
  const dailyHourUtc = Number.parseInt(input.dailyHourUtc ?? "", 10);
  if (!Number.isInteger(dailyHourUtc) || dailyHourUtc < 0 || dailyHourUtc > 23)
    throw new Error("Daily delivery hour must be between 0 and 23 UTC.");
  return {
    site,
    triggerKey,
    enabled: input.enabled === "on" || input.enabled === "true",
    inAppMode: mode(input.inAppMode ?? "", "IN_APP"),
    emailMode: mode(input.emailMode ?? "", "EMAIL"),
    smsMode: mode(input.smsMode ?? "", "SMS"),
    pushMode: mode(input.pushMode ?? "", "PUSH"),
    dailyHourUtc,
  };
}

export type DigestItem = { title: string; body: string; link?: string | null };

export function renderDailyDigest(
  siteLabel: string,
  items: readonly DigestItem[],
) {
  const safeItems = items.slice(0, 50);
  const subject = `${siteLabel} daily update (${items.length})`;
  const text = [
    subject,
    "",
    ...safeItems.flatMap((item) => [
      item.title,
      item.body,
      item.link ?? "",
      "",
    ]),
  ]
    .join("\n")
    .trim();
  const smsItems = safeItems
    .slice(0, 3)
    .map((item) => item.title)
    .join("; ");
  const sms =
    `${siteLabel}: ${items.length} update${items.length === 1 ? "" : "s"}. ${smsItems}${items.length > 3 ? `; +${items.length - 3} more` : ""}`.slice(
      0,
      480,
    );
  return { subject, text, sms };
}
