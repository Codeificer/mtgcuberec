import { NextRequest, NextResponse } from "next/server";
import { offerUpdateSchema } from "@repo/marketplace-contracts";
import {
  jsonBody,
  marketplaceMutationContext,
  marketplaceRouteError,
} from "@/lib/marketplace-route";

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  const context = await marketplaceMutationContext(request, "SELL_MARKETPLACE");
  if ("response" in context) return context.response;
  try {
    const input = offerUpdateSchema.parse(await jsonBody(request));
    return NextResponse.json(
      await context.client.updateOffer(
        context.actor,
        params.id,
        input,
        context.idempotencyKey,
      ),
    );
  } catch (error) {
    return marketplaceRouteError(error);
  }
}
