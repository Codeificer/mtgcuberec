import { NextRequest, NextResponse } from "next/server";
import { toDataURL } from "qrcode";
import { getOwnedCardScanSession, publicCardScanSession, regenerateCardScanCapture } from "@/lib/card-scan";
import { cardScanOwner, cardScanRouteError, requireCardScanMutation } from "@/lib/card-scan-route";

export const runtime = "nodejs";

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    requireCardScanMutation(request);
    const identity = await cardScanOwner(request);
    const session = getOwnedCardScanSession(params.id, identity.id);
    const captureToken = regenerateCardScanCapture(session);
    const origin = process.env.TCGREC_PUBLIC_URL?.trim() ? new URL(process.env.TCGREC_PUBLIC_URL).origin : request.nextUrl.origin;
    const captureUrl = new URL(`/sell/scan/${encodeURIComponent(captureToken)}`, origin).toString();
    const qrCode = await toDataURL(captureUrl, { errorCorrectionLevel: "M", margin: 2, width: 320 });
    return NextResponse.json({ session: publicCardScanSession(session), captureUrl, qrCode });
  } catch (error) {
    return cardScanRouteError(error);
  }
}
