import { NextRequest, NextResponse } from "next/server";
import { getOwnedCardScanSession, publicCardScanSession } from "@/lib/card-scan";
import { identifyCardScan } from "@/lib/card-scan-recognition";
import { cardScanHints, cardScanOwner, cardScanRouteError, requireCardScanMutation } from "@/lib/card-scan-route";

export const runtime = "nodejs";

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    requireCardScanMutation(request);
    const identity = await cardScanOwner(request);
    const session = getOwnedCardScanSession(params.id, identity.id);
    await identifyCardScan(session, await cardScanHints(request));
    return NextResponse.json({ session: publicCardScanSession(session) });
  } catch (error) {
    return cardScanRouteError(error);
  }
}
