import { NextRequest, NextResponse } from "next/server";
import { enforceCardScanRateLimit, getCapturedCardScanSession, publicCardScanSession } from "@/lib/card-scan";
import { identifyCardScan } from "@/lib/card-scan-recognition";
import { cardScanHints, cardScanRouteError, requireCardScanMutation } from "@/lib/card-scan-route";

export const runtime = "nodejs";

export async function POST(request: NextRequest, { params }: { params: { token: string } }) {
  try {
    requireCardScanMutation(request);
    enforceCardScanRateLimit(`identify:${params.token.slice(0, 12)}`, 20, 10 * 60 * 1000);
    const session = getCapturedCardScanSession(params.token);
    await identifyCardScan(session, await cardScanHints(request));
    return NextResponse.json({ session: publicCardScanSession(session) });
  } catch (error) {
    return cardScanRouteError(error);
  }
}
