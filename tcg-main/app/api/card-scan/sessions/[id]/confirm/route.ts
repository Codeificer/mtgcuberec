import { NextRequest, NextResponse } from "next/server";
import { CardScanError, confirmCardScanCandidate, getCardScanResult, getOwnedCardScanSession, publicCardScanSession } from "@/lib/card-scan";
import { cardScanOwner, cardScanRouteError, requireCardScanMutation } from "@/lib/card-scan-route";
import { searchCards } from "@/lib/card-search-client";

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    requireCardScanMutation(request);
    const identity = await cardScanOwner(request);
    const session = getOwnedCardScanSession(params.id, identity.id);
    const body = await request.json().catch(() => ({})) as { scryfallId?: unknown; scanResultId?: unknown; manualCard?: unknown };
    if (typeof body.scryfallId !== "string") throw new CardScanError("Choose a catalog match.", 400, "candidate_required");
    const scanResultId = typeof body.scanResultId === "string" ? body.scanResultId : undefined;
    const candidates = scanResultId ? getCardScanResult(session, scanResultId).candidates : session.candidates;
    if (!candidates.some((item) => item.card.scryfallId === body.scryfallId) && body.manualCard && typeof body.manualCard === "object") {
      const manual = body.manualCard as Record<string, unknown>;
      const name = typeof manual.name === "string" ? manual.name.trim().slice(0, 120) : "";
      const set = typeof manual.set === "string" ? manual.set.trim().slice(0, 80) : "";
      const collectorNumber = typeof manual.collectorNumber === "string" ? manual.collectorNumber.trim().slice(0, 40) : "";
      if (name && set && collectorNumber) {
        const result = await searchCards({ q: name, set, collectorNumber, includePrintings: true, pageSize: 12 });
        const verified = result.items.find((card) => card.scryfallId === body.scryfallId);
        if (verified) candidates.push({ card: verified, confidence: 1, reasons: ["Seller confirmed from exact catalog search"] });
      }
    }
    const candidate = confirmCardScanCandidate(session, body.scryfallId, scanResultId);
    return NextResponse.json({ session: publicCardScanSession(session), candidate });
  } catch (error) {
    return cardScanRouteError(error);
  }
}
