import { NextRequest, NextResponse } from "next/server";
import { getOwnedCardScanSession, publicCardScanSession, storeCardScanPhoto } from "@/lib/card-scan";
import { cardScanOwner, cardScanPhotoUpload, cardScanRouteError, requireCardScanMutation } from "@/lib/card-scan-route";

export const runtime = "nodejs";

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    requireCardScanMutation(request);
    const identity = await cardScanOwner(request);
    const session = getOwnedCardScanSession(params.id, identity.id);
    const upload = await cardScanPhotoUpload(request);
    storeCardScanPhoto(session, upload.side, upload.photo);
    return NextResponse.json({ session: publicCardScanSession(session) });
  } catch (error) {
    return cardScanRouteError(error);
  }
}
