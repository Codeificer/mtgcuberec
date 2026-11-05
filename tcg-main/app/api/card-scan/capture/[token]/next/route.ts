import { NextRequest, NextResponse } from "next/server";
import {
  enforceCardScanRateLimit,
  getCapturedCardScanSession,
  publicCardScanSession,
  startNextCardScan,
} from "@/lib/card-scan";
import { cardScanRouteError, requireCardScanMutation } from "@/lib/card-scan-route";

export async function POST(request: NextRequest, { params }: { params: { token: string } }) {
  try {
    requireCardScanMutation(request);
    enforceCardScanRateLimit(`next:${params.token.slice(0, 12)}`, 30, 10 * 60 * 1000);
    const session = getCapturedCardScanSession(params.token);
    startNextCardScan(session);
    return NextResponse.json({ session: publicCardScanSession(session) });
  } catch (error) {
    return cardScanRouteError(error);
  }
}
