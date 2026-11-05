import { NextRequest, NextResponse } from "next/server";
import { marketplaceCheckoutSchema } from "@repo/marketplace-contracts";
import {
  clearMarketplaceCartCookie,
  readMarketplaceCartId,
  setOrderCookie,
} from "@/lib/cart-session";
import {
  jsonBody,
  marketplaceMutationContext,
  marketplaceRouteError,
} from "@/lib/marketplace-route";
import {
  awardMarketplaceRewards,
  consumeStoreCredit,
} from "@/lib/marketplace-account";

export async function POST(request: NextRequest) {
  const context = await marketplaceMutationContext(request, "BUY_MARKETPLACE");
  if ("response" in context) return context.response;
  const cartReference = readMarketplaceCartId();
  if (!cartReference)
    return NextResponse.json(
      { error: "Your marketplace cart is empty." },
      { status: 400 },
    );
  try {
    const body = (await jsonBody(request)) as Record<string, unknown>;
    const input = marketplaceCheckoutSchema.parse({
      ...body,
      cartReference,
      email: context.identity.email,
      countryCode: body.countryCode ?? "US",
    });
    const result = await context.client.checkout<{
      order: { id: string; orderNumber: string };
      sandbox: boolean;
    }>(context.actor, input, context.idempotencyKey);
    const creditAppliedMinor =
      body.useStoreCredit === true
        ? await consumeStoreCredit(
            context.identity.id,
            input.confirmedTotalMinor,
          )
        : 0;
    const rewardPointsEarned = await awardMarketplaceRewards({
      userId: context.identity.id,
      activity: "PURCHASE",
      reference: `order:${result.order.id}`,
      purchaseSubtotalMinor: input.confirmedTotalMinor,
    });
    const response = NextResponse.json(
      { ...result, creditAppliedMinor, rewardPointsEarned },
      { status: 201 },
    );
    setOrderCookie(response, result.order.id);
    clearMarketplaceCartCookie(response);
    return response;
  } catch (error) {
    return marketplaceRouteError(error);
  }
}
