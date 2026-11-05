import { z } from "zod";
import {
  ACCESSORY_CATEGORIES,
  type AccessoryCategoryHandle,
} from "@repo/commerce-links";

export const SELLER_STATUSES = [
  "PENDING",
  "ACTIVE",
  "PAUSED",
  "SUSPENDED",
  "CLOSED",
] as const;
export const OFFER_STATUSES = [
  "DRAFT",
  "ACTIVE",
  "PAUSED",
  "SOLD_OUT",
  "REMOVED",
  "MODERATION_HOLD",
] as const;
export const RESERVATION_STATES = [
  "ACTIVE",
  "CONVERTED",
  "RELEASED",
  "EXPIRED",
] as const;
export const CARD_FINISHES = ["NONFOIL", "FOIL", "ETCHED"] as const;
export const CARD_CONDITIONS = [
  "NEAR_MINT",
  "LIGHTLY_PLAYED",
  "MODERATELY_PLAYED",
  "HEAVILY_PLAYED",
  "DAMAGED",
] as const;
export const INVENTORY_PROVENANCE = [
  "MANUAL",
  "COLLECTION",
  "DECK",
  "SHOPPING_LIST",
  "SAVED_LIST",
  "CUBE_LIST",
] as const;
export const ADJUSTMENT_REASONS = [
  "IMPORT",
  "MANUAL_CORRECTION",
  "RESERVATION",
  "RELEASE",
  "SALE",
  "CANCELLATION",
  "REFUND",
  "RETURN",
  "MODERATOR_ADJUSTMENT",
] as const;
export const PAYOUT_STATES = [
  "PENDING",
  "HELD",
  "READY",
  "PAID",
  "FAILED",
  "REVERSED",
] as const;
export const SELLER_ORDER_STATES = [
  "PENDING",
  "PAID",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
  "REFUNDED",
  "DISPUTED",
] as const;
export const MARKETPLACE_CASE_CATEGORIES = [
  "ITEM_NOT_RECEIVED",
  "ITEM_NOT_AS_DESCRIBED",
  "DAMAGED_ITEM",
  "COUNTERFEIT_CONCERN",
  "CANCELLATION",
  "REFUND",
  "PAYMENT_OR_SCAM_CONCERN",
  "OTHER",
] as const;
export const MARKETPLACE_CASE_STATUSES = [
  "OPEN",
  "AWAITING_BUYER",
  "AWAITING_SELLER",
  "UNDER_REVIEW",
  "RESOLVED",
  "CLOSED",
] as const;
export const MARKETPLACE_CASE_PRIORITIES = [
  "LOW",
  "NORMAL",
  "HIGH",
  "URGENT",
] as const;
export const COUPON_STATUSES = ["ACTIVE", "PAUSED"] as const;
export const COUPON_DISCOUNT_TYPES = ["PERCENTAGE", "FIXED"] as const;
export const COUPON_SCOPES = ["SHOP", "OFFERS"] as const;

export const sellerStatusSchema = z.enum(SELLER_STATUSES);
export const offerStatusSchema = z.enum(OFFER_STATUSES);
export const reservationStateSchema = z.enum(RESERVATION_STATES);
export const cardFinishSchema = z.enum(CARD_FINISHES);
export const cardConditionSchema = z.enum(CARD_CONDITIONS);
export const inventoryProvenanceSchema = z.enum(INVENTORY_PROVENANCE);
export const payoutStateSchema = z.enum(PAYOUT_STATES);
export const sellerOrderStateSchema = z.enum(SELLER_ORDER_STATES);
export const marketplaceCaseCategorySchema = z.enum(
  MARKETPLACE_CASE_CATEGORIES,
);
export const marketplaceCaseStatusSchema = z.enum(MARKETPLACE_CASE_STATUSES);
export const marketplaceCasePrioritySchema = z.enum(
  MARKETPLACE_CASE_PRIORITIES,
);
export const couponStatusSchema = z.enum(COUPON_STATUSES);
export const couponDiscountTypeSchema = z.enum(COUPON_DISCOUNT_TYPES);
export const couponScopeSchema = z.enum(COUPON_SCOPES);
export const currencySchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/);
export const idempotencyKeySchema = z
  .string()
  .trim()
  .min(16)
  .max(128)
  .regex(/^[A-Za-z0-9:_-]+$/);
export const opaqueIdSchema = z
  .string()
  .trim()
  .min(8)
  .max(128)
  .regex(/^[A-Za-z0-9_-]+$/);
export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const quantitySchema = z.number().int().min(1).max(999);
export const minorAmountSchema = z.number().int().min(0).max(100_000_000);
export const languageSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2)
  .max(12)
  .regex(/^[a-z-]+$/);

export type SellerStatus = z.infer<typeof sellerStatusSchema>;
export type OfferStatus = z.infer<typeof offerStatusSchema>;
export type CardFinish = z.infer<typeof cardFinishSchema>;
export type CardCondition = z.infer<typeof cardConditionSchema>;
export type SellerOrderState = z.infer<typeof sellerOrderStateSchema>;
export type MarketplaceCaseCategory = z.infer<
  typeof marketplaceCaseCategorySchema
>;
export type MarketplaceCaseStatus = z.infer<typeof marketplaceCaseStatusSchema>;
export type MarketplaceCasePriority = z.infer<
  typeof marketplaceCasePrioritySchema
>;

const accessoryCategoryHandles = ACCESSORY_CATEGORIES.map(
  (category) => category.handle,
) as [AccessoryCategoryHandle, ...AccessoryCategoryHandle[]];
export const accessoryCategorySchema = z.enum(accessoryCategoryHandles);

export const catalogSnapshotSchema = z.object({
  itemType: z.enum(["CARD", "ACCESSORY"]).default("CARD"),
  gameSlug: slugSchema,
  catalogProvider: z.enum(["scryfall", "seller"]),
  providerPrintingId: z.string().trim().min(1).max(200),
  cardName: z.string().trim().min(1).max(200),
  cardSlug: slugSchema,
  setCode: z.string().trim().toLowerCase().min(1).max(40),
  setName: z.string().trim().min(1).max(200),
  collectorNumber: z.string().trim().min(1).max(40),
  imageUrl: z.string().url().max(1000).nullable().optional(),
  accessoryCategory: accessoryCategorySchema.nullable().optional(),
  description: z.string().trim().max(2000).nullable().optional(),
});

export const shipFromAddressSchema = z.object({
  name: z.string().trim().min(2).max(120),
  company: z.string().trim().max(120).optional(),
  street1: z.string().trim().min(3).max(120),
  street2: z.string().trim().max(120).optional(),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  zip: z.string().trim().min(3).max(20),
  country: z.string().trim().toUpperCase().length(2),
  phone: z.string().trim().max(30).optional(),
  email: z.string().trim().email().max(254).optional(),
});

export const sellerOnboardingSchema = z.object({
  slug: slugSchema,
  displayName: z.string().trim().min(2).max(80),
  countryCode: z.string().trim().toUpperCase().length(2),
  defaultCurrency: currencySchema.default("USD"),
  termsVersion: z.string().trim().min(1).max(40),
  acceptsTerms: z.literal(true),
  acceptsProhibitedItems: z.literal(true),
  confirmsEligibility: z.literal(true),
  returnPolicy: z.string().trim().min(10).max(2000),
  customerServiceEmail: z.string().trim().email().max(254),
  shipFromAddress: shipFromAddressSchema,
});

export const sellerShipFromAddressUpdateSchema = z.object({
  shipFromAddress: shipFromAddressSchema,
});

export const shippingServiceSchema = z.object({
  code: slugSchema,
  name: z.string().trim().min(2).max(80),
  tracked: z.boolean(),
  baseAmountMinor: minorAmountSchema,
  incrementalAmountMinor: minorAmountSchema,
  freeShippingThresholdMinor: minorAmountSchema.nullable().default(null),
});

export const shippingProfileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  originCountry: z.string().trim().toUpperCase().length(2),
  originRegion: z.string().trim().min(1).max(80),
  destinations: z
    .array(z.string().trim().toUpperCase().length(2))
    .min(1)
    .max(30),
  handlingDays: z.number().int().min(0).max(30),
  services: z.array(shippingServiceSchema).min(1).max(10),
  active: z.boolean().default(true),
});

const inventoryCommonSchema = z.object({
  condition: cardConditionSchema,
  conditionNotes: z.string().trim().max(1000).nullable().optional(),
  quantity: quantitySchema,
  provenance: inventoryProvenanceSchema,
  sourceReference: z.string().trim().max(200).nullable().optional(),
  sourceItemReference: z.string().trim().max(200).nullable().optional(),
  photoUrls: z.array(z.string().url().max(1000)).max(6).default([]),
});

export const cardInventoryInputSchema = inventoryCommonSchema.extend({
  itemType: z.literal("CARD").default("CARD"),
  catalog: catalogSnapshotSchema.extend({
    itemType: z.literal("CARD").default("CARD"),
    catalogProvider: z.literal("scryfall"),
    providerPrintingId: z.string().uuid(),
  }),
  finish: cardFinishSchema,
  language: languageSchema.default("en"),
});

export const accessoryInventoryInputSchema = inventoryCommonSchema.extend({
  itemType: z.literal("ACCESSORY"),
  accessory: z.object({
    category: accessoryCategorySchema,
    title: z.string().trim().min(2).max(200),
    description: z.string().trim().min(10).max(2000),
  }),
});

export const inventoryInputSchema = z.union([
  accessoryInventoryInputSchema,
  cardInventoryInputSchema,
]);

export const inventoryUpdateSchema = z.object({
  quantityDelta: z
    .number()
    .int()
    .min(-999)
    .max(999)
    .refine((value) => value !== 0),
  reason: z.enum(ADJUSTMENT_REASONS),
  version: z.number().int().min(1),
});

export const inventoryPhotoUpdateSchema = z.object({
  photoUrls: z.array(z.string().url().max(1000)).max(6),
  version: z.number().int().min(1),
});

export const offerInputSchema = z
  .object({
    inventoryItemId: opaqueIdSchema,
    unitPriceMinor: minorAmountSchema.min(1),
    currency: currencySchema,
    minimumQuantity: quantitySchema.default(1),
    maximumQuantity: quantitySchema.default(99),
    shippingProfileId: opaqueIdSchema,
  })
  .refine((value) => value.maximumQuantity >= value.minimumQuantity, {
    message: "Maximum quantity must not be below the minimum.",
    path: ["maximumQuantity"],
  });

export const offerUpdateSchema = z.object({
  unitPriceMinor: minorAmountSchema.min(1).optional(),
  minimumQuantity: quantitySchema.optional(),
  maximumQuantity: quantitySchema.optional(),
  shippingProfileId: opaqueIdSchema.optional(),
  version: z.number().int().min(1),
});

export const offerBulkActionSchema = z.object({
  offerIds: z.array(opaqueIdSchema).min(1).max(100),
  action: z.enum([
    "PUBLISH",
    "PAUSE",
    "REMOVE",
    "SET_PRICE",
    "ADJUST_PRICE_PERCENT",
  ]),
  unitPriceMinor: minorAmountSchema.min(1).optional(),
  percentage: z.number().min(-50).max(100).optional(),
});

export const importRequestSchema = z.object({
  mode: z.enum(["ADD_INVENTORY", "ADD_DRAFT_OFFERS", "UPDATE_EXISTING"]),
  rows: z
    .array(
      z.intersection(
        inventoryInputSchema,
        z.object({
          importRowKey: z.string().trim().min(1).max(120),
          unitPriceMinor: minorAmountSchema.min(1).optional(),
          currency: currencySchema.optional(),
          shippingProfileId: opaqueIdSchema.optional(),
        }),
      ),
    )
    .min(1)
    .max(100),
});

export const marketplaceCartItemSchema = z.object({
  offerId: opaqueIdSchema,
  quantity: quantitySchema,
  expectedVersion: z.number().int().min(1).optional(),
  attribution: z
    .object({
      source: z.literal("CMS_AFFILIATE"),
      code: slugSchema,
      landingPath: z
        .string()
        .trim()
        .min(1)
        .max(300)
        .regex(/^\/[a-z0-9/?=&%._-]+$/i),
    })
    .optional(),
});

export const marketplaceCartUpdateSchema = z.object({
  quantity: quantitySchema,
});

export const marketplaceMassEntrySchema = z.object({
  entries: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(200),
        quantity: z.number().int().min(1).max(99),
      }),
    )
    .min(1)
    .max(50),
  finishes: z.array(cardFinishSchema).min(1).max(3),
  conditions: z.array(cardConditionSchema).min(1).max(5),
});

export const couponCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(3)
  .max(32)
  .regex(/^[A-Z0-9]+(?:[-_][A-Z0-9]+)*$/);

export const couponInputSchema = z
  .object({
    code: couponCodeSchema,
    name: z.string().trim().min(3).max(80),
    discountType: couponDiscountTypeSchema,
    discountValue: z.number().int().min(1).max(100_000_000),
    currency: currencySchema.default("USD"),
    scope: couponScopeSchema,
    offerIds: z.array(opaqueIdSchema).max(100).default([]),
    minimumSubtotalMinor: minorAmountSchema.default(0),
    maximumDiscountMinor: minorAmountSchema.nullable().default(null),
    startsAt: z.string().datetime().nullable().default(null),
    endsAt: z.string().datetime().nullable().default(null),
    redemptionLimit: z
      .number()
      .int()
      .min(1)
      .max(1_000_000)
      .nullable()
      .default(null),
    perBuyerLimit: z.number().int().min(1).max(100).default(1),
    freeShipping: z.boolean().default(false),
  })
  .superRefine((value, context) => {
    if (value.discountType === "PERCENTAGE" && value.discountValue > 10_000)
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["discountValue"],
        message: "Percentage discounts cannot exceed 100%.",
      });
    if (value.scope === "OFFERS" && value.offerIds.length === 0)
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["offerIds"],
        message: "Choose at least one listing for a listing coupon.",
      });
    if (value.scope === "SHOP" && value.offerIds.length > 0)
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["offerIds"],
        message: "Shop-wide coupons cannot contain listing targets.",
      });
    if (
      value.startsAt &&
      value.endsAt &&
      new Date(value.endsAt).getTime() <= new Date(value.startsAt).getTime()
    )
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endsAt"],
        message: "The end date must be after the start date.",
      });
  });

export const couponActionSchema = z.object({
  status: couponStatusSchema,
  version: z.number().int().min(1),
});

export const couponQuoteSchema = z.object({
  cartReference: opaqueIdSchema,
  sellerId: opaqueIdSchema,
  code: couponCodeSchema,
});

export const marketplaceCheckoutSchema = z.object({
  cartReference: opaqueIdSchema,
  sellerId: opaqueIdSchema,
  email: z.string().trim().email().max(254),
  firstName: z.string().trim().min(1).max(60),
  lastName: z.string().trim().min(1).max(60),
  address1: z.string().trim().min(3).max(120),
  address2: z.string().trim().max(120).default(""),
  city: z.string().trim().min(2).max(80),
  region: z.string().trim().min(1).max(80),
  postalCode: z.string().trim().min(3).max(20),
  countryCode: z.string().trim().toUpperCase().length(2),
  shippingServiceCode: slugSchema,
  confirmedTotalMinor: minorAmountSchema,
  couponCode: couponCodeSchema.optional(),
});

export const fulfillmentUpdateSchema = z.object({
  sellerOrderNumber: z.string().trim().min(6).max(40),
  carrier: z.string().trim().min(2).max(80),
  trackingNumber: z.string().trim().min(3).max(120),
});

export const inventoryOperationsSchema = z.object({
  inventoryItemIds: z.array(opaqueIdSchema).min(1).max(100),
  condition: cardConditionSchema.optional(),
  quantity: z.number().int().min(0).max(999).optional(),
  unitPriceMinor: minorAmountSchema.min(1).optional(),
  listingState: z.enum(["ACTIVE", "PAUSED", "DRAFT"]).optional(),
  acquisitionCostMinor: minorAmountSchema.optional(),
  inboundShippingMinor: minorAmountSchema.optional(),
  costAdjustmentMinor: z
    .number()
    .int()
    .min(-100_000_000)
    .max(100_000_000)
    .optional(),
  storageLocation: z.string().trim().max(80).nullable().optional(),
});

export const repricingRuleSchema = z.object({
  offerIds: z.array(opaqueIdSchema).min(1).max(100),
  strategy: z.enum(["INTERNAL_LOWEST", "REFERENCE_PERCENT", "MINIMUM_MARGIN"]),
  adjustmentBasisPoints: z.number().int().min(-5000).max(5000).default(0),
  minimumMarginBasisPoints: z.number().int().min(0).max(9500).default(0),
  minimumPriceMinor: minorAmountSchema.min(1).default(1),
  enabled: z.boolean().default(true),
  runNow: z.boolean().default(false),
});

export const vacationModeSchema = z.object({
  enabled: z.boolean(),
  message: z.string().trim().max(240).default(""),
});

export const shippingRateRequestSchema = z.object({
  sellerOrderNumber: z.string().trim().min(6).max(40),
  fromAddress: shipFromAddressSchema,
  parcel: z.object({
    length: z.number().min(0.1).max(120),
    width: z.number().min(0.1).max(120),
    height: z.number().min(0.1).max(120),
    weight: z.number().min(0.1).max(1120),
  }),
});
export const shippingLabelPurchaseSchema = z.object({
  sellerOrderNumber: z.string().trim().min(6).max(40),
  shipmentId: z.string().trim().startsWith("shp_").max(120),
  rateId: z.string().trim().min(3).max(120),
});

const orderVideoMetadataSchema = z.object({
  sellerOrderId: opaqueIdSchema,
  url: z.string().url().max(2048),
  objectKey: z.string().trim().min(8).max(500),
  originalFilename: z.string().trim().min(1).max(200),
  mimeType: z.enum([
    "video/mp4",
    "video/webm",
    "video/quicktime",
    "video/x-m4v",
  ]),
  sizeBytes: z
    .number()
    .int()
    .min(1)
    .max(100 * 1024 * 1024),
});

export const packingVideoInputSchema = orderVideoMetadataSchema.extend({
  shareWithBuyer: z.boolean().default(false),
});

export const packingVideoSharingSchema = z.object({
  sellerOrderId: opaqueIdSchema,
  shareWithBuyer: z.boolean(),
});

export const returnResolutionSchema = z.object({
  sellerOrderNumber: z.string().trim().min(6).max(40),
  action: z.enum([
    "AUTHORIZE",
    "RECEIVE",
    "PARTIAL_REFUND",
    "FULL_REFUND",
    "DENY",
  ]),
  amountMinor: minorAmountSchema.optional(),
  inspectionNotes: z.string().trim().max(2000).default(""),
  restockQuantity: z.number().int().min(0).max(999).default(0),
});

export function calculateInventoryProfitMinor(input: {
  salePriceMinor: number;
  acquisitionCostMinor?: number;
  feeMinor?: number;
  outboundShippingMinor?: number;
  inboundShippingMinor?: number;
  adjustmentMinor?: number;
}) {
  return (
    Math.trunc(input.salePriceMinor) -
    Math.trunc(input.acquisitionCostMinor ?? 0) -
    Math.trunc(input.feeMinor ?? 0) -
    Math.trunc(input.outboundShippingMinor ?? 0) -
    Math.trunc(input.inboundShippingMinor ?? 0) -
    Math.trunc(input.adjustmentMinor ?? 0)
  );
}

export function priceForRepricingRule(input: {
  strategy: "INTERNAL_LOWEST" | "REFERENCE_PERCENT" | "MINIMUM_MARGIN";
  currentPriceMinor: number;
  internalLowestMinor?: number | null;
  referencePriceMinor?: number | null;
  costMinor: number;
  adjustmentBasisPoints: number;
  minimumMarginBasisPoints: number;
  minimumPriceMinor: number;
  feeBasisPoints?: number;
}) {
  const marginFloor = Math.ceil(
    input.costMinor /
      Math.max(
        0.05,
        1 -
          input.minimumMarginBasisPoints / 10_000 -
          (input.feeBasisPoints ?? 0) / 10_000,
      ),
  );
  const basis =
    input.strategy === "INTERNAL_LOWEST"
      ? (input.internalLowestMinor ?? input.currentPriceMinor)
      : input.strategy === "REFERENCE_PERCENT"
        ? (input.referencePriceMinor ?? input.currentPriceMinor)
        : marginFloor;
  const adjusted =
    input.strategy === "MINIMUM_MARGIN"
      ? basis
      : Math.round(basis * (1 + input.adjustmentBasisPoints / 10_000));
  return Math.max(1, input.minimumPriceMinor, marginFloor, adjusted);
}

export const marketplaceReportInputSchema = z.object({
  targetType: z.enum(["OFFER", "SELLER", "ORDER"]),
  targetId: opaqueIdSchema,
  reason: z.enum([
    "MISREPRESENTED",
    "PROHIBITED_ITEM",
    "SUSPICIOUS_PRICE",
    "HARASSMENT",
    "ORDER_PROBLEM",
    "OTHER",
  ]),
  details: z.string().trim().min(10).max(2000),
});

export const marketplaceOrderRequestSchema = z.object({
  orderId: opaqueIdSchema,
  requestType: z.enum(["CANCELLATION", "REFUND"]),
  reason: z.string().trim().min(10).max(2000),
});

export const sellerFeedbackInputSchema = z.object({
  sellerOrderId: opaqueIdSchema,
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(10).max(1000),
  itemAsDescribed: z.boolean(),
  confirmsReceipt: z.literal(true),
});

export const unpackingVideoInputSchema = z.object({
  sellerOrderId: opaqueIdSchema,
  url: z.string().url().max(2000),
  objectKey: z.string().trim().min(12).max(500),
  originalFilename: z.string().trim().min(1).max(200),
  mimeType: z.enum([
    "video/mp4",
    "video/webm",
    "video/quicktime",
    "video/x-m4v",
  ]),
  sizeBytes: z
    .number()
    .int()
    .min(1)
    .max(100 * 1024 * 1024),
});

export const marketplaceCaseCreateSchema = z.object({
  sellerOrderId: opaqueIdSchema,
  category: marketplaceCaseCategorySchema,
  subject: z.string().trim().min(5).max(160),
  message: z.string().trim().min(20).max(4000),
});

export const marketplaceCaseMessageSchema = z.object({
  caseId: opaqueIdSchema,
  message: z.string().trim().min(2).max(4000),
});

export const marketplaceCaseAdminUpdateSchema = z.object({
  caseId: opaqueIdSchema,
  action: z.enum([
    "MESSAGE",
    "REQUEST_BUYER",
    "REQUEST_SELLER",
    "REVIEW",
    "RESOLVE",
    "CLOSE",
    "REOPEN",
    "SCAN_RISK",
  ]),
  message: z.string().trim().max(4000).default(""),
  resolution: z.string().trim().max(4000).default(""),
  priority: marketplaceCasePrioritySchema.optional(),
  buyerMetadata: z
    .object({
      accountAgeDays: z.number().int().min(0).max(36_500),
      emailVerified: z.boolean(),
      phoneVerified: z.boolean(),
      banned: z.boolean(),
      abuseFlagged: z.boolean(),
    })
    .optional(),
});

export type MarketplaceCaseCreateInput = z.infer<
  typeof marketplaceCaseCreateSchema
>;
export type MarketplaceCaseMessageInput = z.infer<
  typeof marketplaceCaseMessageSchema
>;

export type SellerFeedbackInput = z.infer<typeof sellerFeedbackInputSchema>;
export type UnpackingVideoInput = z.infer<typeof unpackingVideoInputSchema>;

export type PublicSellerFeedbackDto = {
  id: string;
  rating: number;
  comment: string;
  itemAsDescribed: boolean;
  createdAt: string;
};

export function canLeaveSellerFeedback(
  state: SellerOrderState,
  hasFeedback: boolean,
): boolean {
  return !hasFeedback && (state === "SHIPPED" || state === "DELIVERED");
}

export type CatalogSnapshot = z.infer<typeof catalogSnapshotSchema>;
export type SellerOnboardingInput = z.infer<typeof sellerOnboardingSchema>;
export type ShippingProfileInput = z.infer<typeof shippingProfileSchema>;
export type InventoryInput = z.infer<typeof inventoryInputSchema>;
export type OfferInput = z.infer<typeof offerInputSchema>;
export type CouponInput = z.infer<typeof couponInputSchema>;
export type MarketplaceCheckoutInput = z.infer<
  typeof marketplaceCheckoutSchema
>;

export function calculateCouponDiscountMinor(input: {
  eligibleSubtotalMinor: number;
  discountType: "PERCENTAGE" | "FIXED";
  discountValue: number;
  maximumDiscountMinor?: number | null;
}): number {
  const eligibleSubtotalMinor = Math.max(
    0,
    Math.trunc(input.eligibleSubtotalMinor),
  );
  const calculated =
    input.discountType === "PERCENTAGE"
      ? Math.floor(
          (eligibleSubtotalMinor * Math.trunc(input.discountValue)) / 10_000,
        )
      : Math.trunc(input.discountValue);
  return Math.min(
    eligibleSubtotalMinor,
    Math.max(
      0,
      input.maximumDiscountMinor === null ||
        input.maximumDiscountMinor === undefined
        ? calculated
        : Math.min(calculated, Math.trunc(input.maximumDiscountMinor)),
    ),
  );
}

export type PublicSellerDto = {
  slug: string;
  displayName: string;
  countryCode: string;
  ratingAverage: number;
  ratingCount: number;
  returnPolicy: string;
};

export type PublicSellerDirectoryDto = PublicSellerDto & {
  activeListingCount: number;
  availableItemCount: number;
  startingTotalMinor: number;
  currency: string;
  trackedShippingAvailable: boolean;
  handlingDays: number;
};

export type PublicOfferDto = {
  id: string;
  slug: string;
  version: number;
  seller: PublicSellerDto;
  itemType: "CARD" | "ACCESSORY";
  accessoryCategory: AccessoryCategoryHandle | null;
  description: string | null;
  catalog: CatalogSnapshot;
  finish: CardFinish;
  language: string;
  condition: CardCondition;
  conditionNotes: string | null;
  availableQuantity: number;
  minimumQuantity: number;
  maximumQuantity: number;
  unitPriceMinor: number;
  currency: string;
  shippingFromMinor: number;
  trackedShippingAvailable: boolean;
  handlingDays: number;
};

const OFFER_TRANSITIONS: Record<OfferStatus, readonly OfferStatus[]> = {
  DRAFT: ["ACTIVE", "REMOVED", "MODERATION_HOLD"],
  ACTIVE: ["PAUSED", "SOLD_OUT", "REMOVED", "MODERATION_HOLD"],
  PAUSED: ["ACTIVE", "REMOVED", "MODERATION_HOLD"],
  SOLD_OUT: ["ACTIVE", "REMOVED", "MODERATION_HOLD"],
  REMOVED: [],
  MODERATION_HOLD: ["DRAFT", "PAUSED", "REMOVED"],
};

export function canTransitionOffer(
  from: OfferStatus,
  to: OfferStatus,
): boolean {
  return OFFER_TRANSITIONS[from].includes(to);
}

export function availableQuantity(total: number, reserved: number): number {
  if (
    !Number.isInteger(total) ||
    !Number.isInteger(reserved) ||
    total < 0 ||
    reserved < 0 ||
    reserved > total
  ) {
    throw new Error("Invalid inventory quantities.");
  }
  return total - reserved;
}

export function calculateShippingMinor(input: {
  quantity: number;
  subtotalMinor: number;
  baseAmountMinor: number;
  incrementalAmountMinor: number;
  freeShippingThresholdMinor?: number | null;
}): number {
  if (input.quantity < 1 || !Number.isInteger(input.quantity))
    throw new Error("Invalid shipping quantity.");
  if (
    input.freeShippingThresholdMinor !== null &&
    input.freeShippingThresholdMinor !== undefined &&
    input.subtotalMinor >= input.freeShippingThresholdMinor
  )
    return 0;
  return (
    input.baseAmountMinor +
    Math.max(0, input.quantity - 1) * input.incrementalAmountMinor
  );
}

export function calculateFeeMinor(
  subtotalMinor: number,
  basisPoints: number,
  fixedMinor = 0,
): number {
  if (
    ![subtotalMinor, basisPoints, fixedMinor].every(Number.isInteger) ||
    subtotalMinor < 0 ||
    basisPoints < 0 ||
    basisPoints > 10_000 ||
    fixedMinor < 0
  )
    throw new Error("Invalid fee inputs.");
  return Math.round((subtotalMinor * basisPoints) / 10_000) + fixedMinor;
}

export function normalizeFinish(value: string): CardFinish {
  const key = value.trim().toLowerCase().replace(/[ _-]/g, "");
  if (["foil"].includes(key)) return "FOIL";
  if (["etched", "etchedfoil"].includes(key)) return "ETCHED";
  return "NONFOIL";
}

export function normalizeCondition(value: string): CardCondition {
  const key = value.trim().toLowerCase().replace(/[ _-]/g, "");
  const values: Record<string, CardCondition> = {
    nm: "NEAR_MINT",
    nearmint: "NEAR_MINT",
    lp: "LIGHTLY_PLAYED",
    lightlyplayed: "LIGHTLY_PLAYED",
    mp: "MODERATELY_PLAYED",
    moderatelyplayed: "MODERATELY_PLAYED",
    hp: "HEAVILY_PLAYED",
    heavilyplayed: "HEAVILY_PLAYED",
    damaged: "DAMAGED",
    dmg: "DAMAGED",
  };
  return values[key] ?? "NEAR_MINT";
}
