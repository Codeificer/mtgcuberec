import "server-only";
import type { CardSearchParams, CatalogCard } from "@repo/mtg-catalog-client";
import { searchCards } from "@/lib/card-search-client";
import {
  beginCardScanIdentification,
  failCardScanIdentification,
  finishCardScanIdentification,
  getCardScanPhoto,
  type CardScanCandidate,
  type CardScanExtraction,
  type CardScanSession,
} from "@/lib/card-scan";

export type CardScanHints = {
  q?: string;
  set?: string;
  collectorNumber?: string;
};

function text(value: unknown, maximum = 120) {
  return typeof value === "string" ? value.trim().slice(0, maximum) || undefined : undefined;
}

function confidence(value: unknown) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, Math.min(1, number)) : undefined;
}

function normalizeExtraction(value: unknown): CardScanExtraction {
  const source = value && typeof value === "object" ? value as Record<string, unknown> : {};
  return {
    title: text(source.title ?? source.cardTitle ?? source.name),
    brand: text(source.brand ?? source.manufacturer, 80),
    set: text(source.set ?? source.setCode, 80),
    year: text(source.year, 12),
    collectorNumber: text(source.collectorNumber ?? source.cardNumber, 40)?.replace(/^#/, ""),
    variant: text(source.variant ?? source.parallel, 100),
    grading: text(source.grading ?? source.grade, 80),
    confidence: confidence(source.confidence),
  };
}

async function recognizeWithProvider(session: CardScanSession): Promise<CardScanExtraction> {
  const endpoint = process.env.CARD_RECOGNITION_URL?.trim();
  if (!endpoint) return {};
  const form = new FormData();
  for (const side of ["front", "back"] as const) {
    if (!session.photos[side]) continue;
    const photo = getCardScanPhoto(session, side);
    const bytes = photo.bytes.buffer.slice(photo.bytes.byteOffset, photo.bytes.byteOffset + photo.bytes.byteLength) as ArrayBuffer;
    form.set(side, new Blob([bytes], { type: photo.contentType }), photo.filename);
  }
  const headers = new Headers({ Accept: "application/json" });
  if (process.env.CARD_RECOGNITION_API_KEY) {
    headers.set("Authorization", `Bearer ${process.env.CARD_RECOGNITION_API_KEY}`);
  }
  const response = await fetch(endpoint, {
    method: "POST",
    headers,
    body: form,
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error("recognition_provider_failed");
  const payload = await response.json() as unknown;
  const source = payload && typeof payload === "object" && "result" in payload
    ? (payload as { result: unknown }).result
    : payload;
  return normalizeExtraction(source);
}

function scoreCandidate(card: CatalogCard, extraction: CardScanExtraction) {
  const reasons: string[] = [];
  let score = extraction.confidence ? extraction.confidence * 0.55 : 0.35;
  if (extraction.title && card.name.toLowerCase() === extraction.title.toLowerCase()) {
    score += 0.2;
    reasons.push("Exact card-name match");
  } else if (extraction.title) reasons.push("Similar card name");
  if (extraction.set && [card.set, card.setName].some((value) => value?.toLowerCase() === extraction.set?.toLowerCase())) {
    score += 0.15;
    reasons.push("Set matches");
  }
  if (extraction.collectorNumber && card.collectorNumber?.toLowerCase() === extraction.collectorNumber.toLowerCase()) {
    score += 0.25;
    reasons.push("Collector number matches");
  }
  if (extraction.variant) reasons.push(`Scan detected ${extraction.variant}`);
  if (!reasons.length) reasons.push("Catalog text similarity");
  return { confidence: Math.min(0.99, Math.max(0.2, score)), reasons };
}

async function catalogCandidates(extraction: CardScanExtraction) {
  const searches: CardSearchParams[] = [];
  if (extraction.title || extraction.set || extraction.collectorNumber) {
    searches.push({
      q: extraction.title,
      set: extraction.set,
      collectorNumber: extraction.collectorNumber,
      includePrintings: true,
      pageSize: 12,
    });
  }
  if (extraction.title && (extraction.set || extraction.collectorNumber)) {
    searches.push({ q: extraction.title, includePrintings: true, pageSize: 12 });
  }
  const unique = new Map<string, CatalogCard>();
  for (const params of searches) {
    const result = await searchCards(params);
    for (const card of result.items) unique.set(card.scryfallId, card);
    if (unique.size >= 12) break;
  }
  return [...unique.values()].map((card): CardScanCandidate => ({ card, ...scoreCandidate(card, extraction) }))
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, 12);
}

export async function identifyCardScan(session: CardScanSession, hints: CardScanHints = {}) {
  beginCardScanIdentification(session);
  try {
    let extracted: CardScanExtraction = {};
    try {
      extracted = await recognizeWithProvider(session);
    } catch {
      // Provider outages fall through to seller-supplied search hints.
    }
    const extraction: CardScanExtraction = {
      ...extracted,
      title: text(hints.q) ?? extracted.title,
      set: text(hints.set, 80) ?? extracted.set,
      collectorNumber: text(hints.collectorNumber, 40)?.replace(/^#/, "") ?? extracted.collectorNumber,
    };
    if (!extraction.title && !extraction.set && !extraction.collectorNumber) {
      throw new Error("recognition_unavailable");
    }
    const candidates = await catalogCandidates(extraction);
    finishCardScanIdentification(session, extraction, candidates);
    return session;
  } catch (error) {
    const message = error instanceof Error && error.message === "recognition_unavailable"
      ? "Automatic recognition is unavailable. Enter the card name or search manually; your photos are still here."
      : "The image could not be identified. Add search details or search manually; your photos are still here.";
    failCardScanIdentification(session, message);
    return session;
  }
}
