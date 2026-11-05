import { NextRequest, NextResponse } from "next/server";
import { connectCapturedCardScanSession, enforceCardScanRateLimit, publicCardScanSession } from "@/lib/card-scan";
import { cardScanRouteError, requireCardScanMutation } from "@/lib/card-scan-route";

export async function POST(request: NextRequest, { params }: { params: { token: string } }) {
  try {
    requireCardScanMutation(request);
    enforceCardScanRateLimit(`connect:${params.token.slice(0, 12)}`, 30, 10 * 60 * 1000);
    const session = connectCapturedCardScanSession(params.token);
    return NextResponse.json({ session: publicCardScanSession(session) });
  } catch (error) {
    return cardScanRouteError(error);
  }
}
