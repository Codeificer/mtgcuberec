import { NextRequest, NextResponse } from "next/server";
import { importRequestSchema } from "@repo/marketplace-contracts";
import { resolveAuthoritativeInventoryInput } from "@/lib/marketplace-inventory";
import {
  jsonBody,
  marketplaceMutationContext,
  marketplaceRouteError,
} from "@/lib/marketplace-route";

export async function POST(request: NextRequest) {
  const context = await marketplaceMutationContext(request, "SELL_MARKETPLACE");
  if ("response" in context) return context.response;
  try {
    const parsed = importRequestSchema.parse(await jsonBody(request));
    const rows = [];
    for (const row of parsed.rows) {
      const authoritative = await resolveAuthoritativeInventoryInput(row);
      rows.push({ ...row, ...authoritative });
    }
    return NextResponse.json(
      await context.client.importInventory(
        context.actor,
        { ...parsed, rows },
        context.idempotencyKey,
      ),
      { status: 207 },
    );
  } catch (error) {
    return marketplaceRouteError(error);
  }
}
