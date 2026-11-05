import { NextRequest, NextResponse } from "next/server";
import { marketplaceCaseMessageSchema } from "@repo/marketplace-contracts";
import {
  jsonBody,
  marketplaceMutationContext,
  marketplaceRouteError,
} from "@/lib/marketplace-route";

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  const context = await marketplaceMutationContext(request);
  if ("response" in context) return context.response;
  try {
    const input = marketplaceCaseMessageSchema.parse({
      ...((await jsonBody(request)) as object),
      caseId: params.id,
    });
    return NextResponse.json(
      await context.client.caseMessage(
        context.actor,
        params.id,
        input,
        context.idempotencyKey,
      ),
      { status: 201 },
    );
  } catch (error) {
    return marketplaceRouteError(error);
  }
}
