import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { evaluateMarketplaceWatches } from "@/lib/marketplace-watch-job";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const secret = process.env.CRON_SECRET ?? "";
  const provided = request.headers.get("x-cron-secret") ?? "";
  if (
    !secret ||
    secret.length !== provided.length ||
    !timingSafeEqual(Buffer.from(secret), Buffer.from(provided))
  )
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(await evaluateMarketplaceWatches());
}
