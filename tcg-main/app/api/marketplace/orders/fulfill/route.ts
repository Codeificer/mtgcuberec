import { NextRequest } from "next/server";
import { fulfillmentUpdateSchema } from "@repo/marketplace-contracts";
import {
  jsonBody,
  marketplaceMutationContext,
  marketplaceRouteError,
} from "@/lib/marketplace-route";

export async function POST(request: NextRequest) {
  const context = await marketplaceMutationContext(request, "SELL_MARKETPLACE");
  if ("response" in context) return context.response;
  try {
    const input = fulfillmentUpdateSchema.parse(await jsonBody(request));
    return Response.json(
      await context.client.fulfill(
        context.actor,
        input,
        context.idempotencyKey,
      ),
    );
  } catch (error) {
    return marketplaceRouteError(error);
  }
}
