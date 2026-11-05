import { NextRequest, NextResponse } from "next/server";
import { sellerFeedbackInputSchema } from "@repo/marketplace-contracts";
import {
  jsonBody,
  marketplaceMutationContext,
  marketplaceRouteError,
} from "@/lib/marketplace-route";
import { awardMarketplaceRewards } from "@/lib/marketplace-account";

export async function POST(request: NextRequest) {
  const context = await marketplaceMutationContext(request);
  if ("response" in context) return context.response;
  try {
    const input = sellerFeedbackInputSchema.parse(await jsonBody(request));
    const result = await context.client.leaveFeedback(
      context.actor,
      input,
      context.idempotencyKey,
    );
    const rewardPointsEarned = await awardMarketplaceRewards({
      userId: context.identity.id,
      activity: "REVIEW",
      reference: `review:${input.sellerOrderId}`,
    });
    return NextResponse.json(
      { ...(result as Record<string, unknown>), rewardPointsEarned },
      { status: 201 },
    );
  } catch (error) {
    return marketplaceRouteError(error);
  }
}
