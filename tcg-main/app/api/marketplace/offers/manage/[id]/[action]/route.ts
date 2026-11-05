import { NextRequest, NextResponse } from "next/server";
import {
  marketplaceMutationContext,
  marketplaceRouteError,
} from "@/lib/marketplace-route";

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string; action: string } },
) {
  const context = await marketplaceMutationContext(request, "SELL_MARKETPLACE");
  if ("response" in context) return context.response;
  if (!/^(publish|pause|remove)$/.test(params.action))
    return NextResponse.json(
      { error: "Unknown listing action." },
      { status: 404 },
    );
  try {
    return NextResponse.json(
      await context.client.offerAction(
        context.actor,
        params.id,
        params.action,
        context.idempotencyKey,
      ),
    );
  } catch (error) {
    return marketplaceRouteError(error);
  }
}
