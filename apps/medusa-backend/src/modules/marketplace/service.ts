import type { Context } from "@medusajs/framework/types";
import {
  InjectManager,
  InjectTransactionManager,
  MedusaContext,
  MedusaService,
  generateEntityId,
} from "@medusajs/framework/utils";
import type { EntityManager } from "@mikro-orm/knex";
import {
  calculateFeeMinor,
  calculateCouponDiscountMinor,
  calculateShippingMinor,
  type InventoryInput,
} from "@repo/marketplace-contracts";
import { accessoryCategoryByHandle } from "@repo/commerce-links";
import CardOffer from "./models/card-offer";
import InventoryAdjustment from "./models/inventory-adjustment";
import MarketplaceAuditEvent from "./models/marketplace-audit-event";
import MarketplaceCartItem from "./models/marketplace-cart-item";
import MarketplaceCoupon from "./models/marketplace-coupon";
import MarketplaceCouponRedemption from "./models/marketplace-coupon-redemption";
import MarketplaceCouponTarget from "./models/marketplace-coupon-target";
import MarketplaceCase from "./models/marketplace-case";
import MarketplaceCaseMessage from "./models/marketplace-case-message";
import MarketplaceOrder from "./models/marketplace-order";
import MarketplaceOrderLine from "./models/marketplace-order-line";
import MarketplaceReport from "./models/marketplace-report";
import MarketplaceReservation from "./models/marketplace-reservation";
import MarketplaceSeller from "./models/marketplace-seller";
import OrderVideo from "./models/order-unpacking-video";
import SaleInventoryItem from "./models/sale-inventory-item";
import SellerOrder from "./models/seller-order";
import PackingEvidence from "./models/seller-packing-video";
import SellerFeedback from "./models/seller-feedback";
import SellerPayout from "./models/seller-payout";
import SellerShippingProfile from "./models/seller-shipping-profile";

type Row = Record<string, any>;

export class MarketplaceRuleError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status = 400,
  ) {
    super(message);
    this.name = "MarketplaceRuleError";
  }
}

function first<T extends Row>(rows: unknown): T | null {
  return Array.isArray(rows) && rows.length ? (rows[0] as T) : null;
}

function nowDate() {
  return new Date();
}

function itemSlug(value: string) {
  return value
    .trim()
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

class MarketplaceModuleService extends MedusaService({
  MarketplaceSeller,
  SaleInventoryItem,
  CardOffer,
  InventoryAdjustment,
  MarketplaceReservation,
  SellerShippingProfile,
  MarketplaceCartItem,
  MarketplaceCoupon,
  MarketplaceCouponTarget,
  MarketplaceCouponRedemption,
  MarketplaceCase,
  MarketplaceCaseMessage,
  MarketplaceOrder,
  SellerOrder,
  PackingEvidence,
  SellerFeedback,
  OrderVideo,
  MarketplaceOrderLine,
  SellerPayout,
  MarketplaceAuditEvent,
  MarketplaceReport,
}) {
  @InjectTransactionManager()
  protected async upsertInventory_(
    input: InventoryInput & {
      sellerId: string;
      actorReference: string;
      idempotencyKey: string;
    },
    @MedusaContext() sharedContext?: Context<EntityManager>,
  ) {
    const manager = sharedContext?.transactionManager;
    if (!manager)
      throw new Error("Marketplace transaction manager unavailable.");
    const prior = first<Row>(
      await manager.execute(
        "select inventory_item_id from inventory_adjustment where idempotency_key = ? limit 1",
        [input.idempotencyKey],
      ),
    );
    if (prior) {
      return first<Row>(
        await manager.execute(
          "select * from sale_inventory_item where id = ?",
          [prior.inventory_item_id],
        ),
      );
    }

    const isAccessory = input.itemType === "ACCESSORY";
    const accessoryCategory = isAccessory
      ? accessoryCategoryByHandle(input.accessory.category)
      : null;
    if (isAccessory && !accessoryCategory)
      throw new MarketplaceRuleError(
        "invalid_category",
        "Choose a supported accessory category.",
      );
    const accessorySlug = isAccessory ? itemSlug(input.accessory.title) : "";
    if (isAccessory && accessorySlug.length < 3)
      throw new MarketplaceRuleError(
        "invalid_title",
        "Use a more descriptive item title.",
      );
    const catalog = isAccessory
      ? {
          itemType: "ACCESSORY" as const,
          gameSlug: "hobby-accessories",
          catalogProvider: "seller" as const,
          providerPrintingId: `${input.accessory.category}:${accessorySlug}`,
          cardName: input.accessory.title,
          cardSlug: accessorySlug,
          setCode: input.accessory.category,
          setName: accessoryCategory!.name,
          collectorNumber: "accessory",
          imageUrl: input.photoUrls[0] ?? null,
          accessoryCategory: input.accessory.category,
          description: input.accessory.description,
        }
      : { ...input.catalog, itemType: "CARD" as const };
    const finish = isAccessory ? "NONFOIL" : input.finish;
    const language = isAccessory ? "en" : input.language;
    let item = first<Row>(
      await manager.execute(
        `select * from sale_inventory_item
       where seller_id = ? and game_slug = ? and provider_printing_id = ? and finish = ? and language = ? and condition = ?
       for update`,
        [
          input.sellerId,
          catalog.gameSlug,
          catalog.providerPrintingId,
          finish,
          language,
          input.condition,
        ],
      ),
    );
    if (item) {
      await manager.execute(
        "update sale_inventory_item set total_quantity = total_quantity + ?, version = version + 1, updated_at = now() where id = ?",
        [input.quantity, item.id],
      );
    } else {
      const id = generateEntityId(undefined, "sinv");
      await manager.execute(
        `insert into sale_inventory_item
         (id, seller_id, item_type, accessory_category, product_description,
          game_slug, catalog_provider, provider_printing_id, card_name, card_slug, set_code, set_name,
          collector_number, image_url, finish, language, condition, condition_notes, total_quantity, reserved_quantity,
          photo_urls, provenance, source_reference, source_item_reference, source_link_active, version, created_at, updated_at)
         values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, true, 1, now(), now())`,
        [
          id,
          input.sellerId,
          isAccessory ? "ACCESSORY" : "CARD",
          isAccessory ? input.accessory.category : null,
          isAccessory ? input.accessory.description : null,
          catalog.gameSlug,
          catalog.catalogProvider,
          catalog.providerPrintingId,
          catalog.cardName,
          catalog.cardSlug,
          catalog.setCode,
          catalog.setName,
          catalog.collectorNumber,
          catalog.imageUrl ?? null,
          finish,
          language,
          input.condition,
          input.conditionNotes ?? null,
          input.quantity,
          JSON.stringify(input.photoUrls),
          input.provenance,
          input.sourceReference ?? null,
          input.sourceItemReference ?? null,
        ],
      );
      item = { id };
    }

    const current = first<Row>(
      await manager.execute("select * from sale_inventory_item where id = ?", [
        item.id,
      ]),
    );
    await manager.execute(
      `insert into inventory_adjustment
       (id, inventory_item_id, quantity_delta, reason, actor_type, actor_reference, related_reference,
        idempotency_key, quantity_after, reserved_after, created_at, updated_at)
       values (?, ?, ?, ?, 'SELLER', ?, ?, ?, ?, ?, now(), now())`,
      [
        generateEntityId(undefined, "iadj"),
        item.id,
        input.quantity,
        input.provenance === "MANUAL" ? "MANUAL_CORRECTION" : "IMPORT",
        input.actorReference,
        input.sourceReference ?? null,
        input.idempotencyKey,
        current?.total_quantity ?? input.quantity,
        current?.reserved_quantity ?? 0,
      ],
    );
    return current;
  }

  @InjectManager()
  async upsertInventory(
    input: InventoryInput & {
      sellerId: string;
      actorReference: string;
      idempotencyKey: string;
    },
    @MedusaContext() sharedContext?: Context<EntityManager>,
  ) {
    return this.upsertInventory_(input, sharedContext);
  }

  @InjectTransactionManager()
  protected async adjustInventory_(
    input: {
      inventoryItemId: string;
      sellerId: string;
      actorReference: string;
      quantityDelta: number;
      reason: string;
      version: number;
      idempotencyKey: string;
    },
    @MedusaContext() sharedContext?: Context<EntityManager>,
  ) {
    const manager = sharedContext?.transactionManager;
    if (!manager)
      throw new Error("Marketplace transaction manager unavailable.");
    const replay = first<Row>(
      await manager.execute(
        "select inventory_item_id from inventory_adjustment where idempotency_key = ?",
        [input.idempotencyKey],
      ),
    );
    if (replay)
      return first<Row>(
        await manager.execute(
          "select * from sale_inventory_item where id = ?",
          [replay.inventory_item_id],
        ),
      );
    const item = first<Row>(
      await manager.execute(
        "select * from sale_inventory_item where id = ? and seller_id = ? for update",
        [input.inventoryItemId, input.sellerId],
      ),
    );
    if (!item)
      throw new MarketplaceRuleError(
        "not_found",
        "Inventory item not found.",
        404,
      );
    if (Number(item.version) !== input.version)
      throw new MarketplaceRuleError(
        "version_conflict",
        "Inventory changed. Refresh and try again.",
        409,
      );
    const quantityAfter = Number(item.total_quantity) + input.quantityDelta;
    if (quantityAfter < Number(item.reserved_quantity) || quantityAfter < 0)
      throw new MarketplaceRuleError(
        "reserved_inventory",
        "Reserved or sold quantities cannot be removed.",
        409,
      );
    await manager.execute(
      "update sale_inventory_item set total_quantity = ?, version = version + 1, updated_at = now() where id = ?",
      [quantityAfter, item.id],
    );
    await manager.execute(
      `insert into inventory_adjustment
       (id, inventory_item_id, quantity_delta, reason, actor_type, actor_reference, idempotency_key,
        quantity_after, reserved_after, created_at, updated_at)
       values (?, ?, ?, ?, 'SELLER', ?, ?, ?, ?, now(), now())`,
      [
        generateEntityId(undefined, "iadj"),
        item.id,
        input.quantityDelta,
        input.reason,
        input.actorReference,
        input.idempotencyKey,
        quantityAfter,
        item.reserved_quantity,
      ],
    );
    if (quantityAfter === Number(item.reserved_quantity)) {
      await manager.execute(
        "update card_offer set status = case when status = 'ACTIVE' then 'SOLD_OUT' else status end, version = version + 1, updated_at = now() where inventory_item_id = ?",
        [item.id],
      );
    }
    return first<Row>(
      await manager.execute("select * from sale_inventory_item where id = ?", [
        item.id,
      ]),
    );
  }

  @InjectManager()
  async adjustInventory(
    input: {
      inventoryItemId: string;
      sellerId: string;
      actorReference: string;
      quantityDelta: number;
      reason: string;
      version: number;
      idempotencyKey: string;
    },
    @MedusaContext() sharedContext?: Context<EntityManager>,
  ) {
    return this.adjustInventory_(input, sharedContext);
  }

  @InjectTransactionManager()
  protected async reserveOffer_(
    input: {
      offerId: string;
      buyerReference: string;
      quantity: number;
      cartReference: string;
      checkoutReference: string;
      idempotencyKey: string;
      expectedVersion?: number;
    },
    @MedusaContext() sharedContext?: Context<EntityManager>,
  ) {
    const manager = sharedContext?.transactionManager;
    if (!manager)
      throw new Error("Marketplace transaction manager unavailable.");
    const existing = first<Row>(
      await manager.execute(
        "select * from marketplace_reservation where idempotency_key = ?",
        [input.idempotencyKey],
      ),
    );
    if (existing) return existing;
    const offer = first<Row>(
      await manager.execute(
        `select o.*, i.total_quantity, i.reserved_quantity
       from card_offer o join sale_inventory_item i on i.id = o.inventory_item_id
       where o.id = ? for update of o, i`,
        [input.offerId],
      ),
    );
    if (!offer || offer.status !== "ACTIVE")
      throw new MarketplaceRuleError(
        "offer_unavailable",
        "This offer is no longer available.",
        409,
      );
    if (
      input.expectedVersion &&
      Number(offer.version) !== input.expectedVersion
    )
      throw new MarketplaceRuleError(
        "offer_changed",
        "The offer changed. Review it before checkout.",
        409,
      );
    const available =
      Number(offer.total_quantity) - Number(offer.reserved_quantity);
    if (
      input.quantity < Number(offer.minimum_quantity) ||
      input.quantity > Math.min(Number(offer.maximum_quantity), available)
    ) {
      throw new MarketplaceRuleError(
        "insufficient_inventory",
        "The requested quantity is no longer available.",
        409,
      );
    }
    const reservationId = generateEntityId(undefined, "mres");
    const configuredReservationMinutes = Number(
      process.env.MARKETPLACE_RESERVATION_MINUTES ?? 15,
    );
    const reservationMinutes = Number.isFinite(configuredReservationMinutes)
      ? Math.min(60, Math.max(1, Math.trunc(configuredReservationMinutes)))
      : 15;
    const expiresAt = new Date(Date.now() + reservationMinutes * 60_000);
    await manager.execute(
      "update sale_inventory_item set reserved_quantity = reserved_quantity + ?, version = version + 1, updated_at = now() where id = ?",
      [input.quantity, offer.inventory_item_id],
    );
    await manager.execute(
      `insert into marketplace_reservation
       (id, offer_id, inventory_item_id, seller_id, buyer_reference, quantity, unit_price_minor, currency, state,
        expires_at, cart_reference, checkout_reference, idempotency_key, created_at, updated_at)
       values (?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?, ?, ?, now(), now())`,
      [
        reservationId,
        offer.id,
        offer.inventory_item_id,
        offer.seller_id,
        input.buyerReference,
        input.quantity,
        offer.unit_price_minor,
        offer.currency,
        expiresAt,
        input.cartReference,
        input.checkoutReference,
        input.idempotencyKey,
      ],
    );
    await manager.execute(
      `insert into inventory_adjustment
       (id, inventory_item_id, quantity_delta, reason, actor_type, actor_reference, related_reference,
        idempotency_key, quantity_after, reserved_after, created_at, updated_at)
       values (?, ?, 0, 'RESERVATION', 'BUYER', ?, ?, ?, ?, ?, now(), now())`,
      [
        generateEntityId(undefined, "iadj"),
        offer.inventory_item_id,
        input.buyerReference,
        reservationId,
        `${input.idempotencyKey}:adjustment`,
        offer.total_quantity,
        Number(offer.reserved_quantity) + input.quantity,
      ],
    );
    return first<Row>(
      await manager.execute(
        "select * from marketplace_reservation where id = ?",
        [reservationId],
      ),
    );
  }

  @InjectManager()
  async reserveOffer(
    input: {
      offerId: string;
      buyerReference: string;
      quantity: number;
      cartReference: string;
      checkoutReference: string;
      idempotencyKey: string;
      expectedVersion?: number;
    },
    @MedusaContext() sharedContext?: Context<EntityManager>,
  ) {
    return this.reserveOffer_(input, sharedContext);
  }

  @InjectTransactionManager()
  protected async releaseReservation_(
    input: {
      reservationId: string;
      state: "RELEASED" | "EXPIRED";
      actorReference: string;
      idempotencyKey: string;
    },
    @MedusaContext() sharedContext?: Context<EntityManager>,
  ) {
    const manager = sharedContext?.transactionManager;
    if (!manager)
      throw new Error("Marketplace transaction manager unavailable.");
    const reservation = first<Row>(
      await manager.execute(
        "select * from marketplace_reservation where id = ? for update",
        [input.reservationId],
      ),
    );
    if (!reservation || reservation.state !== "ACTIVE") return reservation;
    const inventory = first<Row>(
      await manager.execute(
        "select * from sale_inventory_item where id = ? for update",
        [reservation.inventory_item_id],
      ),
    );
    await manager.execute(
      "update marketplace_reservation set state = ?, updated_at = now() where id = ?",
      [input.state, reservation.id],
    );
    await manager.execute(
      "update sale_inventory_item set reserved_quantity = greatest(0, reserved_quantity - ?), version = version + 1, updated_at = now() where id = ?",
      [reservation.quantity, reservation.inventory_item_id],
    );
    await manager.execute(
      `insert into inventory_adjustment
       (id, inventory_item_id, quantity_delta, reason, actor_type, actor_reference, related_reference,
        idempotency_key, quantity_after, reserved_after, created_at, updated_at)
       values (?, ?, 0, 'RELEASE', 'SYSTEM', ?, ?, ?, ?, ?, now(), now()) on conflict (idempotency_key) do nothing`,
      [
        generateEntityId(undefined, "iadj"),
        reservation.inventory_item_id,
        input.actorReference,
        reservation.id,
        input.idempotencyKey,
        inventory?.total_quantity ?? 0,
        Math.max(
          0,
          Number(inventory?.reserved_quantity ?? 0) -
            Number(reservation.quantity),
        ),
      ],
    );
    return { ...reservation, state: input.state };
  }

  @InjectManager()
  async releaseReservation(
    input: {
      reservationId: string;
      state: "RELEASED" | "EXPIRED";
      actorReference: string;
      idempotencyKey: string;
    },
    @MedusaContext() sharedContext?: Context<EntityManager>,
  ) {
    return this.releaseReservation_(input, sharedContext);
  }

  @InjectManager()
  async expireReservations(
    @MedusaContext() sharedContext?: Context<EntityManager>,
  ) {
    const manager = sharedContext?.manager;
    if (!manager) return 0;
    const rows = (await manager.execute(
      "select id from marketplace_reservation where state = 'ACTIVE' and expires_at <= now() limit 200",
    )) as Row[];
    for (const row of rows) {
      await this.releaseReservation(
        {
          reservationId: row.id,
          state: "EXPIRED",
          actorReference: "reservation-expiry-job",
          idempotencyKey: `expire:${row.id}`,
        },
        sharedContext,
      );
    }
    return rows.length;
  }

  protected async couponQuoteWithManager_(
    input: {
      buyerReference: string;
      sellerId: string;
      code: string;
      cartItems: Row[];
      lock?: boolean;
    },
    manager: EntityManager,
  ) {
    const coupon = first<Row>(
      await manager.execute(
        `select * from marketplace_coupon
         where seller_id = ? and code = ? and deleted_at is null
         limit 1${input.lock ? " for update" : ""}`,
        [input.sellerId, input.code.trim().toUpperCase()],
      ),
    );
    if (!coupon || coupon.status !== "ACTIVE")
      throw new MarketplaceRuleError(
        "coupon_invalid",
        "That coupon is not available for this shop.",
        400,
      );
    const now = Date.now();
    if (coupon.starts_at && new Date(coupon.starts_at).getTime() > now)
      throw new MarketplaceRuleError(
        "coupon_not_started",
        "That coupon is not active yet.",
        400,
      );
    if (coupon.ends_at && new Date(coupon.ends_at).getTime() <= now)
      throw new MarketplaceRuleError(
        "coupon_expired",
        "That coupon has expired.",
        400,
      );
    if (
      coupon.redemption_limit !== null &&
      Number(coupon.redemption_count) >= Number(coupon.redemption_limit)
    )
      throw new MarketplaceRuleError(
        "coupon_limit_reached",
        "That coupon has reached its redemption limit.",
        409,
      );
    const buyerRedemptions = first<Row>(
      await manager.execute(
        `select count(*)::integer as count from marketplace_coupon_redemption
         where coupon_id = ? and buyer_reference = ? and deleted_at is null`,
        [coupon.id, input.buyerReference],
      ),
    );
    if (Number(buyerRedemptions?.count ?? 0) >= Number(coupon.per_buyer_limit))
      throw new MarketplaceRuleError(
        "coupon_buyer_limit_reached",
        "You have already used that coupon the maximum number of times.",
        409,
      );
    const currency = String(input.cartItems[0]?.currency ?? "").toUpperCase();
    if (currency !== String(coupon.currency).toUpperCase())
      throw new MarketplaceRuleError(
        "coupon_currency_mismatch",
        "That coupon cannot be used with this cart currency.",
        400,
      );
    const targets =
      coupon.scope === "OFFERS"
        ? ((await manager.execute(
            `select offer_id from marketplace_coupon_target
             where coupon_id = ? and deleted_at is null`,
            [coupon.id],
          )) as Row[])
        : [];
    const targetOfferIds = new Set(targets.map((target) => target.offer_id));
    const eligibleItems = input.cartItems.filter(
      (item) => coupon.scope === "SHOP" || targetOfferIds.has(item.offer_id),
    );
    const eligibleSubtotalMinor = eligibleItems.reduce(
      (sum, row) => sum + Number(row.unit_price_minor) * Number(row.quantity),
      0,
    );
    if (!eligibleItems.length)
      throw new MarketplaceRuleError(
        "coupon_not_applicable",
        "That coupon does not apply to the items in this seller group.",
        400,
      );
    if (eligibleSubtotalMinor < Number(coupon.minimum_subtotal_minor))
      throw new MarketplaceRuleError(
        "coupon_minimum_not_met",
        "Add more eligible items to meet this coupon's minimum spend.",
        400,
      );
    const discountMinor = calculateCouponDiscountMinor({
      eligibleSubtotalMinor,
      discountType: coupon.discount_type,
      discountValue: Number(coupon.discount_value),
      maximumDiscountMinor:
        coupon.maximum_discount_minor === null
          ? null
          : Number(coupon.maximum_discount_minor),
    });
    if (discountMinor < 1)
      throw new MarketplaceRuleError(
        "coupon_no_discount",
        "That coupon does not produce a discount for this seller group.",
        400,
      );
    return {
      id: coupon.id,
      code: coupon.code,
      name: coupon.name,
      scope: coupon.scope,
      discountType: coupon.discount_type,
      discountValue: Number(coupon.discount_value),
      discountMinor,
      eligibleSubtotalMinor,
      eligibleOfferIds: eligibleItems.map((item) => item.offer_id),
      currency,
      freeShipping: Boolean(coupon.free_shipping),
    };
  }

  @InjectManager()
  async quoteCoupon(
    input: {
      buyerReference: string;
      cartReference: string;
      sellerId: string;
      code: string;
    },
    @MedusaContext() sharedContext?: Context<EntityManager>,
  ) {
    const manager = sharedContext?.manager;
    if (!manager) throw new Error("Marketplace manager unavailable.");
    const cartItems = (await manager.execute(
      `select c.*, o.unit_price_minor, o.currency
       from marketplace_cart_item c
       join card_offer o on o.id = c.offer_id
       where c.cart_reference = ? and c.buyer_reference = ? and c.seller_id = ?`,
      [input.cartReference, input.buyerReference, input.sellerId],
    )) as Row[];
    if (!cartItems.length)
      throw new MarketplaceRuleError(
        "empty_group",
        "This seller group is empty.",
        400,
      );
    return this.couponQuoteWithManager_({ ...input, cartItems }, manager);
  }

  @InjectTransactionManager()
  protected async checkoutSellerGroup_(
    input: {
      buyerReference: string;
      cartReference: string;
      sellerId: string;
      email: string;
      address: Record<string, string>;
      shippingServiceCode: string;
      confirmedTotalMinor: number;
      couponCode?: string;
      idempotencyKey: string;
      platformFeeBasisPoints: number;
    },
    @MedusaContext() sharedContext?: Context<EntityManager>,
  ) {
    const manager = sharedContext?.transactionManager;
    if (!manager)
      throw new Error("Marketplace transaction manager unavailable.");
    const existing = first<Row>(
      await manager.execute(
        "select * from marketplace_order where idempotency_key = ?",
        [input.idempotencyKey],
      ),
    );
    if (existing) return existing;
    const cartItems = (await manager.execute(
      `select c.*, o.unit_price_minor, o.currency, o.status as offer_status, o.version as current_offer_version,
              o.inventory_item_id, o.catalog_snapshot, o.minimum_quantity, o.maximum_quantity,
              i.total_quantity, i.reserved_quantity, i.finish, i.language, i.condition,
              s.status as seller_status, s.user_id as seller_user_id, s.payout_onboarding_status, p.services, p.handling_days
       from marketplace_cart_item c
       join card_offer o on o.id = c.offer_id
       join sale_inventory_item i on i.id = o.inventory_item_id
       join marketplace_seller s on s.id = o.seller_id
       join seller_shipping_profile p on p.id = o.shipping_profile_id
       where c.cart_reference = ? and c.buyer_reference = ? and c.seller_id = ?
       order by c.id for update of c, o, i`,
      [input.cartReference, input.buyerReference, input.sellerId],
    )) as Row[];
    if (!cartItems.length)
      throw new MarketplaceRuleError(
        "empty_group",
        "This seller group is empty.",
        400,
      );
    if (cartItems.some((row) => row.seller_user_id === input.buyerReference))
      throw new MarketplaceRuleError(
        "self_purchase",
        "Sellers cannot purchase their own offers.",
        403,
      );
    if (
      cartItems.some(
        (row) =>
          row.offer_status !== "ACTIVE" || row.seller_status !== "ACTIVE",
      )
    )
      throw new MarketplaceRuleError(
        "offer_unavailable",
        "A seller or offer is no longer active.",
        409,
      );
    const currency = String(cartItems[0].currency).toUpperCase();
    if (
      cartItems.some((row) => String(row.currency).toUpperCase() !== currency)
    )
      throw new MarketplaceRuleError(
        "mixed_currency",
        "A seller group must use one currency.",
        409,
      );
    for (const row of cartItems) {
      const available =
        Number(row.total_quantity) - Number(row.reserved_quantity);
      if (Number(row.quantity) > available)
        throw new MarketplaceRuleError(
          "insufficient_inventory",
          `${row.catalog_snapshot?.cardName ?? "An item"} is no longer available.`,
          409,
        );
      if (Number(row.offer_version) !== Number(row.current_offer_version))
        throw new MarketplaceRuleError(
          "offer_changed",
          "An offer changed. Review the cart before checkout.",
          409,
        );
    }
    const subtotalMinor = cartItems.reduce(
      (sum, row) => sum + Number(row.unit_price_minor) * Number(row.quantity),
      0,
    );
    const coupon = input.couponCode
      ? await this.couponQuoteWithManager_(
          {
            buyerReference: input.buyerReference,
            sellerId: input.sellerId,
            code: input.couponCode,
            cartItems,
            lock: true,
          },
          manager,
        )
      : null;
    const discountMinor = coupon?.discountMinor ?? 0;
    const discountedSubtotalMinor = subtotalMinor - discountMinor;
    const totalQuantity = cartItems.reduce(
      (sum, row) => sum + Number(row.quantity),
      0,
    );
    const servicesValue =
      typeof cartItems[0].services === "string"
        ? JSON.parse(cartItems[0].services)
        : cartItems[0].services;
    const services = (
      Array.isArray(servicesValue)
        ? servicesValue
        : (servicesValue?.items ?? [])
    ) as Array<Row>;
    const service = services.find(
      (item) => item.code === input.shippingServiceCode,
    );
    if (!service)
      throw new MarketplaceRuleError(
        "shipping_unavailable",
        "Choose an available shipping service.",
        409,
      );
    const shippingMinor = coupon?.freeShipping
      ? 0
      : calculateShippingMinor({
          quantity: totalQuantity,
          subtotalMinor,
          baseAmountMinor: Number(service.baseAmountMinor),
          incrementalAmountMinor: Number(service.incrementalAmountMinor),
          freeShippingThresholdMinor:
            service.freeShippingThresholdMinor === null
              ? null
              : Number(service.freeShippingThresholdMinor),
        });
    const feeMinor = calculateFeeMinor(
      discountedSubtotalMinor,
      input.platformFeeBasisPoints,
    );
    const taxMinor = 0;
    const totalMinor = discountedSubtotalMinor + shippingMinor + taxMinor;
    if (totalMinor !== input.confirmedTotalMinor)
      throw new MarketplaceRuleError(
        "total_changed",
        "The order total changed. Review and confirm it again.",
        409,
      );

    const orderId = generateEntityId(undefined, "mord");
    const sellerOrderId = generateEntityId(undefined, "sord");
    const orderNumber = `MKT-${Date.now().toString(36).toUpperCase()}-${orderId.slice(-5).toUpperCase()}`;
    const sellerOrderNumber = `${orderNumber}-1`;
    await manager.execute(
      `insert into marketplace_order
       (id, order_number, buyer_reference, email, currency, subtotal_minor, discount_minor, coupon_id, coupon_code,
        shipping_minor, fee_minor, tax_minor, total_minor, status, shipping_address, payment_provider, idempotency_key, created_at, updated_at)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PLACED', ?, 'SYSTEM_SANDBOX', ?, now(), now())`,
      [
        orderId,
        orderNumber,
        input.buyerReference,
        input.email,
        currency,
        subtotalMinor,
        discountMinor,
        coupon?.id ?? null,
        coupon?.code ?? null,
        shippingMinor,
        feeMinor,
        taxMinor,
        totalMinor,
        JSON.stringify(input.address),
        input.idempotencyKey,
      ],
    );
    await manager.execute(
      `insert into seller_order
       (id, marketplace_order_id, order_number, seller_id, state, subtotal_minor, discount_minor, coupon_id, coupon_code,
        shipping_minor, fee_minor, tax_minor, total_minor, shipping_service, created_at, updated_at)
       values (?, ?, ?, ?, 'PAID', ?, ?, ?, ?, ?, ?, ?, ?, ?, now(), now())`,
      [
        sellerOrderId,
        orderId,
        sellerOrderNumber,
        input.sellerId,
        subtotalMinor,
        discountMinor,
        coupon?.id ?? null,
        coupon?.code ?? null,
        shippingMinor,
        feeMinor,
        taxMinor,
        totalMinor,
        String(service.name),
      ],
    );

    let discountRemaining = discountMinor;
    const eligibleOfferIds = new Set(coupon?.eligibleOfferIds ?? []);
    let lastEligibleIndex = -1;
    if (coupon)
      cartItems.forEach((row, index) => {
        if (eligibleOfferIds.has(row.offer_id)) lastEligibleIndex = index;
      });
    for (const [index, row] of cartItems.entries()) {
      const rowSubtotal = Number(row.quantity) * Number(row.unit_price_minor);
      const lineDiscountMinor =
        coupon && eligibleOfferIds.has(row.offer_id)
          ? index === lastEligibleIndex
            ? discountRemaining
            : Math.min(
                discountRemaining,
                Math.floor(
                  (discountMinor * rowSubtotal) / coupon.eligibleSubtotalMinor,
                ),
              )
          : 0;
      discountRemaining -= lineDiscountMinor;
      const reservationId = generateEntityId(undefined, "mres");
      const reservationKey = `${input.idempotencyKey}:reservation:${index}`;
      await manager.execute(
        "update sale_inventory_item set reserved_quantity = reserved_quantity + ?, version = version + 1, updated_at = now() where id = ?",
        [row.quantity, row.inventory_item_id],
      );
      await manager.execute(
        `insert into marketplace_reservation
         (id, offer_id, inventory_item_id, seller_id, buyer_reference, quantity, unit_price_minor, currency, state,
          expires_at, cart_reference, checkout_reference, idempotency_key, created_at, updated_at)
         values (?, ?, ?, ?, ?, ?, ?, ?, 'CONVERTED', now(), ?, ?, ?, now(), now())`,
        [
          reservationId,
          row.offer_id,
          row.inventory_item_id,
          row.seller_id,
          input.buyerReference,
          row.quantity,
          row.unit_price_minor,
          currency,
          input.cartReference,
          orderId,
          reservationKey,
        ],
      );
      await manager.execute(
        `insert into marketplace_order_line
         (id, marketplace_order_id, seller_order_id, reservation_id, offer_id, inventory_item_id, seller_id,
          quantity, unit_price_minor, line_total_minor, catalog_snapshot, finish, language, condition,
          discount_minor, attribution_source, attribution_code, attribution_path, created_at, updated_at)
         values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, now(), now())`,
        [
          generateEntityId(undefined, "moli"),
          orderId,
          sellerOrderId,
          reservationId,
          row.offer_id,
          row.inventory_item_id,
          row.seller_id,
          row.quantity,
          row.unit_price_minor,
          rowSubtotal,
          JSON.stringify(row.catalog_snapshot),
          row.finish,
          row.language,
          row.condition,
          lineDiscountMinor,
          row.attribution_source ?? null,
          row.attribution_code ?? null,
          row.attribution_path ?? null,
        ],
      );
      await manager.execute(
        "update sale_inventory_item set total_quantity = total_quantity - ?, reserved_quantity = reserved_quantity - ?, version = version + 1, updated_at = now() where id = ?",
        [row.quantity, row.quantity, row.inventory_item_id],
      );
      await manager.execute(
        `insert into inventory_adjustment
         (id, inventory_item_id, quantity_delta, reason, actor_type, actor_reference, related_reference,
          idempotency_key, quantity_after, reserved_after, created_at, updated_at)
         values (?, ?, ?, 'SALE', 'BUYER', ?, ?, ?, ?, ?, now(), now())`,
        [
          generateEntityId(undefined, "iadj"),
          row.inventory_item_id,
          -Number(row.quantity),
          input.buyerReference,
          sellerOrderId,
          `${input.idempotencyKey}:sale:${index}`,
          Number(row.total_quantity) - Number(row.quantity),
          Number(row.reserved_quantity),
        ],
      );
      if (
        Number(row.total_quantity) -
          Number(row.quantity) -
          Number(row.reserved_quantity) <=
        0
      ) {
        await manager.execute(
          "update card_offer set status = 'SOLD_OUT', version = version + 1, updated_at = now() where id = ?",
          [row.offer_id],
        );
      }
    }
    await manager.execute(
      "delete from marketplace_cart_item where cart_reference = ? and buyer_reference = ? and seller_id = ?",
      [input.cartReference, input.buyerReference, input.sellerId],
    );
    await manager.execute(
      `insert into seller_payout
       (id, seller_order_id, seller_id, currency, gross_minor, platform_fee_minor, processor_fee_minor,
        adjustments_minor, net_minor, state, created_at, updated_at)
       values (?, ?, ?, ?, ?, ?, 0, 0, ?, 'HELD', now(), now())`,
      [
        generateEntityId(undefined, "spay"),
        sellerOrderId,
        input.sellerId,
        currency,
        discountedSubtotalMinor,
        feeMinor,
        discountedSubtotalMinor - feeMinor,
      ],
    );
    if (coupon) {
      await manager.execute(
        `insert into marketplace_coupon_redemption
         (id, coupon_id, marketplace_order_id, seller_id, buyer_reference, code_snapshot,
          discount_minor, eligible_subtotal_minor, currency, created_at, updated_at)
         values (?, ?, ?, ?, ?, ?, ?, ?, ?, now(), now())`,
        [
          generateEntityId(undefined, "mcpr"),
          coupon.id,
          orderId,
          input.sellerId,
          input.buyerReference,
          coupon.code,
          discountMinor,
          coupon.eligibleSubtotalMinor,
          currency,
        ],
      );
      await manager.execute(
        "update marketplace_coupon set redemption_count = redemption_count + 1, version = version + 1, updated_at = now() where id = ?",
        [coupon.id],
      );
    }
    return first<Row>(
      await manager.execute("select * from marketplace_order where id = ?", [
        orderId,
      ]),
    );
  }

  @InjectManager()
  async checkoutSellerGroup(
    input: {
      buyerReference: string;
      cartReference: string;
      sellerId: string;
      email: string;
      address: Record<string, string>;
      shippingServiceCode: string;
      confirmedTotalMinor: number;
      couponCode?: string;
      idempotencyKey: string;
      platformFeeBasisPoints: number;
    },
    @MedusaContext() sharedContext?: Context<EntityManager>,
  ) {
    return this.checkoutSellerGroup_(input, sharedContext);
  }

  @InjectTransactionManager()
  protected async resolveSellerOrder_(
    input: {
      sellerOrderId: string;
      action: "cancel" | "refund" | "resolve";
      actorReference: string;
      reason: string;
      idempotencyKey: string;
    },
    @MedusaContext() sharedContext?: Context<EntityManager>,
  ) {
    const manager = sharedContext?.transactionManager;
    if (!manager)
      throw new Error("Marketplace transaction manager unavailable.");
    const order = first<Row>(
      await manager.execute(
        "select * from seller_order where id = ? for update",
        [input.sellerOrderId],
      ),
    );
    if (!order)
      throw new MarketplaceRuleError(
        "not_found",
        "Seller order not found.",
        404,
      );
    if (input.action === "resolve") {
      if (order.state !== "DISPUTED")
        throw new MarketplaceRuleError(
          "invalid_transition",
          "Only disputed orders can be resolved.",
          409,
        );
      await manager.execute(
        "update seller_order set state = 'PROCESSING', exception_reason = ?, updated_at = now() where id = ?",
        [input.reason, order.id],
      );
      await manager.execute(
        "update marketplace_order set status = 'PROCESSING', updated_at = now() where id = ?",
        [order.marketplace_order_id],
      );
      return first<Row>(
        await manager.execute("select * from seller_order where id = ?", [
          order.id,
        ]),
      );
    }
    if (["CANCELLED", "REFUNDED"].includes(order.state)) return order;
    if (input.action === "cancel" && order.shipped_at)
      throw new MarketplaceRuleError(
        "already_shipped",
        "A shipped order requires the refund/return workflow.",
        409,
      );
    const target = input.action === "cancel" ? "CANCELLED" : "REFUNDED";
    const reason = input.action === "cancel" ? "CANCELLATION" : "REFUND";
    const lines = (await manager.execute(
      "select * from marketplace_order_line where seller_order_id = ?",
      [order.id],
    )) as Row[];
    for (const [index, line] of lines.entries()) {
      const ledgerKey = `${input.idempotencyKey}:inventory:${index}`;
      const existing = first<Row>(
        await manager.execute(
          "select id from inventory_adjustment where idempotency_key = ?",
          [ledgerKey],
        ),
      );
      if (existing) continue;
      const inventory = first<Row>(
        await manager.execute(
          "select * from sale_inventory_item where id = ? for update",
          [line.inventory_item_id],
        ),
      );
      if (!inventory) continue;
      const quantityAfter =
        Number(inventory.total_quantity) + Number(line.quantity);
      await manager.execute(
        "update sale_inventory_item set total_quantity = ?, version = version + 1, updated_at = now() where id = ?",
        [quantityAfter, inventory.id],
      );
      await manager.execute(
        `insert into inventory_adjustment
        (id, inventory_item_id, quantity_delta, reason, actor_type, actor_reference, related_reference,
         idempotency_key, quantity_after, reserved_after, created_at, updated_at)
        values (?, ?, ?, ?, 'MODERATOR', ?, ?, ?, ?, ?, now(), now())`,
        [
          generateEntityId(undefined, "iadj"),
          inventory.id,
          line.quantity,
          reason,
          input.actorReference,
          order.id,
          ledgerKey,
          quantityAfter,
          inventory.reserved_quantity,
        ],
      );
      await manager.execute(
        "update card_offer set status = case when status = 'SOLD_OUT' then 'PAUSED' else status end, version = version + 1, updated_at = now() where id = ?",
        [line.offer_id],
      );
    }
    await manager.execute(
      "update seller_order set state = ?, cancelled_at = case when ? = 'CANCELLED' then now() else cancelled_at end, exception_reason = ?, updated_at = now() where id = ?",
      [target, target, input.reason, order.id],
    );
    await manager.execute(
      "update marketplace_order set status = ?, updated_at = now() where id = ?",
      [target, order.marketplace_order_id],
    );
    await manager.execute(
      "update seller_payout set state = 'REVERSED', adjustments_minor = -net_minor, net_minor = 0, failure_reason = ?, updated_at = now() where seller_order_id = ?",
      [input.reason, order.id],
    );
    return first<Row>(
      await manager.execute("select * from seller_order where id = ?", [
        order.id,
      ]),
    );
  }

  @InjectManager()
  async resolveSellerOrder(
    input: {
      sellerOrderId: string;
      action: "cancel" | "refund" | "resolve";
      actorReference: string;
      reason: string;
      idempotencyKey: string;
    },
    @MedusaContext() sharedContext?: Context<EntityManager>,
  ) {
    return this.resolveSellerOrder_(input, sharedContext);
  }

  @InjectTransactionManager()
  protected async submitSellerFeedback_(
    input: {
      sellerOrderId: string;
      buyerReference: string;
      rating: number;
      comment: string;
      itemAsDescribed: boolean;
      idempotencyKey: string;
    },
    @MedusaContext() sharedContext?: Context<EntityManager>,
  ) {
    const manager = sharedContext?.transactionManager;
    if (!manager)
      throw new Error("Marketplace transaction manager unavailable.");
    const replay = first<Row>(
      await manager.execute(
        "select * from seller_feedback where idempotency_key = ? limit 1",
        [input.idempotencyKey],
      ),
    );
    if (replay) return replay;

    const order = first<Row>(
      await manager.execute(
        `select so.*, mo.buyer_reference
       from seller_order so
       join marketplace_order mo on mo.id = so.marketplace_order_id
       where so.id = ? for update of so, mo`,
        [input.sellerOrderId],
      ),
    );
    if (!order || order.buyer_reference !== input.buyerReference) {
      throw new MarketplaceRuleError(
        "not_found",
        "Seller order not found.",
        404,
      );
    }
    const seller = first<Row>(
      await manager.execute(
        "select id, user_id from marketplace_seller where id = ? for update",
        [order.seller_id],
      ),
    );
    if (!seller)
      throw new MarketplaceRuleError("not_found", "Seller not found.", 404);
    if (seller.user_id === input.buyerReference) {
      throw new MarketplaceRuleError(
        "self_feedback",
        "Sellers cannot leave feedback for themselves.",
        403,
      );
    }
    if (
      !order.shipped_at ||
      !["SHIPPED", "DELIVERED", "DISPUTED"].includes(order.state)
    ) {
      throw new MarketplaceRuleError(
        "feedback_not_allowed",
        "Feedback is available after the seller ships the order.",
        409,
      );
    }
    const existing = first<Row>(
      await manager.execute(
        "select id from seller_feedback where seller_order_id = ? limit 1",
        [order.id],
      ),
    );
    if (existing) {
      throw new MarketplaceRuleError(
        "feedback_exists",
        "Feedback has already been submitted for this seller order.",
        409,
      );
    }

    const feedbackId = generateEntityId(undefined, "sfdb");
    await manager.execute(
      `insert into seller_feedback
       (id, seller_order_id, marketplace_order_id, seller_id, buyer_reference, rating, comment,
        item_as_described, idempotency_key, published_at, created_at, updated_at)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, now(), now(), now())`,
      [
        feedbackId,
        order.id,
        order.marketplace_order_id,
        order.seller_id,
        input.buyerReference,
        input.rating,
        input.comment,
        input.itemAsDescribed,
        input.idempotencyKey,
      ],
    );
    await manager.execute(
      "update seller_order set state = 'DELIVERED', updated_at = now() where id = ?",
      [order.id],
    );
    const remaining = first<Row>(
      await manager.execute(
        `select count(*)::integer as count from seller_order
       where marketplace_order_id = ? and state <> 'DELIVERED'`,
        [order.marketplace_order_id],
      ),
    );
    if (Number(remaining?.count ?? 0) === 0) {
      await manager.execute(
        "update marketplace_order set status = 'DELIVERED', updated_at = now() where id = ?",
        [order.marketplace_order_id],
      );
    }
    const aggregate = first<Row>(
      await manager.execute(
        "select count(*)::integer as count, avg(rating)::numeric as average from seller_feedback where seller_id = ? and deleted_at is null",
        [order.seller_id],
      ),
    );
    await manager.execute(
      "update marketplace_seller set rating_count = ?, rating_average = ?, updated_at = now() where id = ?",
      [
        Number(aggregate?.count ?? 0),
        Number(aggregate?.average ?? 0),
        order.seller_id,
      ],
    );
    return first<Row>(
      await manager.execute("select * from seller_feedback where id = ?", [
        feedbackId,
      ]),
    );
  }

  @InjectManager()
  async submitSellerFeedback(
    input: {
      sellerOrderId: string;
      buyerReference: string;
      rating: number;
      comment: string;
      itemAsDescribed: boolean;
      idempotencyKey: string;
    },
    @MedusaContext() sharedContext?: Context<EntityManager>,
  ) {
    return this.submitSellerFeedback_(input, sharedContext);
  }

  @InjectTransactionManager()
  protected async registerOrderUnpackingVideo_(
    input: {
      sellerOrderId: string;
      buyerReference: string;
      url: string;
      objectKey: string;
      originalFilename: string;
      mimeType: string;
      sizeBytes: number;
      idempotencyKey: string;
    },
    @MedusaContext() sharedContext?: Context<EntityManager>,
  ) {
    const manager = sharedContext?.transactionManager;
    if (!manager)
      throw new Error("Marketplace transaction manager unavailable.");
    const replay = first<Row>(
      await manager.execute(
        "select * from order_unpacking_video where idempotency_key = ? limit 1",
        [input.idempotencyKey],
      ),
    );
    if (replay) return replay;

    const order = first<Row>(
      await manager.execute(
        `select so.*, mo.buyer_reference
       from seller_order so
       join marketplace_order mo on mo.id = so.marketplace_order_id
       where so.id = ? for update of so, mo`,
        [input.sellerOrderId],
      ),
    );
    if (!order || order.buyer_reference !== input.buyerReference) {
      throw new MarketplaceRuleError(
        "not_found",
        "Seller order not found.",
        404,
      );
    }
    if (!["SHIPPED", "DELIVERED"].includes(order.state)) {
      throw new MarketplaceRuleError(
        "unpacking_video_not_allowed",
        "An unpacking video can be added after the seller ships the order.",
        409,
      );
    }
    const existing = first<Row>(
      await manager.execute(
        "select id from order_unpacking_video where seller_order_id = ? and deleted_at is null limit 1",
        [order.id],
      ),
    );
    if (existing) {
      throw new MarketplaceRuleError(
        "unpacking_video_exists",
        "An unpacking video is already attached to this seller order.",
        409,
      );
    }

    const videoId = generateEntityId(undefined, "upvid");
    await manager.execute(
      `insert into order_unpacking_video
       (id, seller_order_id, marketplace_order_id, buyer_reference, url, object_key,
        original_filename, mime_type, size_bytes, idempotency_key, created_at, updated_at)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, now(), now())`,
      [
        videoId,
        order.id,
        order.marketplace_order_id,
        input.buyerReference,
        input.url,
        input.objectKey,
        input.originalFilename,
        input.mimeType,
        input.sizeBytes,
        input.idempotencyKey,
      ],
    );
    return first<Row>(
      await manager.execute(
        "select * from order_unpacking_video where id = ?",
        [videoId],
      ),
    );
  }

  @InjectManager()
  async registerOrderUnpackingVideo(
    input: {
      sellerOrderId: string;
      buyerReference: string;
      url: string;
      objectKey: string;
      originalFilename: string;
      mimeType: string;
      sizeBytes: number;
      idempotencyKey: string;
    },
    @MedusaContext() sharedContext?: Context<EntityManager>,
  ) {
    return this.registerOrderUnpackingVideo_(input, sharedContext);
  }

  @InjectTransactionManager()
  protected async registerSellerPackingVideo_(
    input: {
      sellerOrderId: string;
      sellerId: string;
      url: string;
      objectKey: string;
      originalFilename: string;
      mimeType: string;
      sizeBytes: number;
      shareWithBuyer: boolean;
      idempotencyKey: string;
    },
    @MedusaContext() sharedContext?: Context<EntityManager>,
  ) {
    const manager = sharedContext?.transactionManager;
    if (!manager)
      throw new Error("Marketplace transaction manager unavailable.");
    const replay = first<Row>(
      await manager.execute(
        "select * from seller_packing_video where idempotency_key = ? limit 1",
        [input.idempotencyKey],
      ),
    );
    if (replay) return replay;
    const order = first<Row>(
      await manager.execute(
        `select so.*, mo.buyer_reference
         from seller_order so
         join marketplace_order mo on mo.id = so.marketplace_order_id
         where so.id = ? and so.seller_id = ? for update of so, mo`,
        [input.sellerOrderId, input.sellerId],
      ),
    );
    if (!order)
      throw new MarketplaceRuleError(
        "not_found",
        "Seller order not found.",
        404,
      );
    if (["CANCELLED", "REFUNDED"].includes(order.state))
      throw new MarketplaceRuleError(
        "packing_video_not_allowed",
        "Packing evidence cannot be added to this order.",
        409,
      );
    const existing = first<Row>(
      await manager.execute(
        "select id from seller_packing_video where seller_order_id = ? and deleted_at is null limit 1",
        [order.id],
      ),
    );
    if (existing)
      throw new MarketplaceRuleError(
        "packing_video_exists",
        "A packing video is already attached to this seller order.",
        409,
      );
    const videoId = generateEntityId(undefined, "pkvid");
    await manager.execute(
      `insert into seller_packing_video
       (id, seller_order_id, marketplace_order_id, seller_id, buyer_reference, url,
        object_key, original_filename, mime_type, size_bytes, share_with_buyer,
        idempotency_key, created_at, updated_at)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, now(), now())`,
      [
        videoId,
        order.id,
        order.marketplace_order_id,
        input.sellerId,
        order.buyer_reference,
        input.url,
        input.objectKey,
        input.originalFilename,
        input.mimeType,
        input.sizeBytes,
        input.shareWithBuyer,
        input.idempotencyKey,
      ],
    );
    return first<Row>(
      await manager.execute("select * from seller_packing_video where id = ?", [
        videoId,
      ]),
    );
  }

  @InjectManager()
  async registerSellerPackingVideo(
    input: {
      sellerOrderId: string;
      sellerId: string;
      url: string;
      objectKey: string;
      originalFilename: string;
      mimeType: string;
      sizeBytes: number;
      shareWithBuyer: boolean;
      idempotencyKey: string;
    },
    @MedusaContext() sharedContext?: Context<EntityManager>,
  ) {
    return this.registerSellerPackingVideo_(input, sharedContext);
  }

  @InjectTransactionManager()
  protected async openMarketplaceCase_(
    input: {
      sellerOrderId: string;
      buyerReference: string;
      category: string;
      subject: string;
      message: string;
      idempotencyKey: string;
    },
    @MedusaContext() sharedContext?: Context<EntityManager>,
  ) {
    const manager = sharedContext?.transactionManager;
    if (!manager)
      throw new Error("Marketplace transaction manager unavailable.");
    const replay = first<Row>(
      await manager.execute(
        `select c.* from marketplace_case_message m join marketplace_case c on c.id = m.case_id
       where m.idempotency_key = ? limit 1`,
        [input.idempotencyKey],
      ),
    );
    if (replay) return replay;
    const order = first<Row>(
      await manager.execute(
        `select so.*, mo.buyer_reference from seller_order so
       join marketplace_order mo on mo.id = so.marketplace_order_id
       where so.id = ? for update of so, mo`,
        [input.sellerOrderId],
      ),
    );
    if (!order || order.buyer_reference !== input.buyerReference) {
      throw new MarketplaceRuleError(
        "not_found",
        "Seller order not found.",
        404,
      );
    }
    const active = first<Row>(
      await manager.execute(
        `select id, case_number from marketplace_case where seller_order_id = ?
       and status not in ('RESOLVED','CLOSED') and deleted_at is null limit 1`,
        [order.id],
      ),
    );
    if (active) {
      throw new MarketplaceRuleError(
        "case_exists",
        `An active case (${active.case_number}) already exists for this seller order.`,
        409,
      );
    }
    const caseId = generateEntityId(undefined, "mcas");
    const caseNumber = `CASE-${Date.now().toString(36).toUpperCase()}-${caseId.slice(-5).toUpperCase()}`;
    await manager.execute(
      `insert into marketplace_case
       (id, case_number, seller_order_id, marketplace_order_id, buyer_reference, seller_id, category,
        subject, status, priority, opened_by, last_message_at, created_at, updated_at)
       values (?, ?, ?, ?, ?, ?, ?, ?, 'AWAITING_SELLER', 'NORMAL', 'BUYER', now(), now(), now())`,
      [
        caseId,
        caseNumber,
        order.id,
        order.marketplace_order_id,
        input.buyerReference,
        order.seller_id,
        input.category,
        input.subject,
      ],
    );
    await manager.execute(
      `insert into marketplace_case_message
       (id, case_id, author_type, author_reference, body, visible_to_participants, idempotency_key, created_at, updated_at)
       values (?, ?, 'BUYER', ?, ?, true, ?, now(), now())`,
      [
        generateEntityId(undefined, "mcmsg"),
        caseId,
        input.buyerReference,
        input.message,
        input.idempotencyKey,
      ],
    );
    return first<Row>(
      await manager.execute("select * from marketplace_case where id = ?", [
        caseId,
      ]),
    );
  }

  @InjectManager()
  async openMarketplaceCase(
    input: {
      sellerOrderId: string;
      buyerReference: string;
      category: string;
      subject: string;
      message: string;
      idempotencyKey: string;
    },
    @MedusaContext() sharedContext?: Context<EntityManager>,
  ) {
    return this.openMarketplaceCase_(input, sharedContext);
  }

  @InjectTransactionManager()
  protected async addMarketplaceCaseMessage_(
    input: {
      caseId: string;
      authorType: "BUYER" | "SELLER" | "MODERATOR" | "SYSTEM";
      authorReference: string;
      message: string;
      idempotencyKey: string;
      visibleToParticipants?: boolean;
    },
    @MedusaContext() sharedContext?: Context<EntityManager>,
  ) {
    const manager = sharedContext?.transactionManager;
    if (!manager)
      throw new Error("Marketplace transaction manager unavailable.");
    const replay = first<Row>(
      await manager.execute(
        "select * from marketplace_case_message where idempotency_key = ? limit 1",
        [input.idempotencyKey],
      ),
    );
    if (replay) return replay;
    const caseRow = first<Row>(
      await manager.execute(
        `select c.*, s.user_id as seller_user_id from marketplace_case c
       join marketplace_seller s on s.id = c.seller_id where c.id = ? for update of c`,
        [input.caseId],
      ),
    );
    if (!caseRow)
      throw new MarketplaceRuleError("not_found", "Case not found.", 404);
    if (
      input.authorType === "BUYER" &&
      caseRow.buyer_reference !== input.authorReference
    ) {
      throw new MarketplaceRuleError("not_found", "Case not found.", 404);
    }
    if (
      input.authorType === "SELLER" &&
      caseRow.seller_user_id !== input.authorReference
    ) {
      throw new MarketplaceRuleError("not_found", "Case not found.", 404);
    }
    if (
      ["RESOLVED", "CLOSED"].includes(caseRow.status) &&
      input.authorType !== "MODERATOR"
    ) {
      throw new MarketplaceRuleError(
        "case_closed",
        "This case is closed. Ask support to reopen it.",
        409,
      );
    }
    const messageId = generateEntityId(undefined, "mcmsg");
    await manager.execute(
      `insert into marketplace_case_message
       (id, case_id, author_type, author_reference, body, visible_to_participants, idempotency_key, created_at, updated_at)
       values (?, ?, ?, ?, ?, ?, ?, now(), now())`,
      [
        messageId,
        caseRow.id,
        input.authorType,
        input.authorReference,
        input.message,
        input.visibleToParticipants !== false,
        input.idempotencyKey,
      ],
    );
    const status =
      input.authorType === "BUYER"
        ? "AWAITING_SELLER"
        : input.authorType === "SELLER"
          ? "AWAITING_BUYER"
          : "UNDER_REVIEW";
    await manager.execute(
      "update marketplace_case set status = ?, last_message_at = now(), updated_at = now() where id = ?",
      [status, caseRow.id],
    );
    return first<Row>(
      await manager.execute(
        "select * from marketplace_case_message where id = ?",
        [messageId],
      ),
    );
  }

  @InjectManager()
  async addMarketplaceCaseMessage(
    input: {
      caseId: string;
      authorType: "BUYER" | "SELLER" | "MODERATOR" | "SYSTEM";
      authorReference: string;
      message: string;
      idempotencyKey: string;
      visibleToParticipants?: boolean;
    },
    @MedusaContext() sharedContext?: Context<EntityManager>,
  ) {
    return this.addMarketplaceCaseMessage_(input, sharedContext);
  }
}

export default MarketplaceModuleService;
