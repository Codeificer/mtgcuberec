import assert from "node:assert/strict";
import test from "node:test";
import {
  availableQuantity,
  calculateFeeMinor,
  calculateShippingMinor,
  calculateCouponDiscountMinor,
  canTransitionOffer,
  inventoryPhotoUpdateSchema,
  inventoryInputSchema,
  marketplaceCartItemSchema,
  marketplaceMassEntrySchema,
  marketplaceOrderRequestSchema,
  marketplaceCaseAdminUpdateSchema,
  marketplaceCaseCreateSchema,
  marketplaceCaseMessageSchema,
  marketplaceReportInputSchema,
  couponInputSchema,
  couponQuoteSchema,
  sellerFeedbackInputSchema,
  sellerOnboardingSchema,
  unpackingVideoInputSchema,
  packingVideoInputSchema,
  canLeaveSellerFeedback,
  normalizeCondition,
  normalizeFinish,
  calculateInventoryProfitMinor,
  priceForRepricingRule,
  inventoryOperationsSchema,
  shippingLabelPurchaseSchema,
  shippingRateRequestSchema,
  returnResolutionSchema,
} from "../src/index";

test("normalizes printing identity attributes", () => {
  assert.equal(normalizeFinish("etched foil"), "ETCHED");
  assert.equal(normalizeCondition("LP"), "LIGHTLY_PLAYED");
});

test("requires a complete private ship-from address during seller onboarding", () => {
  const parsed = sellerOnboardingSchema.parse({
    slug: "seller-example",
    displayName: "Seller Example",
    countryCode: "US",
    defaultCurrency: "USD",
    termsVersion: "2026-10-21",
    acceptsTerms: true,
    acceptsProhibitedItems: true,
    confirmsEligibility: true,
    returnPolicy: "Returns accepted within fourteen days.",
    customerServiceEmail: "seller@example.com",
    shipFromAddress: {
      name: "Seller Example",
      street1: "123 Main St",
      city: "Indianapolis",
      state: "IN",
      zip: "46201",
      country: "us",
    },
  });
  assert.equal(parsed.shipFromAddress.country, "US");
  assert.throws(() =>
    sellerOnboardingSchema.parse({
      ...parsed,
      shipFromAddress: { ...parsed.shipFromAddress, street1: "" },
    }),
  );
});

test("accepts bounded first-party affiliate attribution on cart lines", () => {
  const parsed = marketplaceCartItemSchema.parse({
    offerId: "coff_12345678",
    quantity: 1,
    attribution: {
      source: "CMS_AFFILIATE",
      code: "ben-wheeler",
      landingPath: "/magic-the-gathering/features/wheeler",
    },
  });
  assert.equal(parsed.attribution?.code, "ben-wheeler");
  assert.throws(() =>
    marketplaceCartItemSchema.parse({
      offerId: "coff_12345678",
      quantity: 1,
      attribution: {
        source: "CMS_AFFILIATE",
        code: "unsafe",
        landingPath: "https://example.com",
      },
    }),
  );
});

test("bounds reporting and buyer order requests", () => {
  assert.equal(
    marketplaceReportInputSchema.parse({
      targetType: "OFFER",
      targetId: "coff_12345678",
      reason: "OTHER",
      details: "The photo does not match the described condition.",
    }).targetType,
    "OFFER",
  );
  assert.equal(
    marketplaceOrderRequestSchema.parse({
      orderId: "mord_12345678",
      requestType: "REFUND",
      reason: "The delivered card was materially damaged.",
    }).requestType,
    "REFUND",
  );
  assert.throws(() =>
    marketplaceOrderRequestSchema.parse({
      orderId: "mord_12345678",
      requestType: "REFUND",
      reason: "short",
    }),
  );
});

test("requires verified delivery feedback with a bounded rating and comment", () => {
  const parsed = sellerFeedbackInputSchema.parse({
    sellerOrderId: "sord_12345678",
    rating: 5,
    comment: "The cards arrived safely and matched the listing.",
    itemAsDescribed: true,
    confirmsReceipt: true,
  });
  assert.equal(parsed.rating, 5);
  assert.equal(canLeaveSellerFeedback("SHIPPED", false), true);
  assert.equal(canLeaveSellerFeedback("DELIVERED", false), true);
  assert.equal(canLeaveSellerFeedback("SHIPPED", true), false);
  assert.equal(canLeaveSellerFeedback("PAID", false), false);
  assert.throws(() =>
    sellerFeedbackInputSchema.parse({ ...parsed, rating: 6 }),
  );
  assert.throws(() =>
    sellerFeedbackInputSchema.parse({ ...parsed, confirmsReceipt: false }),
  );
});

test("bounds unpacking videos attached to shipped seller orders", () => {
  const parsed = unpackingVideoInputSchema.parse({
    sellerOrderId: "sord_12345678",
    url: "https://cdn.example/marketplace/orders/unpacking.webm",
    objectKey: "marketplace/orders/buyer/unpacking.webm",
    originalFilename: "delivery.webm",
    mimeType: "video/webm",
    sizeBytes: 4_000_000,
  });
  assert.equal(parsed.mimeType, "video/webm");
  assert.throws(() =>
    unpackingVideoInputSchema.parse({
      ...parsed,
      mimeType: "video/x-msvideo",
    }),
  );
  assert.throws(() =>
    unpackingVideoInputSchema.parse({
      ...parsed,
      sizeBytes: 100 * 1024 * 1024 + 1,
    }),
  );
});

test("bounds seller packing evidence and explicit buyer sharing", () => {
  const parsed = packingVideoInputSchema.parse({
    sellerOrderId: "sord_12345678",
    url: "https://cdn.example/marketplace/orders/packing.mp4",
    objectKey: "marketplace/orders/seller/packing.mp4",
    originalFilename: "packing.mp4",
    mimeType: "video/mp4",
    sizeBytes: 8_000_000,
    shareWithBuyer: true,
  });
  assert.equal(parsed.shareWithBuyer, true);
});

test("bounds post-purchase cases, participant messages, and admin review actions", () => {
  const opened = marketplaceCaseCreateSchema.parse({
    sellerOrderId: "sord_12345678",
    category: "ITEM_NOT_AS_DESCRIBED",
    subject: "Condition differs from the listing",
    message:
      "The card arrived with a crease that was not visible or described.",
  });
  assert.equal(opened.category, "ITEM_NOT_AS_DESCRIBED");
  assert.equal(
    marketplaceCaseMessageSchema.parse({
      caseId: "mcas_12345678",
      message: "I can provide a clear photo of the crease.",
    }).caseId,
    "mcas_12345678",
  );
  assert.equal(
    marketplaceCaseAdminUpdateSchema.parse({
      caseId: "mcas_12345678",
      action: "SCAN_RISK",
      priority: "HIGH",
      buyerMetadata: {
        accountAgeDays: 3,
        emailVerified: true,
        phoneVerified: false,
        banned: false,
        abuseFlagged: false,
      },
    }).action,
    "SCAN_RISK",
  );
  assert.throws(() =>
    marketplaceCaseCreateSchema.parse({ ...opened, message: "too short" }),
  );
});

test("bounds seller-managed inventory photos", () => {
  const parsed = inventoryPhotoUpdateSchema.parse({
    photoUrls: ["https://cdn.example/marketplace/seller/card.webp"],
    version: 2,
  });
  assert.equal(parsed.photoUrls.length, 1);
  assert.throws(() =>
    inventoryPhotoUpdateSchema.parse({
      photoUrls: Array(7).fill("https://cdn.example/card.jpg"),
      version: 2,
    }),
  );
});

test("accepts seller-owned accessories only in the canonical categories", () => {
  const parsed = inventoryInputSchema.parse({
    itemType: "ACCESSORY",
    accessory: {
      category: "playmats",
      title: "Stitched nebula playmat",
      description:
        "A clean stitched-edge playmat with a non-slip rubber backing.",
    },
    condition: "NEAR_MINT",
    quantity: 2,
    provenance: "MANUAL",
    photoUrls: [],
  });
  assert.equal(parsed.itemType, "ACCESSORY");
  assert.throws(() =>
    inventoryInputSchema.parse({
      ...parsed,
      accessory: { ...parsed.accessory, category: "sealed-cards" },
    }),
  );
});

test("bounds internal marketplace mass-entry requests", () => {
  const parsed = marketplaceMassEntrySchema.parse({
    entries: [{ name: "Lightning Bolt", quantity: 4 }],
    finishes: ["NONFOIL", "FOIL"],
    conditions: ["NEAR_MINT", "LIGHTLY_PLAYED"],
  });
  assert.equal(parsed.entries[0]?.quantity, 4);
  assert.throws(() =>
    marketplaceMassEntrySchema.parse({
      entries: [],
      finishes: ["NONFOIL"],
      conditions: ["NEAR_MINT"],
    }),
  );
});

test("keeps money and shipping in integer minor units", () => {
  assert.equal(calculateFeeMinor(1099, 1000, 30), 140);
  assert.equal(
    calculateShippingMinor({
      quantity: 3,
      subtotalMinor: 1200,
      baseAmountMinor: 125,
      incrementalAmountMinor: 25,
    }),
    175,
  );
});

test("validates targeted coupons and calculates bounded integer discounts", () => {
  const coupon = couponInputSchema.parse({
    code: " bolt-10 ",
    name: "Lightning Bolt sale",
    discountType: "PERCENTAGE",
    discountValue: 1_000,
    scope: "OFFERS",
    offerIds: ["coff_12345678"],
    maximumDiscountMinor: 250,
  });
  assert.equal(coupon.code, "BOLT-10");
  assert.equal(
    calculateCouponDiscountMinor({
      eligibleSubtotalMinor: 3_000,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      maximumDiscountMinor: coupon.maximumDiscountMinor,
    }),
    250,
  );
  assert.equal(
    calculateCouponDiscountMinor({
      eligibleSubtotalMinor: 500,
      discountType: "FIXED",
      discountValue: 800,
    }),
    500,
  );
  assert.equal(
    couponQuoteSchema.parse({
      cartReference: "mcart_1234567890123456",
      sellerId: "msel_12345678",
      code: " shop_20 ",
    }).code,
    "SHOP_20",
  );
  assert.throws(() =>
    couponInputSchema.parse({ ...coupon, scope: "OFFERS", offerIds: [] }),
  );
  assert.throws(() =>
    couponInputSchema.parse({ ...coupon, discountValue: 10_001 }),
  );
});

test("enforces inventory and listing transitions", () => {
  assert.equal(availableQuantity(4, 1), 3);
  assert.equal(canTransitionOffer("DRAFT", "ACTIVE"), true);
  assert.equal(canTransitionOffer("REMOVED", "ACTIVE"), false);
  assert.throws(() => availableQuantity(1, 2));
});

test("calculates inventory profit after cost, fees, shipping, and adjustments", () => {
  assert.equal(
    calculateInventoryProfitMinor({
      salePriceMinor: 2500,
      acquisitionCostMinor: 1200,
      feeMinor: 250,
      outboundShippingMinor: 150,
      inboundShippingMinor: 100,
      adjustmentMinor: 50,
    }),
    750,
  );
});

test("repricing honors competition and the minimum-margin floor", () => {
  assert.equal(
    priceForRepricingRule({
      strategy: "INTERNAL_LOWEST",
      currentPriceMinor: 1200,
      internalLowestMinor: 1000,
      costMinor: 800,
      adjustmentBasisPoints: -100,
      minimumMarginBasisPoints: 2000,
      minimumPriceMinor: 100,
    }),
    1000,
  );
});

test("repricing includes marketplace fees in the minimum-margin floor", () => {
  assert.equal(
    priceForRepricingRule({
      strategy: "MINIMUM_MARGIN",
      currentPriceMinor: 1000,
      costMinor: 700,
      adjustmentBasisPoints: 0,
      minimumMarginBasisPoints: 2000,
      minimumPriceMinor: 1,
      feeBasisPoints: 1000,
    }),
    1000,
  );
});

test("bounds bulk inventory, shipping label, and return operations", () => {
  assert.equal(
    inventoryOperationsSchema.parse({
      inventoryItemIds: ["sinv_12345678"],
      quantity: 4,
      listingState: "ACTIVE",
    }).quantity,
    4,
  );
  assert.equal(
    shippingRateRequestSchema.parse({
      sellerOrderNumber: "MKT-123456",
      fromAddress: {
        name: "Seller Example",
        street1: "123 Main St",
        city: "Indianapolis",
        state: "IN",
        zip: "46201",
        country: "US",
      },
      parcel: { length: 10, width: 7, height: 1, weight: 4 },
    }).parcel.weight,
    4,
  );
  assert.equal(
    shippingLabelPurchaseSchema.parse({
      sellerOrderNumber: "MKT-123456",
      shipmentId: "shp_12345678",
      rateId: "rate_12345678",
    }).rateId,
    "rate_12345678",
  );
  assert.equal(
    returnResolutionSchema.parse({
      sellerOrderNumber: "MKT-123456",
      action: "PARTIAL_REFUND",
      amountMinor: 400,
    }).action,
    "PARTIAL_REFUND",
  );
});
