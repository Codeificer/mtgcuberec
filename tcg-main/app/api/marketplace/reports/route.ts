import { NextRequest, NextResponse } from "next/server";
import { marketplaceReportInputSchema } from "@repo/marketplace-contracts";
import { jsonBody, marketplaceMutationContext, marketplaceRouteError } from "@/lib/marketplace-route";

export async function POST(request: NextRequest) {
  const context = await marketplaceMutationContext(request);
  if ("response" in context) return context.response;
  try {
    const input = marketplaceReportInputSchema.parse(await jsonBody(request));
    return NextResponse.json(await context.client.report(context.actor, input, context.idempotencyKey), { status: 201 });
  } catch (error) { return marketplaceRouteError(error); }
}
