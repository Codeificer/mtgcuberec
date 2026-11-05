import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getCoreDb, type Prisma } from "@repo/core-db";
import {
  rewardPointsForActivity,
  type RewardActivity,
} from "@repo/commerce-links";

const db = getCoreDb();
const shortText = z.string().trim().min(1).max(200);
const slugText = z
  .string()
  .trim()
  .toLowerCase()
  .min(2)
  .max(100)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const optionalUrl = z.string().url().max(1000).nullable().optional();

const watchItemSchema = z.object({
  gameSlug: slugText,
  catalogId: z.string().trim().min(1).max(200),
  cardName: shortText,
  setName: z.string().trim().max(200).default(""),
  collectorNumber: z.string().trim().max(60).default(""),
  imageUrl: optionalUrl,
  exactPrinting: z.boolean().default(true),
});

const searchSchema = z.object({
  name: z.string().trim().min(2).max(80),
  gameSlug: slugText.nullable().default(null),
  path: z
    .string()
    .trim()
    .min(1)
    .max(300)
    .regex(/^\/[a-z0-9/?=&%._-]+$/i),
  query: z.record(z.string().max(160)).default({}),
  notify: z.boolean().default(true),
});

const restockSchema = z.object({
  targetType: z.enum(["CARD", "PRINTING", "ACCESSORY"]),
  targetId: z.string().trim().min(1).max(200),
  gameSlug: slugText.nullable().default(null),
  label: shortText,
  path: z
    .string()
    .trim()
    .min(1)
    .max(300)
    .regex(/^\/[a-z0-9/?=&%._-]+$/i),
});

const buylistSchema = z.object({
  gameSlug: slugText,
  cardName: shortText,
  printingId: z.string().trim().max(200).default(""),
  condition: z.enum([
    "ANY",
    "NEAR_MINT",
    "LIGHTLY_PLAYED",
    "MODERATELY_PLAYED",
  ]),
  priceMinor: z.number().int().min(1).max(10_000_000),
  quantityWanted: z.number().int().min(1).max(999),
  currency: z.literal("USD").default("USD"),
});

const bundleSchema = z.object({
  name: z.string().trim().min(3).max(100),
  description: z.string().trim().min(10).max(1000),
  kind: z.enum(["DECK_CORE", "PLAYSET", "SET_LOT", "ACCESSORY_KIT"]),
  priceMinor: z.number().int().min(1).max(100_000_000),
  itemCount: z.number().int().min(1).max(500),
  currency: z.literal("USD").default("USD"),
});

export const marketplaceAccountActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("watchlist.add"), item: watchItemSchema }),
  z.object({ action: z.literal("watchlist.remove"), id: z.string().uuid() }),
  z.object({ action: z.literal("savedSearch.add"), search: searchSchema }),
  z.object({ action: z.literal("savedSearch.remove"), id: z.string().uuid() }),
  z.object({ action: z.literal("restock.add"), alert: restockSchema }),
  z.object({ action: z.literal("restock.remove"), id: z.string().uuid() }),
  z.object({
    action: z.literal("sellerFollow.toggle"),
    sellerSlug: slugText,
    sellerName: shortText,
  }),
  z.object({
    action: z.literal("preferences.update"),
    preferences: z.object({
      priority: z.enum([
        "CHEAPEST",
        "ORIGINAL",
        "FOIL",
        "BORDERLESS",
        "LANGUAGE",
      ]),
      languages: z
        .array(z.string().trim().toLowerCase().min(2).max(12))
        .min(1)
        .max(10),
      allowAlternates: z.boolean(),
    }),
  }),
  z.object({
    action: z.literal("releaseWaitlist.toggle"),
    releaseId: z.string().trim().min(1).max(160),
    releaseName: shortText,
    gameSlug: slugText,
  }),
  z.object({
    action: z.literal("tradeIn.create"),
    items: z
      .array(
        z.object({
          name: shortText,
          quantity: z.number().int().min(1).max(99),
          referencePriceMinor: z.number().int().min(0).max(10_000_000),
        }),
      )
      .min(1)
      .max(100),
  }),
  z.object({ action: z.literal("tradeIn.accept"), id: z.string().uuid() }),
  z.object({ action: z.literal("seller.buylist.add"), entry: buylistSchema }),
  z.object({
    action: z.literal("seller.buylist.remove"),
    id: z.string().uuid(),
  }),
  z.object({ action: z.literal("seller.bundle.add"), bundle: bundleSchema }),
  z.object({
    action: z.literal("seller.bundle.remove"),
    id: z.string().uuid(),
  }),
  z.object({
    action: z.literal("seller.announcement.add"),
    title: z.string().trim().min(3).max(100),
    message: z.string().trim().min(10).max(600),
    promotion: z.boolean().default(false),
  }),
]);

type AccountRow = Awaited<ReturnType<typeof ensureMarketplaceAccount>>;
type JsonRecord = Record<string, unknown>;

function records(value: unknown): JsonRecord[] {
  return Array.isArray(value)
    ? value.filter(
        (item): item is JsonRecord =>
          Boolean(item) && typeof item === "object" && !Array.isArray(item),
      )
    : [];
}

export async function ensureMarketplaceAccount(userId: string) {
  return db.tcgMarketplaceAccount.upsert({
    where: { userId },
    update: {},
    create: {
      userId,
      rewardPoints: 100,
      rewardLedger: [
        {
          id: randomUUID(),
          source: "PROMOTION",
          points: 100,
          label: "Welcome reward",
          createdAt: new Date().toISOString(),
        },
      ],
    },
  });
}

export function marketplaceAccountDto(account: AccountRow) {
  return {
    watchlist: records(account.watchlist),
    savedSearches: records(account.savedSearches),
    restockAlerts: records(account.restockAlerts),
    sellerFollows: records(account.sellerFollows),
    printingPreferences: account.printingPreferences,
    rewardPoints: account.rewardPoints,
    storeCreditMinor: account.storeCreditMinor,
    rewardLedger: records(account.rewardLedger),
    tradeIns: records(account.tradeIns),
    releaseWaitlists: records(account.releaseWaitlists),
    buylistEntries: records(account.buylistEntries),
    sellerBundles: records(account.sellerBundles),
    sellerAnnouncements: records(account.sellerAnnouncements),
    sellerSlug: account.sellerSlug,
  };
}

export async function sellerMarketplaceExtension(sellerSlug: string) {
  const account = await db.tcgMarketplaceAccount.findUnique({
    where: { sellerSlug },
    select: {
      buylistEntries: true,
      sellerBundles: true,
      sellerAnnouncements: true,
      verificationBadges: true,
    },
  });
  return account
    ? {
        buylistEntries: records(account.buylistEntries),
        bundles: records(account.sellerBundles),
        announcements: records(account.sellerAnnouncements),
        badges: [
          { key: "VERIFIED_SELLER", label: "Verified seller" },
          ...records(account.verificationBadges).filter(
            (badge) => badge.key !== "VERIFIED_SELLER",
          ),
        ],
      }
    : { buylistEntries: [], bundles: [], announcements: [], badges: [] };
}

export async function updateMarketplaceAccount(
  userId: string,
  rawAction: z.infer<typeof marketplaceAccountActionSchema>,
  sellerSlug?: string | null,
) {
  const account = await ensureMarketplaceAccount(userId);
  const now = new Date().toISOString();
  const id = randomUUID();
  const update: Record<string, unknown> = {};
  switch (rawAction.action) {
    case "watchlist.add": {
      const current = records(account.watchlist);
      const duplicate = current.find(
        (item) =>
          item.catalogId === rawAction.item.catalogId &&
          item.exactPrinting === rawAction.item.exactPrinting,
      );
      update.watchlist = duplicate
        ? current
        : [{ id, ...rawAction.item, createdAt: now }, ...current].slice(0, 500);
      break;
    }
    case "watchlist.remove":
      update.watchlist = records(account.watchlist).filter(
        (item) => item.id !== rawAction.id,
      );
      break;
    case "savedSearch.add":
      update.savedSearches = [
        {
          id,
          ...rawAction.search,
          lastCheckedAt: null,
          newMatchCount: 0,
          createdAt: now,
        },
        ...records(account.savedSearches),
      ].slice(0, 100);
      break;
    case "savedSearch.remove":
      update.savedSearches = records(account.savedSearches).filter(
        (item) => item.id !== rawAction.id,
      );
      break;
    case "restock.add": {
      const current = records(account.restockAlerts);
      update.restockAlerts = current.some(
        (item) =>
          item.targetType === rawAction.alert.targetType &&
          item.targetId === rawAction.alert.targetId,
      )
        ? current
        : [
            { id, ...rawAction.alert, wasAvailable: false, createdAt: now },
            ...current,
          ].slice(0, 200);
      break;
    }
    case "restock.remove":
      update.restockAlerts = records(account.restockAlerts).filter(
        (item) => item.id !== rawAction.id,
      );
      break;
    case "sellerFollow.toggle": {
      const current = records(account.sellerFollows);
      const exists = current.some(
        (item) => item.sellerSlug === rawAction.sellerSlug,
      );
      update.sellerFollows = exists
        ? current.filter((item) => item.sellerSlug !== rawAction.sellerSlug)
        : [
            {
              id,
              sellerSlug: rawAction.sellerSlug,
              sellerName: rawAction.sellerName,
              lastOfferIds: null,
              lastAnnouncementId: null,
              createdAt: now,
            },
            ...current,
          ];
      break;
    }
    case "preferences.update":
      update.printingPreferences = rawAction.preferences;
      break;
    case "releaseWaitlist.toggle": {
      const current = records(account.releaseWaitlists);
      const exists = current.some(
        (item) => item.releaseId === rawAction.releaseId,
      );
      update.releaseWaitlists = exists
        ? current.filter((item) => item.releaseId !== rawAction.releaseId)
        : [
            {
              id,
              releaseId: rawAction.releaseId,
              releaseName: rawAction.releaseName,
              gameSlug: rawAction.gameSlug,
              wasAvailable: false,
              createdAt: now,
            },
            ...current,
          ];
      break;
    }
    case "tradeIn.create": {
      const estimateMinor = Math.floor(
        rawAction.items.reduce(
          (sum, item) => sum + item.referencePriceMinor * item.quantity,
          0,
        ) * 0.65,
      );
      update.tradeIns = [
        {
          id,
          items: rawAction.items,
          estimateMinor,
          status: "QUOTED",
          createdAt: now,
        },
        ...records(account.tradeIns),
      ].slice(0, 50);
      break;
    }
    case "tradeIn.accept": {
      const tradeIns = records(account.tradeIns);
      const tradeIn = tradeIns.find(
        (item) => item.id === rawAction.id && item.status === "QUOTED",
      );
      if (!tradeIn) throw new Error("Trade-in quote is not available.");
      const credit = Math.max(0, Number(tradeIn.estimateMinor) || 0);
      update.tradeIns = tradeIns.map((item) =>
        item.id === rawAction.id
          ? { ...item, status: "CREDITED", creditedAt: now }
          : item,
      );
      update.storeCreditMinor = account.storeCreditMinor + credit;
      update.rewardLedger = [
        {
          id,
          source: "TRADE_IN",
          creditMinor: credit,
          label: "Trade-in credit",
          createdAt: now,
        },
        ...records(account.rewardLedger),
      ].slice(0, 200);
      break;
    }
    case "seller.buylist.add":
      update.buylistEntries = [
        { id, ...rawAction.entry, active: true, createdAt: now },
        ...records(account.buylistEntries),
      ].slice(0, 300);
      update.sellerSlug = sellerSlug;
      break;
    case "seller.buylist.remove":
      update.buylistEntries = records(account.buylistEntries).filter(
        (item) => item.id !== rawAction.id,
      );
      break;
    case "seller.bundle.add":
      update.sellerBundles = [
        { id, ...rawAction.bundle, active: true, createdAt: now },
        ...records(account.sellerBundles),
      ].slice(0, 100);
      update.sellerSlug = sellerSlug;
      break;
    case "seller.bundle.remove":
      update.sellerBundles = records(account.sellerBundles).filter(
        (item) => item.id !== rawAction.id,
      );
      break;
    case "seller.announcement.add":
      update.sellerAnnouncements = [
        {
          id,
          title: rawAction.title,
          message: rawAction.message,
          promotion: rawAction.promotion,
          createdAt: now,
        },
        ...records(account.sellerAnnouncements),
      ].slice(0, 50);
      update.sellerSlug = sellerSlug;
      break;
  }
  return db.tcgMarketplaceAccount.update({ where: { userId }, data: update });
}

export async function consumeStoreCredit(
  userId: string,
  requestedMinor: number,
) {
  const account = await ensureMarketplaceAccount(userId);
  const appliedMinor = Math.min(
    account.storeCreditMinor,
    Math.max(0, Math.trunc(requestedMinor)),
  );
  if (!appliedMinor) return 0;
  const now = new Date().toISOString();
  await db.tcgMarketplaceAccount.update({
    where: { userId },
    data: {
      storeCreditMinor: { decrement: appliedMinor },
      rewardLedger: [
        {
          id: randomUUID(),
          source: "CHECKOUT",
          creditMinor: -appliedMinor,
          label: "Marketplace checkout credit",
          createdAt: now,
        },
        ...records(account.rewardLedger),
      ].slice(0, 200) as Prisma.InputJsonValue,
    },
  });
  return appliedMinor;
}

export async function awardMarketplaceRewards(input: {
  userId: string;
  activity: RewardActivity;
  reference: string;
  purchaseSubtotalMinor?: number;
}) {
  const account = await ensureMarketplaceAccount(input.userId);
  const ledger = records(account.rewardLedger);
  if (ledger.some((entry) => entry.reference === input.reference)) return 0;
  const points = rewardPointsForActivity(
    input.activity,
    input.purchaseSubtotalMinor,
  );
  if (!points) return 0;
  await db.tcgMarketplaceAccount.update({
    where: { userId: input.userId },
    data: {
      rewardPoints: { increment: points },
      rewardLedger: [
        {
          id: randomUUID(),
          source: input.activity,
          points,
          reference: input.reference,
          label: input.activity.toLowerCase().replaceAll("_", " "),
          createdAt: new Date().toISOString(),
        },
        ...ledger,
      ].slice(0, 200) as Prisma.InputJsonValue,
    },
  });
  return points;
}
