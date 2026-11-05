"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, Pause, Play } from "lucide-react";
import { ContinuousCardCamera } from "@/components/continuous-card-camera";
import type { PublicCardScanSession } from "@/lib/card-scan";
import { compressCardImage, scanApi } from "@/lib/card-scan-client";
import { CARD_SCAN_MAX_RESULTS } from "@/lib/card-scan-constants";

export default function CardScanCapture({ token }: { token: string }) {
  const [session, setSession] = useState<PublicCardScanSession | null>(null);
  const [hints, setHints] = useState({ q: "", set: "", collectorNumber: "" });
  const [busy, setBusy] = useState(false);
  const [finished, setFinished] = useState(false);
  const [message, setMessage] = useState("Connecting to your computer…");

  useEffect(() => {
    void scanApi<{ session: PublicCardScanSession }>(`/api/card-scan/capture/${encodeURIComponent(token)}/connect`, { method: "POST" })
      .then((result) => {
        setSession(result.session);
        setMessage(result.session.results.length
          ? `${result.session.results.length} card${result.session.results.length === 1 ? "" : "s"} already in this batch. Place the next card under the camera.`
          : "Connected. The camera will capture automatically when a card is steady.");
      })
      .catch((error) => setMessage(error instanceof Error ? error.message : "This phone link is unavailable."));
  }, [token]);

  async function scan(file: File) {
    if (!session || busy || session.results.length >= CARD_SCAN_MAX_RESULTS) return;
    setBusy(true);
    setMessage("Preparing the card image…");
    try {
      let active = session;
      if (["ready", "failed"].includes(active.status) || active.photos.front.present) {
        const reset = await scanApi<{ session: PublicCardScanSession }>(`/api/card-scan/capture/${encodeURIComponent(token)}/next`, { method: "POST" });
        active = reset.session;
        setSession(active);
      }
      const compressed = await compressCardImage(file);
      if (compressed.size > 8 * 1024 * 1024) throw new Error("Use a photo no larger than 8 MB.");
      setMessage("Sending the card to your computer…");
      const form = new FormData();
      form.set("side", "front");
      form.set("image", compressed);
      const uploaded = await scanApi<{ session: PublicCardScanSession }>(`/api/card-scan/capture/${encodeURIComponent(token)}/photos`, { method: "POST", body: form });
      setSession(uploaded.session);
      setMessage("Identifying the card…");
      const result = await scanApi<{ session: PublicCardScanSession }>(`/api/card-scan/capture/${encodeURIComponent(token)}/identify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(hints),
      });
      setSession(result.session);
      if (result.session.status === "ready") {
        const count = result.session.results.length;
        setMessage(count >= CARD_SCAN_MAX_RESULTS
          ? `Batch complete. Review all ${count} cards on your computer.`
          : `Card ${count} sent. Remove it and place the next card in the frame.`);
      } else {
        setMessage(result.session.error ?? "No match was found. Remove the card and try again, or add an optional search hint.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The card could not be scanned.");
    } finally {
      setBusy(false);
    }
  }

  const scannedCount = session?.results.length ?? 0;
  const batchFull = scannedCount >= CARD_SCAN_MAX_RESULTS;

  return <main className="shell content-section card-scan-mobile card-scan-mobile--continuous">
    <p className="eyebrow">Secure continuous capture</p>
    <h1>Scan cards hands-free</h1>
    <p>Hold the camera above one card at a time. TCGRec captures a clear, steady frame automatically and queues likely matches on the paired computer. You still confirm every exact printing before adding inventory.</p>

    {!session ? <section className="card-scan-mobile__connecting"><Loader2 className="spin" /><p role="status">{message}</p></section> : finished || batchFull ? (
      <section className="card-scan-mobile__complete">
        <CheckCircle2 />
        <h2>{batchFull ? "Scan batch complete" : "Scanning paused"}</h2>
        <p>{message}</p>
        <p>Return to the paired computer to review and add each exact printing.</p>
        {!batchFull && <button className="button button--outline button--small" type="button" onClick={() => setFinished(false)}><Play size={16} /> Continue scanning</button>}
      </section>
    ) : (
      <>
        <ContinuousCardCamera disabled={busy} scannedCount={scannedCount} maximum={CARD_SCAN_MAX_RESULTS} onCapture={scan} />
        <div className="continuous-card-camera__message"><p role="status" className={session.status === "failed" ? "form-error" : "form-note"}>{message}</p><button type="button" className="text-button" disabled={busy} onClick={() => setFinished(true)}><Pause size={15} /> Finish scanning</button></div>
        <details className="card-scan-mobile__hints">
          <summary>Recognition needs help?</summary>
          <p>Optional hints apply to the next card only. They are useful when automatic recognition is not configured or artwork is difficult to read.</p>
          <div className="card-scan-hints">
            <label>Card name<input value={hints.q} onChange={(event) => setHints({ ...hints, q: event.target.value })} placeholder="Sol Ring" /></label>
            <label>Set<input value={hints.set} onChange={(event) => setHints({ ...hints, set: event.target.value })} placeholder="CMM" /></label>
            <label>Collector #<input value={hints.collectorNumber} onChange={(event) => setHints({ ...hints, collectorNumber: event.target.value })} placeholder="396" /></label>
          </div>
        </details>
      </>
    )}
    {session?.status === "failed" && <Link className="button button--outline button--small" href="/sell/inventory/add">Search manually</Link>}
  </main>;
}
