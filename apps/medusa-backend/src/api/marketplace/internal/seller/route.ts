import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  sellerOnboardingSchema,
  sellerShipFromAddressUpdateSchema,
  shippingProfileSchema,
} from "@repo/marketplace-contracts";
import {
  audit,
  marketplaceError,
  marketplaceIdentity,
  marketplaceService,
  requireIdempotency,
  sellerForUser,
} from "../../../../lib/marketplace-api";

function record(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value))
    return value as Record<string, unknown>;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }
  return {};
}

export async function GET(request: MedusaRequest, response: MedusaResponse) {
  try {
    const identity = marketplaceIdentity(request);
    const service = marketplaceService(request);
    const seller = await sellerForUser(service, identity.userId);
    if (!seller) return response.json({ seller: null, shippingProfiles: [] });
    const shippingProfiles = await service.listSellerShippingProfiles({
      seller_id: seller.id,
    });
    response.json({ seller, shippingProfiles });
  } catch (error) {
    marketplaceError(response, error);
  }
}

export async function POST(request: MedusaRequest, response: MedusaResponse) {
  try {
    const identity = marketplaceIdentity(request);
    const idempotencyKey = requireIdempotency(request);
    const raw = request.body as Record<string, unknown>;
    const input = sellerOnboardingSchema.parse(raw);
    const shipping = shippingProfileSchema.parse(raw.shippingProfile);
    const service = marketplaceService(request);
    const existingAudit = await service.listMarketplaceAuditEvents(
      { idempotency_key: idempotencyKey },
      { take: 1 },
    );
    if (existingAudit.length) {
      const seller = await sellerForUser(service, identity.userId);
      return response.json({ seller, replayed: true });
    }
    let seller = await sellerForUser(service, identity.userId);
    const sandbox = process.env.MARKETPLACE_SANDBOX_MODE !== "false";
    const data = {
      user_id: identity.userId,
      slug: input.slug,
      display_name: input.displayName,
      status: sandbox ? ("ACTIVE" as const) : ("PENDING" as const),
      terms_version: input.termsVersion,
      terms_accepted_at: new Date(),
      prohibited_items_accepted_at: new Date(),
      eligibility_confirmed_at: new Date(),
      payout_provider: sandbox ? "SYSTEM_SANDBOX" : null,
      payout_onboarding_status: sandbox ? "SANDBOX_READY" : "PENDING",
      default_currency: input.defaultCurrency,
      country_code: input.countryCode,
      customer_service_email: input.customerServiceEmail,
      return_policy: input.returnPolicy,
      operations: {
        ...record(seller?.operations),
        shipFromAddress: input.shipFromAddress,
      },
    };
    seller = seller
      ? await service.updateMarketplaceSellers({ id: seller.id, ...data })
      : await service.createMarketplaceSellers(data);
    const profiles = await service.listSellerShippingProfiles(
      { seller_id: seller.id },
      { take: 1 },
    );
    if (!profiles.length) {
      await service.createSellerShippingProfiles({
        seller_id: seller.id,
        name: shipping.name,
        origin_country: shipping.originCountry,
        origin_region: shipping.originRegion,
        destinations: { countries: shipping.destinations },
        services: { items: shipping.services },
        handling_days: shipping.handlingDays,
        active: shipping.active,
      } as any);
    }
    await audit(service, {
      actorType: "SELLER",
      actorReference: identity.userId,
      action: "seller.onboard",
      targetType: "seller",
      targetId: seller.id,
      requestId: identity.requestId,
      idempotencyKey,
      after: { status: seller.status },
    });
    response.status(201).json({ seller, sandbox });
  } catch (error) {
    marketplaceError(response, error);
  }
}

export async function PATCH(request: MedusaRequest, response: MedusaResponse) {
  try {
    const identity = marketplaceIdentity(request);
    const idempotencyKey = requireIdempotency(request);
    const input = sellerShipFromAddressUpdateSchema.parse(request.body);
    const service = marketplaceService(request);
    const seller = await sellerForUser(service, identity.userId);
    if (!seller)
      return response.status(404).json({
        code: "seller_not_found",
        message: "Create a seller profile first.",
      });
    const existingAudit = await service.listMarketplaceAuditEvents(
      { idempotency_key: idempotencyKey },
      { take: 1 },
    );
    if (existingAudit.length) return response.json({ seller, replayed: true });
    const updated = await service.updateMarketplaceSellers({
      id: seller.id,
      country_code: input.shipFromAddress.country,
      operations: {
        ...record(seller.operations),
        shipFromAddress: input.shipFromAddress,
      },
    } as any);
    const profiles = await service.listSellerShippingProfiles({
      seller_id: seller.id,
      active: true,
    });
    for (const profile of profiles) {
      await service.updateSellerShippingProfiles({
        id: profile.id,
        origin_country: input.shipFromAddress.country,
        origin_region: input.shipFromAddress.state,
      });
    }
    await audit(service, {
      actorType: "SELLER",
      actorReference: identity.userId,
      action: "seller.ship-from-address.update",
      targetType: "seller",
      targetId: seller.id,
      requestId: identity.requestId,
      idempotencyKey,
      after: {
        country: input.shipFromAddress.country,
        region: input.shipFromAddress.state,
      },
    });
    return response.json({ seller: updated });
  } catch (error) {
    marketplaceError(response, error);
  }
}
