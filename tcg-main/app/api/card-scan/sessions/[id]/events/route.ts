import { NextRequest } from "next/server";
import { getOwnedCardScanSession, publicCardScanSession } from "@/lib/card-scan";
import { cardScanOwner, cardScanRouteError } from "@/lib/card-scan-route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const identity = await cardScanOwner(request);
    getOwnedCardScanSession(params.id, identity.id);
    const encoder = new TextEncoder();
    let interval: ReturnType<typeof setInterval> | undefined;
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        const send = () => {
          try {
            const session = getOwnedCardScanSession(params.id, identity.id);
            controller.enqueue(encoder.encode(`event: scan\ndata: ${JSON.stringify(publicCardScanSession(session))}\n\n`));
            const terminal = session.status === "cancelled"
              || (session.mode === "direct" && ["ready", "failed", "confirmed"].includes(session.status));
            if (terminal) {
              if (interval) clearInterval(interval);
              controller.close();
            }
          } catch {
            if (interval) clearInterval(interval);
            controller.close();
          }
        };
        send();
        interval = setInterval(send, 1000);
        request.signal.addEventListener("abort", () => {
          if (interval) clearInterval(interval);
          try { controller.close(); } catch { /* already closed */ }
        }, { once: true });
      },
      cancel() {
        if (interval) clearInterval(interval);
      },
    });
    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "private, no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    return cardScanRouteError(error);
  }
}
