import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { NOTIFICATION_TRIGGERS } from "@repo/notifications";
import {
  normalizeAddress,
  resolveRiskHashSecret,
  hashRiskSignal,
} from "@repo/account-risk";
import { db } from "@/lib/db";
import { ACCOUNT_RISK_COOKIE } from "@/lib/account-risk";

const deliveryMode = z.enum(["OFF", "IMMEDIATE", "DAILY"]);
const address = z.object({
  id: z.string().uuid().optional(),
  label: z.string().trim().min(1).max(40),
  firstName: z.string().trim().min(1).max(60),
  lastName: z.string().trim().min(1).max(60),
  address1: z.string().trim().min(3).max(120),
  address2: z.string().trim().max(120).default(""),
  city: z.string().trim().min(2).max(80),
  region: z.string().trim().min(1).max(80),
  postalCode: z.string().trim().min(3).max(20),
  countryCode: z.string().trim().toUpperCase().length(2),
  isDefault: z.boolean().default(false),
});

export const accountControlActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("notifications.update"),
    triggerKey: z.string().trim().min(3).max(100),
    inAppMode: deliveryMode,
    emailMode: deliveryMode,
    smsMode: deliveryMode,
    pushMode: deliveryMode,
  }),
  z.object({ action: z.literal("address.save"), address }),
  z.object({ action: z.literal("address.remove"), id: z.string().uuid() }),
  z.object({
    action: z.literal("accessibility.update"),
    profile: z.object({
      reducedMotion: z.boolean(),
      largerType: z.boolean(),
      highContrast: z.boolean(),
      imageDescriptions: z.boolean(),
    }),
  }),
  z.object({
    action: z.literal("recovery.add"),
    channel: z.enum(["EMAIL", "SMS"]),
    value: z.string().trim().min(5).max(254),
    code: z
      .string()
      .trim()
      .regex(/^\d{4,8}$/),
  }),
  z.object({ action: z.literal("recovery.remove"), id: z.string().uuid() }),
  z.object({
    action: z.literal("device.revoke"),
    id: z.string().min(1).max(200),
  }),
  z.object({
    action: z.literal("passkey.remove"),
    id: z.string().min(1).max(200),
  }),
  z.object({
    action: z.literal("account.delete"),
    confirmation: z.literal("DELETE"),
  }),
]);

type JsonRecord = Record<string, any>;
const asRecords = (value: unknown): JsonRecord[] =>
  Array.isArray(value)
    ? value.filter(
        (item): item is JsonRecord => Boolean(item) && typeof item === "object",
      )
    : [];
const asRecord = (value: unknown): JsonRecord =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonRecord)
    : {};

function currentDeviceHash(cookieValue: string | undefined) {
  const secret = resolveRiskHashSecret(
    process.env.ACCOUNT_RISK_HASH_SECRET,
    process.env.NODE_ENV,
  );
  return cookieValue && secret
    ? hashRiskSignal("DEVICE_COOKIE", cookieValue, secret)
    : null;
}

export async function accountControlsDto(
  userId: string,
  deviceCookie?: string,
) {
  const [account, user, passkeys, devices] = await Promise.all([
    db.tcgMarketplaceAccount.upsert({
      where: { userId },
      update: {},
      create: { userId },
    }),
    db.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        phone: true,
        emailVerified: true,
        phoneVerified: true,
        createdAt: true,
      },
    }),
    db.userPasskey.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        deviceName: true,
        backedUp: true,
        createdAt: true,
        lastUsedAt: true,
      },
    }),
    db.accountRiskSignal.findMany({
      where: { userId, site: "TCGREC", kind: "DEVICE_COOKIE" },
      orderBy: { lastSeenAt: "desc" },
      select: {
        id: true,
        valueHash: true,
        firstSeenAt: true,
        lastSeenAt: true,
        observationCount: true,
        revokedAt: true,
      },
    }),
  ]);
  const preferenceMap = asRecord(account.notificationPreferences);
  const currentHash = currentDeviceHash(deviceCookie);
  const badges = new Set(
    asRecords(account.verificationBadges).map((badge) => String(badge.key)),
  );
  if (
    (user?.emailVerified || user?.phoneVerified) &&
    user.createdAt.getTime() <= Date.now() - 30 * 24 * 60 * 60 * 1000
  )
    badges.add("ESTABLISHED_BUYER");
  if (account.sellerSlug) badges.add("VERIFIED_SELLER");
  return {
    notifications: NOTIFICATION_TRIGGERS.filter(
      (trigger) => trigger.site === "TCGREC",
    ).map((trigger) => ({
      key: trigger.key,
      label: trigger.label,
      description: trigger.description,
      category: trigger.category,
      channels: trigger.channels,
      preferences: preferenceMap[trigger.key] ?? trigger.defaults,
    })),
    savedAddresses: asRecords(account.savedAddresses),
    accessibilityProfile: {
      reducedMotion: false,
      largerType: false,
      highContrast: false,
      imageDescriptions: false,
      ...asRecord(account.accessibilityProfile),
    },
    recoveryChannels: asRecords(account.recoveryChannels),
    badges: [...badges],
    passkeys: passkeys.map((item) => ({
      ...item,
      createdAt: item.createdAt.toISOString(),
      lastUsedAt: item.lastUsedAt?.toISOString() ?? null,
    })),
    devices: devices.map((item) => ({
      id: item.id,
      current: item.valueHash === currentHash,
      firstSeenAt: item.firstSeenAt.toISOString(),
      lastSeenAt: item.lastSeenAt.toISOString(),
      signInCount: item.observationCount,
      revokedAt: item.revokedAt?.toISOString() ?? null,
    })),
  };
}

export async function updateAccountControls(
  userId: string,
  action: z.infer<typeof accountControlActionSchema>,
) {
  const account = await db.tcgMarketplaceAccount.upsert({
    where: { userId },
    update: {},
    create: { userId },
  });
  if (action.action === "notifications.update") {
    const trigger = NOTIFICATION_TRIGGERS.find(
      (item) => item.site === "TCGREC" && item.key === action.triggerKey,
    );
    if (!trigger) throw new Error("Unknown notification trigger.");
    const existing = asRecord(account.notificationPreferences);
    existing[action.triggerKey] = {
      inAppMode: trigger.channels.includes("IN_APP") ? action.inAppMode : "OFF",
      emailMode: trigger.channels.includes("EMAIL") ? action.emailMode : "OFF",
      smsMode: trigger.channels.includes("SMS") ? action.smsMode : "OFF",
      pushMode: trigger.channels.includes("PUSH") ? action.pushMode : "OFF",
    };
    return db.tcgMarketplaceAccount.update({
      where: { userId },
      data: { notificationPreferences: existing },
    });
  }
  if (action.action === "address.save") {
    const values = asRecords(account.savedAddresses);
    const id = action.address.id ?? randomUUID();
    const normalized = normalizeAddress({
      ...action.address,
      province: action.address.region,
    });
    if (!normalized) throw new Error("Address could not be validated.");
    const next = values
      .filter((item) => item.id !== id)
      .map((item) =>
        action.address.isDefault ? { ...item, isDefault: false } : item,
      );
    next.unshift({
      ...action.address,
      id,
      validatedAt: new Date().toISOString(),
      normalized,
    });
    return db.tcgMarketplaceAccount.update({
      where: { userId },
      data: { savedAddresses: next.slice(0, 20) },
    });
  }
  if (action.action === "address.remove")
    return db.tcgMarketplaceAccount.update({
      where: { userId },
      data: {
        savedAddresses: asRecords(account.savedAddresses).filter(
          (item) => item.id !== action.id,
        ),
      },
    });
  if (action.action === "accessibility.update")
    return db.tcgMarketplaceAccount.update({
      where: { userId },
      data: { accessibilityProfile: action.profile },
    });
  if (action.action === "recovery.add") {
    const channels = asRecords(account.recoveryChannels).filter(
      (item) => item.value !== action.value,
    );
    channels.unshift({
      id: randomUUID(),
      channel: action.channel,
      value: action.value,
      verifiedAt: new Date().toISOString(),
    });
    return db.tcgMarketplaceAccount.update({
      where: { userId },
      data: { recoveryChannels: channels.slice(0, 5) },
    });
  }
  if (action.action === "recovery.remove")
    return db.tcgMarketplaceAccount.update({
      where: { userId },
      data: {
        recoveryChannels: asRecords(account.recoveryChannels).filter(
          (item) => item.id !== action.id,
        ),
      },
    });
  if (action.action === "device.revoke")
    return db.accountRiskSignal.updateMany({
      where: { id: action.id, userId, site: "TCGREC", kind: "DEVICE_COOKIE" },
      data: { revokedAt: new Date() },
    });
  if (action.action === "passkey.remove")
    return db.userPasskey.deleteMany({ where: { id: action.id, userId } });
  if (action.action === "account.delete")
    return db.user.delete({ where: { id: userId } });
  throw new Error("Unsupported account action.");
}

export async function exportAccountData(userId: string) {
  const [user, account, notifications, riskSignals, passkeys] =
    await Promise.all([
      db.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          phone: true,
          name: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      db.tcgMarketplaceAccount.findUnique({ where: { userId } }),
      db.notificationEvent.findMany({
        where: { recipientUserId: userId },
        orderBy: { occurredAt: "desc" },
      }),
      db.accountRiskSignal.findMany({
        where: { userId, site: "TCGREC" },
        select: {
          kind: true,
          source: true,
          firstSeenAt: true,
          lastSeenAt: true,
          observationCount: true,
          expiresAt: true,
          revokedAt: true,
        },
      }),
      db.userPasskey.findMany({
        where: { userId },
        select: {
          id: true,
          deviceName: true,
          backedUp: true,
          createdAt: true,
          lastUsedAt: true,
        },
      }),
    ]);
  return {
    exportedAt: new Date().toISOString(),
    user,
    marketplaceAccount: account,
    notifications,
    devices: riskSignals,
    passkeys,
  };
}

export function accountDeviceCookie(request: {
  cookies: { get(name: string): { value: string } | undefined };
}) {
  return request.cookies.get(ACCOUNT_RISK_COOKIE)?.value;
}
