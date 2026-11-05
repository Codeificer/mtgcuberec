import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { defineMiddlewares } from "@medusajs/framework/http";
import { verifyServiceAssertion } from "@repo/marketplace-client";

function verifyMarketplaceAssertion(
  request: MedusaRequest,
  response: MedusaResponse,
  next: MedusaNextFunction,
) {
  const token = request.headers["x-tcgrec-assertion"];
  const secret =
    process.env.MARKETPLACE_ASSERTION_SECRET ??
    (process.env.NODE_ENV === "production"
      ? ""
      : "tcgrec-local-marketplace-assertion-secret-v1");
  const assertion = verifyServiceAssertion(
    Array.isArray(token) ? (token[0] ?? "") : (token ?? ""),
    {
      audience:
        process.env.MARKETPLACE_ASSERTION_AUDIENCE ??
        "tcgrec-medusa-marketplace",
      secret,
    },
  );
  if (!assertion) {
    response
      .status(401)
      .json({
        code: "invalid_assertion",
        message: "A valid service assertion is required.",
      });
    return;
  }
  (
    request as MedusaRequest & {
      marketplaceIdentity: { userId: string; requestId: string };
    }
  ).marketplaceIdentity = {
    userId: assertion.userId,
    requestId: assertion.requestId,
  };
  next();
}

export default defineMiddlewares({
  routes: [
    {
      matcher: /^\/(?:marketplace|gift-cards)\/internal(?:\/.*)?$/,
      middlewares: [verifyMarketplaceAssertion],
    },
  ],
});
