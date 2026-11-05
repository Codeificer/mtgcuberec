import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createObjectStorage } from "@repo/object-storage";
import { CardScanError, getCardScanPhoto, getCardScanResult, getOwnedCardScanSession } from "@/lib/card-scan";
import { cardScanOwner, cardScanRouteError, requireCardScanMutation } from "@/lib/card-scan-route";

const extensions: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export const runtime = "nodejs";

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    requireCardScanMutation(request);
    const identity = await cardScanOwner(request);
    const session = getOwnedCardScanSession(params.id, identity.id);
    const body = await request.json().catch(() => ({})) as { scanResultId?: unknown };
    const scanResultId = typeof body.scanResultId === "string" ? body.scanResultId : undefined;
    const result = scanResultId ? getCardScanResult(session, scanResultId) : undefined;
    if (result ? !result.confirmedCardId : (session.status !== "confirmed" || !session.confirmedCardId)) {
      throw new CardScanError("Confirm the catalog match before using scan photos in a listing.", 409, "confirmation_required");
    }
    const storage = createObjectStorage();
    if (!storage.configured) throw new CardScanError("Listing photo storage is not configured.", 503, "storage_unavailable");
    const owner = createHash("sha256").update(identity.id).digest("hex").slice(0, 24);
    const urls: string[] = [];
    for (const side of ["front", "back"] as const) {
      if (!(result?.photos ?? session.photos)[side]) continue;
      const photo = getCardScanPhoto(session, side, scanResultId);
      const extension = extensions[photo.contentType];
      urls.push(await storage.upload(
        `marketplace/${owner}/scans/${session.id}-${scanResultId ?? "single"}-${side}.${extension}`,
        photo.bytes,
        photo.contentType,
      ));
    }
    return NextResponse.json({ urls });
  } catch (error) {
    return cardScanRouteError(error);
  }
}
