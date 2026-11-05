import { NextRequest, NextResponse } from "next/server";
import { getCardScanPhoto, getOwnedCardScanSession, publicCardScanSession, removeCardScanPhoto } from "@/lib/card-scan";
import { cardScanOwner, cardScanRouteError, requireCardScanMutation } from "@/lib/card-scan-route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, { params }: { params: { id: string; side: string } }) {
  try {
    const identity = await cardScanOwner(request);
    const session = getOwnedCardScanSession(params.id, identity.id);
    if (params.side !== "front" && params.side !== "back") return new NextResponse(null, { status: 404 });
    const photo = getCardScanPhoto(session, params.side);
    const body = photo.bytes.buffer.slice(photo.bytes.byteOffset, photo.bytes.byteOffset + photo.bytes.byteLength) as ArrayBuffer;
    return new NextResponse(body, {
      headers: {
        "Content-Type": photo.contentType,
        "Content-Disposition": "inline",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return cardScanRouteError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string; side: string } }) {
  try {
    requireCardScanMutation(request);
    const identity = await cardScanOwner(request);
    const session = getOwnedCardScanSession(params.id, identity.id);
    if (params.side !== "front" && params.side !== "back") return new NextResponse(null, { status: 404 });
    removeCardScanPhoto(session, params.side);
    return NextResponse.json({ session: publicCardScanSession(session) });
  } catch (error) {
    return cardScanRouteError(error);
  }
}
