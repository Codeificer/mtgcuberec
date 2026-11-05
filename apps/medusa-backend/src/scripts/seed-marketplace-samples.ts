import type { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { calculateShippingMinor } from "@repo/marketplace-contracts";
import { MARKETPLACE_MODULE } from "../modules/marketplace";
import type MarketplaceModuleService from "../modules/marketplace/service";

const ACCEPTED_AT = new Date("2026-01-01T00:00:00.000Z");
const RETURN_POLICY =
  "Development fixture: returns accepted within 30 days for testing marketplace workflows.";
const SHIPPING_SERVICES = {
  items: [
    {
      code: "standard-mail",
      name: "Standard tracked mail",
      tracked: true,
      baseAmountMinor: 499,
      incrementalAmountMinor: 25,
      freeShippingThresholdMinor: 5000,
    },
    {
      code: "priority-mail",
      name: "Priority tracked mail",
      tracked: true,
      baseAmountMinor: 899,
      incrementalAmountMinor: 35,
      freeShippingThresholdMinor: null,
    },
  ],
};
const PAYOUT_ELIGIBLE_AT = new Date("2026-10-23T16:00:00.000Z");
const PAYOUT_SETTLED_AT = new Date("2026-10-24T16:00:00.000Z");

type UserMap = Record<string, string>;

function readUserMap(): UserMap {
  const raw = process.env.TCGREC_SAMPLE_USER_MAP;
  if (!raw) {
    throw new Error(
      "TCGREC_SAMPLE_USER_MAP is missing. Run `npm run seed:marketplace-samples` from the repository root.",
    );
  }
  const value = JSON.parse(raw) as unknown;
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("TCGREC_SAMPLE_USER_MAP must be a JSON object.");
  return value as UserMap;
}

export default async function seedMarketplaceSamples({ container }: ExecArgs) {
  const {
    inventoryForSampleSeller,
    MARKETPLACE_SAMPLE_CASES,
    MARKETPLACE_SAMPLE_ORDERS,
    MARKETPLACE_SAMPLE_SEED_VERSION,
    MARKETPLACE_SAMPLE_SELLERS,
  } = await import("@repo/marketplace-sample-data");
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const service =
    container.resolve<MarketplaceModuleService>(MARKETPLACE_MODULE);
  const userMap = readUserMap();
  const sellersByKey = new Map<string, any>();
  const offersBySellerKey = new Map<string, any[]>();
  let inventoryCount = 0;
  let offerCount = 0;
  let orderCount = 0;
  let caseCount = 0;
  const ordersByKey = new Map<string, Record<string, any>>();

  for (const [sellerIndex, fixture] of MARKETPLACE_SAMPLE_SELLERS.entries()) {
    const userId = userMap[fixture.email];
    if (!userId)
      throw new Error(`No core user ID was supplied for ${fixture.email}.`);

    const priorSellers = await service.listMarketplaceSellers(
      { user_id: userId },
      { take: 1 },
    );
    const sellerData = {
      user_id: userId,
      slug: fixture.sellerSlug,
      display_name: fixture.displayName,
      status: "ACTIVE" as const,
      terms_version: "sample-data-v1",
      terms_accepted_at: ACCEPTED_AT,
      prohibited_items_accepted_at: ACCEPTED_AT,
      eligibility_confirmed_at: ACCEPTED_AT,
      payout_provider: "SYSTEM_SANDBOX",
      payout_account_reference: null,
      payout_onboarding_status: "SANDBOX_READY",
      default_currency: "USD",
      country_code: "US",
      customer_service_email: fixture.email,
      return_policy: RETURN_POLICY,
      suspended_reason: null,
    };
    const seller = priorSellers[0]
      ? await service.updateMarketplaceSellers({
          id: priorSellers[0].id,
          ...sellerData,
        })
      : await service.createMarketplaceSellers(sellerData);
    sellersByKey.set(fixture.key, seller);

    const priorProfiles = await service.listSellerShippingProfiles(
      { seller_id: seller.id },
      { take: 1 },
    );
    const shippingData = {
      seller_id: seller.id,
      name: "Sample US shipping",
      origin_country: "US",
      origin_region: "Indiana",
      destinations: { countries: ["US"] },
      services: SHIPPING_SERVICES,
      handling_days: 2,
      active: true,
    };
    const shippingProfile = priorProfiles[0]
      ? await service.updateSellerShippingProfiles({
          id: priorProfiles[0].id,
          ...shippingData,
        } as any)
      : await service.createSellerShippingProfiles(shippingData as any);

    const sellerOffers: any[] = [];
    for (const inventory of inventoryForSampleSeller(sellerIndex)) {
      const identity = [
        MARKETPLACE_SAMPLE_SEED_VERSION,
        fixture.key,
        inventory.catalog.providerPrintingId,
        inventory.finish,
        inventory.language,
        inventory.condition,
      ].join(":");
      const item = await service.upsertInventory({
        itemType: "CARD",
        catalog: { ...inventory.catalog, itemType: "CARD" },
        finish: inventory.finish,
        language: inventory.language,
        condition: inventory.condition,
        conditionNotes: "Development sample inventory.",
        quantity: inventory.quantity,
        provenance: "MANUAL",
        sourceReference: MARKETPLACE_SAMPLE_SEED_VERSION,
        sourceItemReference: identity,
        photoUrls: [],
        sellerId: seller.id,
        actorReference: userId,
        idempotencyKey: identity,
      });
      if (!item)
        throw new Error(
          `Inventory upsert failed for ${fixture.email}: ${inventory.catalog.cardName}`,
        );
      inventoryCount += 1;

      const priorOffers = await service.listCardOffers(
        { inventory_item_id: item.id },
        { take: 1 },
      );
      const offerData = {
        inventory_item_id: item.id,
        seller_id: seller.id,
        slug: `${fixture.sellerSlug}-${inventory.catalog.cardSlug}-${inventory.catalog.setCode}-${inventory.catalog.collectorNumber}`
          .toLowerCase()
          .replace(/[^a-z0-9-]/g, "-")
          .replace(/-+/g, "-")
          .replace(/^-|-$/g, ""),
        unit_price_minor: inventory.unitPriceMinor,
        currency: "USD",
        status: "ACTIVE" as const,
        minimum_quantity: 1,
        maximum_quantity: inventory.quantity,
        shipping_profile_id: shippingProfile.id,
        published_at: ACCEPTED_AT,
        paused_at: null,
        moderation_reason: null,
        catalog_snapshot: inventory.catalog,
      };
      const offer = priorOffers[0]
        ? await service.updateCardOffers({
            id: priorOffers[0].id,
            ...offerData,
            version: Number(priorOffers[0].version) + 1,
          })
        : await service.createCardOffers({ ...offerData, version: 1 });
      sellerOffers.push(offer);
      offerCount += 1;
    }
    offersBySellerKey.set(fixture.key, sellerOffers);

    logger.info(`Sample marketplace seller ready: ${fixture.displayName}`);
  }

  const configuredFee = Number(process.env.MARKETPLACE_FEE_BPS ?? 1000);
  const platformFeeBasisPoints = Number.isFinite(configuredFee)
    ? Math.min(3000, Math.max(0, Math.trunc(configuredFee)))
    : 1000;

  for (const fixture of MARKETPLACE_SAMPLE_ORDERS) {
    const sellerFixture = MARKETPLACE_SAMPLE_SELLERS.find(
      (candidate) => candidate.key === fixture.sellerKey,
    );
    const buyerFixture = MARKETPLACE_SAMPLE_SELLERS.find(
      (candidate) => candidate.key === fixture.buyerKey,
    );
    const seller = sellersByKey.get(fixture.sellerKey);
    const offer = offersBySellerKey.get(fixture.sellerKey)?.[
      fixture.inventoryIndex
    ];
    if (!sellerFixture || !buyerFixture || !seller || !offer) {
      throw new Error(
        `Invalid marketplace sample order fixture: ${fixture.key}.`,
      );
    }
    const buyerReference = userMap[buyerFixture.email];
    if (!buyerReference)
      throw new Error(
        `No core user ID was supplied for ${buyerFixture.email}.`,
      );

    const idempotencyKey = `${MARKETPLACE_SAMPLE_SEED_VERSION}:order:${fixture.key}`;
    const priorOrders = await service.listMarketplaceOrders(
      { idempotency_key: idempotencyKey },
      { take: 1 },
    );
    let order: Record<string, any> | null = priorOrders[0] ?? null;
    if (!order) {
      const cartReference = `${MARKETPLACE_SAMPLE_SEED_VERSION}:cart:${fixture.key}`;
      const priorCartItems = await service.listMarketplaceCartItems(
        {
          cart_reference: cartReference,
          buyer_reference: buyerReference,
          offer_id: offer.id,
        },
        { take: 1 },
      );
      const cartData = {
        quantity: fixture.quantity,
        offer_version: Number(offer.version),
      };
      if (priorCartItems[0]) {
        await service.updateMarketplaceCartItems({
          id: priorCartItems[0].id,
          ...cartData,
        });
      } else {
        await service.createMarketplaceCartItems({
          cart_reference: cartReference,
          buyer_reference: buyerReference,
          offer_id: offer.id,
          seller_id: seller.id,
          ...cartData,
        });
      }
      const subtotalMinor = Number(offer.unit_price_minor) * fixture.quantity;
      const standardShipping = SHIPPING_SERVICES.items[0];
      const shippingMinor = calculateShippingMinor({
        quantity: fixture.quantity,
        subtotalMinor,
        baseAmountMinor: standardShipping.baseAmountMinor,
        incrementalAmountMinor: standardShipping.incrementalAmountMinor,
        freeShippingThresholdMinor: standardShipping.freeShippingThresholdMinor,
      });
      order = await service.checkoutSellerGroup({
        buyerReference,
        cartReference,
        sellerId: seller.id,
        email: buyerFixture.email,
        address: {
          firstName: buyerFixture.name.split(" ")[0] ?? "Sample",
          lastName: buyerFixture.name.split(" ").slice(1).join(" ") || "Buyer",
          address1: buyerFixture.addresses[0].address1,
          address2: "",
          city: buyerFixture.addresses[0].city,
          region: buyerFixture.addresses[0].region,
          postalCode: buyerFixture.addresses[0].postalCode,
          countryCode: "US",
        },
        shippingServiceCode: standardShipping.code,
        confirmedTotalMinor: subtotalMinor + shippingMinor,
        idempotencyKey,
        platformFeeBasisPoints,
      });
    }
    if (!order)
      throw new Error(
        `Marketplace order was not created for fixture: ${fixture.key}.`,
      );

    const sellerOrders = await service.listSellerOrders(
      { marketplace_order_id: order.id, seller_id: seller.id },
      { take: 1 },
    );
    const sellerOrder = sellerOrders[0];
    if (!sellerOrder)
      throw new Error(
        `Seller order was not created for fixture: ${fixture.key}.`,
      );
    const shipped = ["SHIPPED", "DELIVERED"].includes(fixture.state);
    await service.updateSellerOrders({
      id: sellerOrder.id,
      state: fixture.state,
      carrier: shipped ? "USPS" : null,
      tracking_number: shipped
        ? `9400${String(orderCount + 1).padStart(18, "0")}`
        : null,
      shipped_at: shipped ? new Date("2026-10-20T16:00:00.000Z") : null,
    });
    await service.updateMarketplaceOrders({
      id: order.id,
      status: fixture.state === "PAID" ? "PLACED" : fixture.state,
      shipping_address: {
        firstName: buyerFixture.name.split(" ")[0] ?? "Sample",
        lastName: buyerFixture.name.split(" ").slice(1).join(" ") || "Buyer",
        address1: buyerFixture.addresses[0].address1,
        address2: "",
        city: buyerFixture.addresses[0].city,
        region: buyerFixture.addresses[0].region,
        postalCode: buyerFixture.addresses[0].postalCode,
        countryCode: "US",
      },
    });

    const payouts = await service.listSellerPayouts(
      { seller_order_id: sellerOrder.id },
      { take: 1 },
    );
    const payout = payouts[0];
    if (!payout)
      throw new Error(
        `Seller payout was not created for fixture: ${fixture.key}.`,
      );
    const grossMinor = Number(payout.gross_minor);
    const platformFeeMinor = Number(payout.platform_fee_minor);
    const processorFeeMinor = fixture.payoutState === "PENDING" ? 0 : 35;
    const standardNetMinor = Math.max(
      0,
      grossMinor - platformFeeMinor - processorFeeMinor,
    );
    const isTransferred = ["PAID", "FAILED", "REVERSED"].includes(
      fixture.payoutState,
    );
    const isReversed = fixture.payoutState === "REVERSED";
    await service.updateSellerPayouts({
      id: payout.id,
      state: fixture.payoutState,
      processor_fee_minor: processorFeeMinor,
      adjustments_minor: isReversed ? -standardNetMinor : 0,
      net_minor: isReversed ? 0 : standardNetMinor,
      provider_transfer_reference: isTransferred
        ? `sandbox-transfer-${fixture.key}`
        : null,
      eligible_at:
        fixture.payoutState === "PENDING" ? null : PAYOUT_ELIGIBLE_AT,
      settled_at: ["PAID", "REVERSED"].includes(fixture.payoutState)
        ? PAYOUT_SETTLED_AT
        : null,
      failure_reason:
        fixture.payoutState === "FAILED"
          ? "Sandbox transfer rejected for payout-review testing."
          : fixture.payoutState === "HELD"
            ? "Sandbox compliance review hold."
            : fixture.payoutState === "REVERSED"
              ? "Sandbox payout reversed for order-resolution testing."
              : null,
    });
    ordersByKey.set(fixture.key, {
      order,
      sellerOrder,
      sellerFixture,
      buyerFixture,
    });
    orderCount += 1;
    logger.info(
      `Sample seller order ready: ${sellerFixture.displayName} (${fixture.state}, payout ${fixture.payoutState})`,
    );
  }

  for (const fixture of MARKETPLACE_SAMPLE_CASES) {
    const context = ordersByKey.get(fixture.orderKey);
    if (!context) {
      throw new Error(
        `Invalid marketplace sample case fixture: ${fixture.key}.`,
      );
    }
    const buyerReference = userMap[context.buyerFixture.email];
    const sellerReference = userMap[context.sellerFixture.email];
    if (!buyerReference || !sellerReference) {
      throw new Error(
        `Sample case participants were not created: ${fixture.key}.`,
      );
    }

    const idempotencyRoot = `${MARKETPLACE_SAMPLE_SEED_VERSION}:case:${fixture.key}`;
    const caseRow = await service.openMarketplaceCase({
      sellerOrderId: context.sellerOrder.id,
      buyerReference,
      category: fixture.category,
      subject: fixture.subject,
      message: fixture.message,
      idempotencyKey: `${idempotencyRoot}:open`,
    });
    if (!caseRow) {
      throw new Error(`Marketplace case was not created: ${fixture.key}.`);
    }

    for (const [responseIndex, response] of fixture.responses.entries()) {
      const authorReference =
        response.authorType === "BUYER"
          ? buyerReference
          : response.authorType === "SELLER"
            ? sellerReference
            : (fixture.assignedTo ?? "sample-support@tcgrec.local");
      await service.addMarketplaceCaseMessage({
        caseId: caseRow.id,
        authorType: response.authorType,
        authorReference,
        message: response.message,
        idempotencyKey: `${idempotencyRoot}:response:${responseIndex + 1}`,
      });
    }

    await service.updateMarketplaceCases({
      id: caseRow.id,
      status: fixture.status,
      priority: fixture.priority,
      assigned_to: fixture.assignedTo,
      resolution: fixture.resolution,
      closed_at: ["RESOLVED", "CLOSED"].includes(fixture.status)
        ? new Date()
        : null,
      risk_score: fixture.risk.score,
      risk_level: fixture.risk.level,
      risk_signals: fixture.risk.signals,
      risk_summary: fixture.risk.summary,
      risk_engine: "SAMPLE_RULES_V1",
      risk_scanned_at: new Date(),
    } as any);
    caseCount += 1;
    logger.info(`Sample customer case ready: ${fixture.subject}`);
  }

  logger.info(
    `Seeded ${MARKETPLACE_SAMPLE_SELLERS.length} sellers, ${inventoryCount} inventory rows, ${offerCount} active offers, ${orderCount} seller orders, ${orderCount} payout review rows, and ${caseCount} customer cases.`,
  );
}
