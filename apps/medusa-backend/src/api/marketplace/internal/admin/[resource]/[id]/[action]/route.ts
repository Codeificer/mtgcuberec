import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { marketplaceCaseAdminUpdateSchema } from "@repo/marketplace-contracts";
import {
  audit,
  marketplaceError,
  marketplaceIdentity,
  marketplaceService,
  requireIdempotency,
  scanMarketplaceCaseRisk,
} from "../../../../../../../lib/marketplace-api";

export async function POST(request: MedusaRequest, response: MedusaResponse) {
  try {
    const identity = marketplaceIdentity(request);
    const idempotencyKey = requireIdempotency(request);
    const reason =
      typeof (request.body as any)?.reason === "string"
        ? (request.body as any).reason.trim().slice(0, 1000)
        : "";
    const service = marketplaceService(request);
    const prior = await service.listMarketplaceAuditEvents(
      { idempotency_key: idempotencyKey },
      { take: 1 },
    );
    if (prior.length) return response.json({ replayed: true, audit: prior[0] });
    if (request.params.resource === "cases") {
      const actionMap: Record<string, string> = {
        message: "MESSAGE",
        "request-buyer": "REQUEST_BUYER",
        "request-seller": "REQUEST_SELLER",
        review: "REVIEW",
        resolve: "RESOLVE",
        close: "CLOSE",
        reopen: "REOPEN",
        "scan-risk": "SCAN_RISK",
      };
      const input = marketplaceCaseAdminUpdateSchema.parse({
        ...(request.body as object),
        caseId: request.params.id,
        action: actionMap[request.params.action],
      });
      const before = await service.retrieveMarketplaceCase(input.caseId);
      let updated = before;
      if (input.action === "MESSAGE") {
        if (input.message.length < 2)
          return response
            .status(400)
            .json({
              code: "message_required",
              message: "A case message is required.",
            });
        await service.addMarketplaceCaseMessage({
          caseId: before.id,
          authorType: "MODERATOR",
          authorReference: identity.userId,
          message: input.message,
          idempotencyKey: `${idempotencyKey}:message`,
        });
        updated = await service.retrieveMarketplaceCase(before.id);
      } else if (["REQUEST_BUYER", "REQUEST_SELLER"].includes(input.action)) {
        if (input.message.length < 2)
          return response
            .status(400)
            .json({
              code: "message_required",
              message: "Tell the participant what information is needed.",
            });
        await service.addMarketplaceCaseMessage({
          caseId: before.id,
          authorType: "MODERATOR",
          authorReference: identity.userId,
          message: input.message,
          idempotencyKey: `${idempotencyKey}:message`,
        });
        updated = await service.updateMarketplaceCases({
          id: before.id,
          status:
            input.action === "REQUEST_BUYER"
              ? "AWAITING_BUYER"
              : "AWAITING_SELLER",
          priority: input.priority ?? before.priority,
          assigned_to: identity.userId,
        });
      } else if (input.action === "REVIEW") {
        updated = await service.updateMarketplaceCases({
          id: before.id,
          status: "UNDER_REVIEW",
          priority: input.priority ?? before.priority,
          assigned_to: identity.userId,
        });
      } else if (input.action === "RESOLVE") {
        if (input.resolution.length < 3)
          return response
            .status(400)
            .json({
              code: "resolution_required",
              message: "A case resolution is required.",
            });
        await service.addMarketplaceCaseMessage({
          caseId: before.id,
          authorType: "MODERATOR",
          authorReference: identity.userId,
          message: input.resolution,
          idempotencyKey: `${idempotencyKey}:message`,
        });
        updated = await service.updateMarketplaceCases({
          id: before.id,
          status: "RESOLVED",
          resolution: input.resolution,
          closed_at: new Date(),
          assigned_to: identity.userId,
        });
      } else if (input.action === "CLOSE") {
        updated = await service.updateMarketplaceCases({
          id: before.id,
          status: "CLOSED",
          resolution: input.resolution || before.resolution,
          closed_at: new Date(),
          assigned_to: identity.userId,
        });
      } else if (input.action === "REOPEN") {
        updated = await service.updateMarketplaceCases({
          id: before.id,
          status: "UNDER_REVIEW",
          resolution: null,
          closed_at: null,
          assigned_to: identity.userId,
        });
      } else if (input.action === "SCAN_RISK") {
        const messages = await service.listMarketplaceCaseMessages(
          { case_id: before.id, visible_to_participants: true },
          { order: { created_at: "ASC" }, take: 50 },
        );
        updated = await scanMarketplaceCaseRisk(
          service,
          before,
          messages
            .map((item) => item.body)
            .join("\n")
            .slice(0, 8_000),
          input.buyerMetadata,
        );
      }
      await audit(service, {
        actorType: "MODERATOR",
        actorReference: identity.userId,
        action: `admin.cases.${request.params.action}`,
        targetType: "case",
        targetId: before.id,
        requestId: identity.requestId,
        idempotencyKey,
        reason: input.message || input.resolution || null,
        before,
        after: updated,
      });
      return response.json({ item: updated });
    }
    if (reason.length < 3)
      return response
        .status(400)
        .json({
          code: "reason_required",
          message: "A moderation reason is required.",
        });
    let before: any;
    let updated: any;
    if (
      request.params.resource === "offers" &&
      ["hold", "remove", "release"].includes(request.params.action)
    ) {
      before = await service.retrieveCardOffer(request.params.id);
      const status =
        request.params.action === "hold"
          ? "MODERATION_HOLD"
          : request.params.action === "remove"
            ? "REMOVED"
            : "PAUSED";
      updated = await service.updateCardOffers({
        id: before.id,
        status,
        moderation_reason: request.params.action === "release" ? null : reason,
        version: Number(before.version) + 1,
      });
    } else if (
      request.params.resource === "sellers" &&
      ["suspend", "pause", "activate"].includes(request.params.action)
    ) {
      before = await service.retrieveMarketplaceSeller(request.params.id);
      const status =
        request.params.action === "suspend"
          ? "SUSPENDED"
          : request.params.action === "pause"
            ? "PAUSED"
            : "ACTIVE";
      updated = await service.updateMarketplaceSellers({
        id: before.id,
        status,
        suspended_reason: status === "SUSPENDED" ? reason : null,
      });
      if (status !== "ACTIVE") {
        const offers = await service.listCardOffers({
          seller_id: before.id,
          status: "ACTIVE",
        });
        if (offers.length)
          await service.updateCardOffers(
            offers.map((offer) => ({
              id: offer.id,
              status:
                status === "SUSPENDED"
                  ? ("MODERATION_HOLD" as const)
                  : ("PAUSED" as const),
              moderation_reason: reason,
              version: Number(offer.version) + 1,
            })),
          );
      }
    } else if (
      request.params.resource === "payouts" &&
      ["hold", "ready"].includes(request.params.action)
    ) {
      before = await service.retrieveSellerPayout(request.params.id);
      updated = await service.updateSellerPayouts({
        id: before.id,
        state: request.params.action === "hold" ? "HELD" : "READY",
        failure_reason: reason,
      });
    } else if (
      request.params.resource === "orders" &&
      ["cancel", "refund", "resolve"].includes(request.params.action)
    ) {
      before = await service.retrieveSellerOrder(request.params.id);
      updated = await service.resolveSellerOrder({
        sellerOrderId: before.id,
        action: request.params.action as "cancel" | "refund" | "resolve",
        actorReference: identity.userId,
        reason,
        idempotencyKey: `${idempotencyKey}:workflow`,
      });
    } else if (
      request.params.resource === "reports" &&
      ["resolve", "dismiss"].includes(request.params.action)
    ) {
      before = await service.retrieveMarketplaceReport(request.params.id);
      updated = await service.updateMarketplaceReports({
        id: before.id,
        status: request.params.action === "resolve" ? "RESOLVED" : "DISMISSED",
        resolution: reason,
        resolved_by: identity.userId,
        resolved_at: new Date(),
      });
    } else {
      return response
        .status(404)
        .json({ code: "not_found", message: "Moderation action not found." });
    }
    await audit(service, {
      actorType: "MODERATOR",
      actorReference: identity.userId,
      action: `admin.${request.params.resource}.${request.params.action}`,
      targetType: request.params.resource,
      targetId: request.params.id,
      requestId: identity.requestId,
      idempotencyKey,
      reason,
      before,
      after: updated,
    });
    response.json({ item: updated });
  } catch (error) {
    marketplaceError(response, error);
  }
}
