import { NextRequest, NextResponse } from "next/server";
import { cancelCardScanSession, getOwnedCardScanSession, publicCardScanSession } from "@/lib/card-scan";
import { cardScanOwner, cardScanRouteError, requireCardScanMutation } from "@/lib/card-scan-route";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const identity = await cardScanOwner(request);
    return NextResponse.json({ session: publicCardScanSession(getOwnedCardScanSession(params.id, identity.id)) }, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return cardScanRouteError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    requireCardScanMutation(request);
    const identity = await cardScanOwner(request);
    const session = getOwnedCardScanSession(params.id, identity.id);
    cancelCardScanSession(session);
    return NextResponse.json({ session: publicCardScanSession(session) });
  } catch (error) {
    return cardScanRouteError(error);
  }
}
