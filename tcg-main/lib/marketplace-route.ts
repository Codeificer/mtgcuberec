import { NextRequest, NextResponse } from "next/server";
import { idempotencyKeySchema } from "@repo/marketplace-contracts";
import type { TcgRecFeature } from "@repo/moderation-policy";
import { rejectCrossOrigin } from "@/lib/cart-session";
import {
  getMarketplaceIdentity,
  marketplaceActor,
  marketplaceApiError,
  marketplaceClient,
} from "@/lib/marketplace-server";

export async function marketplaceMutationContext(
  request: NextRequest,
  feature?: TcgRecFeature,
) {
  const blocked = rejectCrossOrigin(request);
  if (blocked) return { response: blocked } as const;
  const identity = await getMarketplaceIdentity(request);
  if (!identity)
    return {
      response: NextResponse.json(
        {
          error: "Sign in with a verified, active TCGRec account.",
          code: "unauthorized",
        },
        { status: 401 },
      ),
    } as const;
  if (feature && identity.restrictedFeatures.includes(feature)) {
    return {
      response: NextResponse.json(
        {
          error:
            feature === "BUY_MARKETPLACE"
              ? "Buying is restricted for this account."
              : "Selling is restricted for this account.",
          code: "feature_restricted",
        },
        { status: 403 },
      ),
    } as const;
  }
  const parsedKey = idempotencyKeySchema.safeParse(
    request.headers.get("x-idempotency-key"),
  );
  if (!parsedKey.success) {
    return {
      response: NextResponse.json(
        {
          error: "A valid idempotency key is required.",
          code: "missing_idempotency_key",
        },
        { status: 400 },
      ),
    } as const;
  }
  const idempotencyKey = parsedKey.data;
  return {
    identity,
    actor: marketplaceActor(identity),
    client: marketplaceClient(),
    idempotencyKey,
  } as const;
}

export function marketplaceRouteError(error: unknown) {
  const result = marketplaceApiError(error);
  return NextResponse.json(result.body, { status: result.status });
}

export async function jsonBody(request: NextRequest): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new Error("invalid_json");
  }
}
