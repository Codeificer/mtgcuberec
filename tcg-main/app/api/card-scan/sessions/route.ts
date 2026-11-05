import { NextRequest, NextResponse } from "next/server";
import { toDataURL } from "qrcode";
import { createCardScanSession, publicCardScanSession } from "@/lib/card-scan";
import { cardScanOwner, cardScanRouteError, requireCardScanMutation } from "@/lib/card-scan-route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function publicOrigin(request: NextRequest) {
  const configured = process.env.TCGREC_PUBLIC_URL?.trim();
  const origin = configured ? new URL(configured).origin : request.nextUrl.origin;
  const protocol = new URL(origin).protocol;
  if (protocol !== "https:" && !(process.env.NODE_ENV !== "production" && protocol === "http:")) {
    throw new Error("invalid_public_origin");
  }
  return origin;
}

export async function POST(request: NextRequest) {
  try {
    requireCardScanMutation(request);
    const identity = await cardScanOwner(request);
    const body = await request.json().catch(() => ({})) as { mode?: unknown };
    const mode = body.mode === "paired" ? "paired" : "direct";
    const { session, captureToken } = createCardScanSession(identity.id, mode);
    if (!captureToken) return NextResponse.json({ session: publicCardScanSession(session) }, { status: 201 });
    const captureUrl = new URL(`/sell/scan/${encodeURIComponent(captureToken)}`, publicOrigin(request)).toString();
    const qrCode = await toDataURL(captureUrl, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 320,
      color: { dark: "#0a1820", light: "#ffffff" },
    });
    return NextResponse.json({ session: publicCardScanSession(session), captureUrl, qrCode }, { status: 201 });
  } catch (error) {
    return cardScanRouteError(error);
  }
}
