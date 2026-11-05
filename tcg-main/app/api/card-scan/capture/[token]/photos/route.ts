import { NextRequest, NextResponse } from "next/server";
import { enforceCardScanRateLimit, getCapturedCardScanSession, publicCardScanSession, storeCardScanPhoto } from "@/lib/card-scan";
import { cardScanPhotoUpload, cardScanRouteError, requireCardScanMutation } from "@/lib/card-scan-route";

export const runtime = "nodejs";

export async function POST(request: NextRequest, { params }: { params: { token: string } }) {
  try {
    requireCardScanMutation(request);
    enforceCardScanRateLimit(`upload:${params.token.slice(0, 12)}`, 30, 10 * 60 * 1000);
    const session = getCapturedCardScanSession(params.token);
    const upload = await cardScanPhotoUpload(request);
    storeCardScanPhoto(session, upload.side, upload.photo);
    return NextResponse.json({ session: publicCardScanSession(session) });
  } catch (error) {
    return cardScanRouteError(error);
  }
}
