import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "zod";
import {
  calculateInventoryProfitMinor,
  inventoryOperationsSchema,
  priceForRepricingRule,
  repricingRuleSchema,
  returnResolutionSchema,
  shippingLabelPurchaseSchema,
  shippingRateRequestSchema,
  vacationModeSchema,
} from "@repo/marketplace-contracts";
import {
  audit,
  marketplaceError,
  marketplaceIdentity,
  marketplaceService,
  requireIdempotency,
  sellerForUser,
} from "../../../../lib/marketplace-api";
import {
  createEasyPostShipping,
  ShippingProviderError,
  type ShippingAddress,
} from "../../../../lib/easypost-shipping";
import { MarketplaceRuleError } from "../../../../modules/marketplace/service";

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("inventory.bulk"),
    input: inventoryOperationsSchema,
  }),
  z.object({ action: z.literal("repricing.save"), input: repricingRuleSchema }),
  z.object({ action: z.literal("vacation.update"), input: vacationModeSchema }),
  z.object({
    action: z.literal("shipping.rates"),
    input: shippingRateRequestSchema,
  }),
  z.object({
    action: z.literal("shipping.purchase"),
    input: shippingLabelPurchaseSchema,
  }),
  z.object({
    action: z.literal("return.update"),
    input: returnResolutionSchema,
  }),
]);

function shippingAddress(value: unknown): ShippingAddress {
  const row =
    value && typeof value === "object" ? (value as Record<string, any>) : {};
  return {
    name:
      [row.firstName, row.lastName].filter(Boolean).join(" ").trim() ||
      String(row.name ?? "Customer"),
    street1: String(row.address1 ?? row.street1 ?? ""),
    street2: String(row.address2 ?? row.street2 ?? "") || undefined,
    city: String(row.city ?? ""),
    state: String(row.region ?? row.state ?? ""),
    zip: String(row.postalCode ?? row.zip ?? ""),
    country: String(row.countryCode ?? row.country ?? "US").toUpperCase(),
    phone: String(row.phone ?? "") || undefined,
    email: String(row.email ?? "") || undefined,
  };
}

function marketplaceFeeBasisPoints() {
  const configured = Number(process.env.MARKETPLACE_FEE_BPS ?? 1000);
  return Number.isFinite(configured)
    ? Math.min(3000, Math.max(0, Math.trunc(configured)))
    : 1000;
}

export async function GET(request: MedusaRequest, response: MedusaResponse) {
  try {
    const identity = marketplaceIdentity(request);
    const service = marketplaceService(request);
    const seller = await sellerForUser(service, identity.userId);
    if (!seller)
      return response.status(403).json({
        code: "seller_required",
        message: "Create a seller profile first.",
      });
    const [inventory, offers, orders, payouts] = await Promise.all([
      service.listSaleInventoryItems(
        { seller_id: seller.id },
        { take: 200, order: { updated_at: "DESC" } },
      ),
      service.listCardOffers({ seller_id: seller.id }, { take: 200 }),
      service.listSellerOrders(
        { seller_id: seller.id },
        { take: 500, order: { created_at: "DESC" } },
      ),
      service.listSellerPayouts({ seller_id: seller.id }, { take: 500 }),
    ]);
    const offerByInventory = new Map(
      offers.map((offer) => [offer.inventory_item_id, offer]),
    );
    const grossMinor = orders
      .filter((order) => !["CANCELLED"].includes(order.state))
      .reduce((sum, order) => sum + Number(order.subtotal_minor), 0);
    const feesMinor = orders.reduce(
      (sum, order) => sum + Number(order.fee_minor),
      0,
    );
    const refundsMinor = orders
      .filter((order) => order.state === "REFUNDED")
      .reduce((sum, order) => sum + Number(order.total_minor), 0);
    const payoutsMinor = payouts
      .filter((payout) => payout.state === "PAID")
      .reduce((sum, payout) => sum + Number(payout.net_minor), 0);
    return response.json({
      seller,
      inventory: inventory.map((item) => {
        const offer = offerByInventory.get(item.id);
        const feeMinor = offer
          ? Math.round(
              (Number(offer.unit_price_minor) * marketplaceFeeBasisPoints()) /
                10_000,
            )
          : 0;
        const costMinor =
          Number(item.acquisition_cost_minor) +
          Number(item.inbound_shipping_minor) +
          Number(item.cost_adjustment_minor);
        const profitMinor = offer
          ? calculateInventoryProfitMinor({
              salePriceMinor: Number(offer.unit_price_minor),
              acquisitionCostMinor: Number(item.acquisition_cost_minor),
              feeMinor,
              inboundShippingMinor: Number(item.inbound_shipping_minor),
              adjustmentMinor: Number(item.cost_adjustment_minor),
            })
          : 0;
        return {
          ...item,
          offer: offer ?? null,
          costMinor,
          feeMinor,
          profitMinor,
          marginBasisPoints:
            offer && Number(offer.unit_price_minor)
              ? Math.round(
                  (profitMinor * 10000) / Number(offer.unit_price_minor),
                )
              : 0,
        };
      }),
      orders,
      tax: {
        grossMinor,
        feesMinor,
        refundsMinor,
        payoutsMinor,
        netMinor: grossMinor - feesMinor - refundsMinor,
        orderCount: orders.length,
      },
    });
  } catch (error) {
    marketplaceError(response, error);
  }
}

export async function POST(request: MedusaRequest, response: MedusaResponse) {
  try {
    const identity = marketplaceIdentity(request);
    const idempotencyKey = requireIdempotency(request);
    const command = actionSchema.parse(request.body) as any;
    const service = marketplaceService(request);
    const seller = await sellerForUser(service, identity.userId);
    if (!seller || ["SUSPENDED", "CLOSED"].includes(seller.status))
      throw new MarketplaceRuleError(
        "seller_required",
        "Active seller access is required.",
        403,
      );
    const prior = await service.listMarketplaceAuditEvents(
      { idempotency_key: idempotencyKey },
      { take: 1 },
    );
    if (prior.length) return response.json({ replayed: true });
    if (command.action === "vacation.update") {
      const updated = await service.updateMarketplaceSellers({
        id: seller.id,
        vacation_enabled: command.input.enabled,
        vacation_message: command.input.message || null,
        status: command.input.enabled ? "PAUSED" : "ACTIVE",
      } as any);
      await audit(service, {
        actorType: "SELLER",
        actorReference: identity.userId,
        action: "seller.vacation",
        targetType: "seller",
        targetId: seller.id,
        requestId: identity.requestId,
        idempotencyKey,
        after: command.input,
      });
      return response.json({ seller: updated });
    }
    if (command.action === "inventory.bulk") {
      const rows = await service.listSaleInventoryItems({
        id: command.input.inventoryItemIds,
      });
      if (
        rows.length !== new Set(command.input.inventoryItemIds).size ||
        rows.some((row) => row.seller_id !== seller.id)
      )
        throw new MarketplaceRuleError(
          "not_found",
          "One or more inventory rows were not found.",
          404,
        );
      const changed: any[] = [];
      for (const row of rows) {
        if (
          command.input.quantity !== undefined &&
          command.input.quantity < Number(row.reserved_quantity)
        )
          throw new MarketplaceRuleError(
            "reserved_inventory",
            "Quantity cannot be lower than reserved stock.",
            409,
          );
        const inventory = await service.updateSaleInventoryItems({
          id: row.id,
          ...(command.input.condition
            ? { condition: command.input.condition }
            : {}),
          ...(command.input.quantity !== undefined
            ? { total_quantity: command.input.quantity }
            : {}),
          ...(command.input.acquisitionCostMinor !== undefined
            ? { acquisition_cost_minor: command.input.acquisitionCostMinor }
            : {}),
          ...(command.input.inboundShippingMinor !== undefined
            ? { inbound_shipping_minor: command.input.inboundShippingMinor }
            : {}),
          ...(command.input.costAdjustmentMinor !== undefined
            ? { cost_adjustment_minor: command.input.costAdjustmentMinor }
            : {}),
          ...(command.input.storageLocation !== undefined
            ? { storage_location: command.input.storageLocation }
            : {}),
          version: Number(row.version) + 1,
        } as any);
        const offers = await service.listCardOffers(
          { inventory_item_id: row.id },
          { take: 1 },
        );
        const offer = offers[0];
        if (
          offer &&
          (command.input.unitPriceMinor !== undefined ||
            command.input.listingState)
        )
          await service.updateCardOffers({
            id: offer.id,
            ...(command.input.unitPriceMinor
              ? { unit_price_minor: command.input.unitPriceMinor }
              : {}),
            ...(command.input.listingState
              ? {
                  status: command.input.listingState,
                  paused_at:
                    command.input.listingState === "PAUSED" ? new Date() : null,
                }
              : {}),
            version: Number(offer.version) + 1,
          } as any);
        changed.push(inventory);
      }
      await audit(service, {
        actorType: "SELLER",
        actorReference: identity.userId,
        action: "inventory.bulk",
        targetType: "inventory",
        requestId: identity.requestId,
        idempotencyKey,
        after: { count: changed.length, input: command.input },
      });
      return response.json({ updated: changed.length });
    }
    if (command.action === "repricing.save") {
      const offers = await service.listCardOffers({
        id: command.input.offerIds,
      });
      if (
        offers.length !== new Set(command.input.offerIds).size ||
        offers.some((offer) => offer.seller_id !== seller.id)
      )
        throw new MarketplaceRuleError(
          "not_found",
          "One or more listings were not found.",
          404,
        );
      const inventory = await service.listSaleInventoryItems({
        id: offers.map((offer) => offer.inventory_item_id),
      });
      const allInventory = await service.listSaleInventoryItems({
        provider_printing_id: inventory.map((row) => row.provider_printing_id),
      });
      const allOffers = await service.listCardOffers({
        inventory_item_id: allInventory.map((row) => row.id),
        status: "ACTIVE",
      });
      for (const offer of offers) {
        const row = inventory.find(
          (item) => item.id === offer.inventory_item_id,
        )!;
        const competitors = allOffers.filter(
          (candidate) =>
            candidate.seller_id !== seller.id &&
            allInventory.find((item) => item.id === candidate.inventory_item_id)
              ?.provider_printing_id === row.provider_printing_id,
        );
        const lowest = competitors.length
          ? Math.min(
              ...competitors.map((item) => Number(item.unit_price_minor)),
            )
          : null;
        const cost =
          Number(row.acquisition_cost_minor) +
          Number(row.inbound_shipping_minor) +
          Number(row.cost_adjustment_minor);
        const nextPrice = priceForRepricingRule({
          ...command.input,
          currentPriceMinor: Number(offer.unit_price_minor),
          internalLowestMinor: lowest,
          referencePriceMinor:
            offer.reference_price_minor === null
              ? null
              : Number(offer.reference_price_minor),
          costMinor: cost,
          feeBasisPoints: marketplaceFeeBasisPoints(),
        });
        await service.updateCardOffers({
          id: offer.id,
          repricing_rule: command.input,
          ...(command.input.runNow && command.input.enabled
            ? { unit_price_minor: nextPrice, last_repriced_at: new Date() }
            : {}),
          version: Number(offer.version) + 1,
        } as any);
      }
      await audit(service, {
        actorType: "SELLER",
        actorReference: identity.userId,
        action: "listing.reprice",
        targetType: "offer",
        requestId: identity.requestId,
        idempotencyKey,
        after: command.input,
      });
      return response.json({ updated: offers.length });
    }
    const input = command.input;
    const orders = await service.listSellerOrders({
      order_number: [input.sellerOrderNumber],
      seller_id: seller.id,
    });
    if (command.action === "shipping.rates") {
      const order = orders[0];
      if (!order)
        throw new MarketplaceRuleError("not_found", "Order not found.", 404);
      if (!["PAID", "PROCESSING"].includes(order.state))
        throw new MarketplaceRuleError(
          "not_shippable",
          "A label can only be purchased for an unshipped paid order.",
          409,
        );
      const parent = await service.retrieveMarketplaceOrder(
        order.marketplace_order_id,
      );
      try {
        return response.json(
          await createEasyPostShipping().rates({
            reference: order.id,
            toAddress: shippingAddress(parent.shipping_address),
            fromAddress: command.input.fromAddress,
            parcel: command.input.parcel,
          }),
        );
      } catch (error) {
        if (error instanceof ShippingProviderError)
          throw new MarketplaceRuleError(
            error.code,
            error.message,
            error.status,
          );
        throw error;
      }
    }
    if (command.action === "shipping.purchase") {
      const order = orders[0];
      if (!order)
        throw new MarketplaceRuleError("not_found", "Order not found.", 404);
      if (!["PAID", "PROCESSING"].includes(order.state))
        throw new MarketplaceRuleError(
          "not_shippable",
          "This order has already shipped or cannot be fulfilled.",
          409,
        );
      let label;
      try {
        label = await createEasyPostShipping().purchase({
          shipmentId: command.input.shipmentId,
          rateId: command.input.rateId,
          reference: order.id,
        });
      } catch (error) {
        if (error instanceof ShippingProviderError)
          throw new MarketplaceRuleError(
            error.code,
            error.message,
            error.status,
          );
        throw error;
      }
      await service.updateSellerOrders({
        id: order.id,
        state: "SHIPPED",
        carrier: label.carrier,
        tracking_number: label.trackingNumber,
        shipped_at: new Date(),
        shipping_label: label,
      } as any);
      await audit(service, {
        actorType: "SELLER",
        actorReference: identity.userId,
        action: "shipping.label.purchase",
        targetType: "seller-order",
        requestId: identity.requestId,
        idempotencyKey,
        targetId: order.id,
        after: {
          provider: label.provider,
          shipmentId: label.shipmentId,
          carrier: label.carrier,
          service: label.service,
          amountMinor: label.amountMinor,
        },
      });
      return response.json({ label });
    }
    const order = orders[0];
    if (!order)
      throw new MarketplaceRuleError("not_found", "Order not found.", 404);
    const record = {
      ...command.input,
      updatedAt: new Date().toISOString(),
      returnLabel:
        command.input.action === "AUTHORIZE"
          ? `Return ${order.order_number}\nTracking: RET-${order.id.slice(-8).toUpperCase()}`
          : order.return_record?.returnLabel,
    };
    const state =
      command.input.action === "FULL_REFUND" ? "REFUNDED" : order.state;
    await service.updateSellerOrders({
      id: order.id,
      state,
      return_record: record,
    } as any);
    await audit(service, {
      actorType: "SELLER",
      actorReference: identity.userId,
      action: `return.${command.input.action.toLowerCase()}`,
      targetType: "seller-order",
      targetId: order.id,
      requestId: identity.requestId,
      idempotencyKey,
      after: record,
    });
    return response.json({ return: record });
  } catch (error) {
    marketplaceError(response, error);
  }
}
