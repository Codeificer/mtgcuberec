"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { Camera, Check, Copy, ImagePlus, Loader2, RefreshCw, Smartphone, Trash2, X } from "lucide-react";
import type { PublicCardScanSession, CardScanCandidate, CardScanSide } from "@/lib/card-scan";
import { cardScanStatusLabel, compressCardImage, scanApi } from "@/lib/card-scan-client";
import { InventoryAddForm } from "@/components/seller-workspace";

type SessionPayload = {
  session: PublicCardScanSession;
  captureUrl?: string;
  qrCode?: string;
  candidate?: CardScanCandidate;
};

function PhotoChoice({
  side,
  file,
  preview,
  onFile,
  onRemove,
}: {
  side: CardScanSide;
  file?: File;
  preview?: string;
  onFile: (side: CardScanSide, event: ChangeEvent<HTMLInputElement>) => void;
  onRemove: (side: CardScanSide) => void;
}) {
  const title = side === "front" ? "Front photo" : "Back photo (optional)";
  return <article className="card-scan-photo">
    <strong>{title}</strong>
    {preview ? <img src={preview} alt={`${side} of card preview`} /> : <div className="card-scan-photo__empty"><Camera /><span>Keep the whole card in frame</span></div>}
    <div>
      <label className="button button--outline button--small">{file ? "Retake" : side === "front" ? "Take front photo" : "Add back photo"}<input className="sr-only" type="file" accept="image/*" capture="environment" onChange={(event) => onFile(side, event)} /></label>
      {file && <button className="text-button" type="button" onClick={() => onRemove(side)}><Trash2 size={15} /> Remove</button>}
    </div>
  </article>;
}

function CandidateList({ candidates, busy, headingId = "scan-candidates-heading", onConfirm }: { candidates: CardScanCandidate[]; busy: boolean; headingId?: string; onConfirm: (candidate: CardScanCandidate) => void }) {
  if (!candidates.length) return null;
  return <section className="card-scan-candidates" aria-labelledby={headingId}>
    <div><p className="eyebrow">Possible matches</p><h3 id={headingId}>Confirm the exact printing</h3><p>Check set, collector number, artwork, foil treatment, and variant before continuing.</p></div>
    <div className="card-scan-candidate-grid">{candidates.map((candidate) => <article key={candidate.card.scryfallId}>
      {(candidate.card.previewImageUrl ?? candidate.card.imageUrl) && <img src={candidate.card.previewImageUrl ?? candidate.card.imageUrl} alt="" />}
      <div><strong>{candidate.card.name}</strong><span>{candidate.card.setName ?? candidate.card.set} · {candidate.card.set.toUpperCase()} #{candidate.card.collectorNumber}</span><small>{Math.round(candidate.confidence * 100)}% match · {candidate.reasons.join(" · ")}</small></div>
      <button className="button button--small" type="button" disabled={busy} onClick={() => onConfirm(candidate)}><Check size={15} /> Select this printing</button>
    </article>)}</div>
  </section>;
}

export default function CardScanPanel({
  basePath,
  initialHints,
  resumeSessionId,
}: {
  basePath: "/sell/inventory" | "/sell/inventory/add";
  initialHints: { q: string; set: string; collectorNumber: string };
  resumeSessionId?: string;
}) {
  const router = useRouter();
  const cameraInput = useRef<HTMLInputElement>(null);
  const uploadInput = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"direct" | "paired">("direct");
  const [files, setFiles] = useState<Partial<Record<CardScanSide, File>>>({});
  const [previews, setPreviews] = useState<Partial<Record<CardScanSide, string>>>({});
  const previewsRef = useRef(previews);
  previewsRef.current = previews;
  const [session, setSession] = useState<PublicCardScanSession | null>(null);
  const [captureUrl, setCaptureUrl] = useState("");
  const [qrCode, setQrCode] = useState("");
  const [hints, setHints] = useState(initialHints);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => () => Object.values(previewsRef.current).forEach((url) => url && URL.revokeObjectURL(url)), []);

  useEffect(() => {
    if (!resumeSessionId) return;
    void scanApi<SessionPayload>(`/api/card-scan/sessions/${resumeSessionId}`)
      .then((result) => { setSession(result.session); setMode("direct"); setOpen(true); setMessage(result.session.error ?? "Your scan photos are still available while you search manually."); })
      .catch(() => { /* Expired sessions simply fall back to the normal manual search. */ });
  }, [resumeSessionId]);

  useEffect(() => {
    if (!session?.id || mode !== "paired" || session.status === "cancelled") return;
    let poll: ReturnType<typeof setInterval> | undefined;
    const update = (next: PublicCardScanSession) => setSession(next);
    const eventSource = new EventSource(`/api/card-scan/sessions/${session.id}/events`);
    eventSource.addEventListener("scan", (event) => {
      try { update(JSON.parse((event as MessageEvent).data) as PublicCardScanSession); } catch { /* polling remains available */ }
    });
    eventSource.onerror = () => {
      eventSource.close();
      if (!poll) poll = setInterval(async () => {
        try { update((await scanApi<SessionPayload>(`/api/card-scan/sessions/${session.id}`)).session); } catch { /* surface expiry on the next action */ }
      }, 1500);
    };
    return () => { eventSource.close(); if (poll) clearInterval(poll); };
  }, [mode, session?.id]);

  async function choose(side: CardScanSide, event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    event.target.value = "";
    if (!selected) return;
    setMessage("Preparing photo…");
    const file = await compressCardImage(selected);
    if (file.size > 8 * 1024 * 1024) return setMessage("Use a photo no larger than 8 MB.");
    setFiles((current) => ({ ...current, [side]: file }));
    setPreviews((current) => {
      if (current[side]) URL.revokeObjectURL(current[side]!);
      return { ...current, [side]: URL.createObjectURL(file) };
    });
    setMode("direct");
    setOpen(true);
    setMessage("");
  }

  async function remove(side: CardScanSide) {
    setFiles((current) => { const next = { ...current }; delete next[side]; return next; });
    setPreviews((current) => { const next = { ...current }; if (next[side]) URL.revokeObjectURL(next[side]!); delete next[side]; return next; });
    if (session?.photos[side].present) {
      try {
        const result = await scanApi<SessionPayload>(`/api/card-scan/sessions/${session.id}/photos/${side}`, { method: "DELETE" });
        setSession(result.session);
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Could not remove that photo.");
      }
    }
  }

  async function uploadPhotos(sessionId: string, endpoint = `/api/card-scan/sessions/${sessionId}/photos`) {
    for (const side of ["front", "back"] as const) {
      const file = files[side];
      if (!file) continue;
      const form = new FormData(); form.set("side", side); form.set("image", file);
      const result = await scanApi<SessionPayload>(endpoint, { method: "POST", body: form });
      setSession(result.session);
    }
  }

  async function identifyDirect() {
    if (!files.front && !session?.photos.front.present) return setMessage("Take or upload the front of the card first.");
    setBusy(true); setMessage("Uploading the card photos…");
    try {
      const active = session?.mode === "direct"
        ? { session }
        : await scanApi<SessionPayload>("/api/card-scan/sessions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "direct" }) });
      setSession(active.session);
      if (files.front || files.back) await uploadPhotos(active.session.id);
      setMessage("Finding likely catalog matches…");
      const result = await scanApi<SessionPayload>(`/api/card-scan/sessions/${active.session.id}/identify`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(hints) });
      setSession(result.session);
      setMessage(result.session.error ?? (result.session.candidates.length ? "Review the possible matches below." : "No matches found."));
    } catch (error) { setMessage(error instanceof Error ? error.message : "The scan could not be completed."); }
    finally { setBusy(false); }
  }

  async function startPairing() {
    setBusy(true); setMessage("Creating a private phone link…"); setMode("paired"); setOpen(true);
    try {
      const result = await scanApi<SessionPayload>("/api/card-scan/sessions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "paired" }) });
      setSession(result.session); setCaptureUrl(result.captureUrl ?? ""); setQrCode(result.qrCode ?? ""); setMessage("");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not create a phone link."); }
    finally { setBusy(false); }
  }

  async function regenerate() {
    if (!session) return;
    setBusy(true);
    try {
      const result = await scanApi<SessionPayload>(`/api/card-scan/sessions/${session.id}/regenerate`, { method: "POST" });
      setSession(result.session); setCaptureUrl(result.captureUrl ?? ""); setQrCode(result.qrCode ?? ""); setMessage("A new phone link is ready.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not regenerate the link."); }
    finally { setBusy(false); }
  }

  async function copyCaptureLink() {
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(captureUrl);
      else {
        const textarea = document.createElement("textarea");
        textarea.value = captureUrl; textarea.style.position = "fixed"; textarea.style.opacity = "0";
        document.body.appendChild(textarea); textarea.select(); document.execCommand("copy"); textarea.remove();
      }
      setMessage("Phone link copied.");
    } catch {
      setMessage("Copy was blocked. Select the link from your browser address controls instead.");
    }
  }

  async function cancel() {
    if (session) await scanApi<SessionPayload>(`/api/card-scan/sessions/${session.id}`, { method: "DELETE" }).catch(() => null);
    setOpen(false); setSession(null); setCaptureUrl(""); setQrCode(""); setMessage("");
  }

  async function confirm(candidate: CardScanCandidate, scanResultId?: string) {
    if (!session) return;
    setBusy(true); setMessage("Confirming this printing…");
    try {
      const result = await scanApi<SessionPayload>(`/api/card-scan/sessions/${session.id}/confirm`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scryfallId: candidate.card.scryfallId, scanResultId }) });
      setSession(result.session);
      if (scanResultId) {
        setMessage(`${candidate.card.name} confirmed. Set condition and quantity below, or review another scanned card.`);
        setBusy(false);
        return;
      }
      const query = new URLSearchParams({ q: candidate.card.name, set: candidate.card.set, collectorNumber: candidate.card.collectorNumber ?? "", scanSession: session.id, scanCard: candidate.card.scryfallId });
      router.push(`${basePath}?${query.toString()}#catalog-results`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not confirm the match."); setBusy(false); }
  }

  function focusManualSearch() {
    const input = document.querySelector<HTMLInputElement>('.seller-catalog-filters input[name="q"]');
    input?.focus(); input?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  const remoteCandidates = session?.candidates ?? [];
  return <div className="card-scan-tool">
    {(session?.id ?? resumeSessionId) && <input type="hidden" name="scanSession" value={session?.id ?? resumeSessionId} />}
    <div className="card-scan-actions" aria-label="Card photo search options">
      <button type="button" className="button button--small" onClick={() => cameraInput.current?.click()}><Camera size={17} /> Scan Card</button>
      <button type="button" className="button button--outline button--small" onClick={startPairing} disabled={busy}><Smartphone size={17} /> Use Phone Camera</button>
      <button type="button" className="button button--outline button--small" onClick={() => uploadInput.current?.click()}><ImagePlus size={17} /> Upload Photo</button>
      <input ref={cameraInput} className="sr-only" type="file" accept="image/*" capture="environment" onChange={(event) => void choose("front", event)} />
      <input ref={uploadInput} className="sr-only" type="file" accept="image/*" onChange={(event) => void choose("front", event)} />
    </div>

    {open && <section className="card-scan-workspace" aria-label="Card scanner">
      <header><div><p className="eyebrow">Photo-assisted search</p><h3>{mode === "paired" ? "Use your phone as the camera" : "Photograph the card"}</h3></div><button type="button" className="card-scan-close" aria-label="Close card scanner" onClick={() => void cancel()}><X /></button></header>
      {mode === "direct" ? <>
        <p className="card-scan-guidance">Use good lighting, avoid glare, keep the entire card in frame, and make the card name and collector number sharp.</p>
        <div className="card-scan-photos"><PhotoChoice side="front" file={files.front} preview={previews.front ?? (session?.photos.front.present ? `/api/card-scan/sessions/${session.id}/photos/front?v=${session.updatedAt}` : undefined)} onFile={(side, event) => void choose(side, event)} onRemove={(side) => void remove(side)} /><PhotoChoice side="back" file={files.back} preview={previews.back ?? (session?.photos.back.present ? `/api/card-scan/sessions/${session.id}/photos/back?v=${session.updatedAt}` : undefined)} onFile={(side, event) => void choose(side, event)} onRemove={(side) => void remove(side)} /></div>
        <div className="card-scan-hints"><label>Card name (helps when recognition is unavailable)<input value={hints.q} onChange={(event) => setHints({ ...hints, q: event.target.value })} placeholder="Sol Ring" /></label><label>Set<input value={hints.set} onChange={(event) => setHints({ ...hints, set: event.target.value })} placeholder="CMM" /></label><label>Collector number<input value={hints.collectorNumber} onChange={(event) => setHints({ ...hints, collectorNumber: event.target.value })} placeholder="396" /></label></div>
        <div className="card-scan-submit"><button type="button" className="button" disabled={busy || (!files.front && !session?.photos.front.present)} onClick={() => void identifyDirect()}>{busy ? <Loader2 className="spin" /> : <Camera />} Find My Card</button><button type="button" className="text-button" onClick={focusManualSearch}>Search manually</button></div>
      </> : <>
        {qrCode && captureUrl && <div className="card-scan-pair"><div><img src={qrCode} alt="QR code for the private phone camera link" /><p>Scan this code with your phone. The camera stays open and can queue up to 12 cards before this private link expires at {session ? new Date(session.expiresAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "soon"}.</p></div><div><strong role="status" aria-live="polite" className={`card-scan-status card-scan-status--${session?.status ?? "waiting"}`}>{session ? `${cardScanStatusLabel(session.status)} · ${session.results.length} queued` : "Creating link"}</strong><button type="button" className="button button--outline button--small" onClick={() => void copyCaptureLink()}><Copy size={15} /> Copy link</button><button type="button" className="text-button" disabled={busy} onClick={() => void regenerate()}><RefreshCw size={15} /> Regenerate</button><button type="button" className="text-button" onClick={() => void cancel()}>Cancel</button></div></div>}
        {session?.photos.front.present && <div className="card-scan-remote-photos"><img src={`/api/card-scan/sessions/${session.id}/photos/front?v=${session.updatedAt}`} alt="Card front sent from phone" />{session.photos.back.present && <img src={`/api/card-scan/sessions/${session.id}/photos/back?v=${session.updatedAt}`} alt="Card back sent from phone" />}</div>}
      </>}
      {message && <p className={session?.status === "failed" ? "form-error" : "form-note"} role="status">{message}</p>}
      {session?.error && message !== session.error && <p className="form-error" role="alert">{session.error}</p>}
      {mode === "direct" && <CandidateList candidates={remoteCandidates} busy={busy} onConfirm={(candidate) => void confirm(candidate)} />}
      {mode === "paired" && session?.results.length ? <section className="card-scan-batch" aria-labelledby="scan-batch-heading"><div><p className="eyebrow">Continuous scan queue</p><h3 id="scan-batch-heading">Review {session.results.length} scanned card{session.results.length === 1 ? "" : "s"}</h3><p>The phone can keep scanning while you confirm exact printings and add inventory here.</p></div>{session.results.map((result, index) => {
        const confirmed = result.confirmedCardId ? result.candidates.find((candidate) => candidate.card.scryfallId === result.confirmedCardId) : undefined;
        return <article className="card-scan-batch__item" key={result.id}><header><span>{index + 1}</span><div><strong>{confirmed?.card.name ?? result.extraction.title ?? `Scanned card ${index + 1}`}</strong><small>{confirmed ? "Printing confirmed" : `${result.candidates.length} possible match${result.candidates.length === 1 ? "" : "es"}`}</small></div></header>{confirmed ? <InventoryAddForm card={confirmed.card} scanSessionId={session.id} scanResultId={result.id} scanConfirmed /> : <CandidateList candidates={result.candidates} busy={busy} headingId={`scan-result-${result.id}`} onConfirm={(candidate) => void confirm(candidate, result.id)} />}</article>;
      })}</section> : null}
      {session?.status === "failed" && <button type="button" className="button button--outline button--small" onClick={focusManualSearch}>Search manually</button>}
    </section>}
  </div>;
}
