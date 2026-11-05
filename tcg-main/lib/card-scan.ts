import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { CatalogCard } from "@repo/mtg-catalog-client";
import { CARD_SCAN_MAX_RESULTS } from "@/lib/card-scan-constants";

export const CARD_SCAN_SIDES = ["front", "back"] as const;
export type CardScanSide = (typeof CARD_SCAN_SIDES)[number];
export type CardScanStatus =
  | "waiting_for_phone"
  | "phone_connected"
  | "uploading"
  | "identifying"
  | "ready"
  | "failed"
  | "confirmed"
  | "cancelled"
  | "expired";

export type CardScanExtraction = {
  title?: string;
  brand?: string;
  set?: string;
  year?: string;
  collectorNumber?: string;
  variant?: string;
  grading?: string;
  confidence?: number;
};

export type CardScanCandidate = {
  card: CatalogCard;
  confidence: number;
  reasons: string[];
};

type StoredPhoto = {
  bytes: Uint8Array;
  contentType: string;
  filename: string;
  uploadedAt: number;
};

export type CardScanResult = {
  id: string;
  createdAt: number;
  extraction: CardScanExtraction;
  candidates: CardScanCandidate[];
  photos: Partial<Record<CardScanSide, StoredPhoto>>;
  confirmedCardId?: string;
};

export type PublicCardScanResult = Omit<CardScanResult, "photos"> & {
  photos: Record<CardScanSide, { present: boolean; uploadedAt?: string }>;
};

export type CardScanSession = {
  id: string;
  ownerUserId: string;
  mode: "direct" | "paired";
  captureTokenHash: string | null;
  status: CardScanStatus;
  createdAt: number;
  expiresAt: number;
  updatedAt: number;
  photos: Partial<Record<CardScanSide, StoredPhoto>>;
  extraction?: CardScanExtraction;
  candidates: CardScanCandidate[];
  results: CardScanResult[];
  confirmedCardId?: string;
  error?: string;
};

export type PublicCardScanSession = Omit<CardScanSession, "ownerUserId" | "captureTokenHash" | "photos" | "results"> & {
  photos: Record<CardScanSide, { present: boolean; uploadedAt?: string }>;
  results: PublicCardScanResult[];
};

type RateLimit = { count: number; resetAt: number };
type CardScanState = {
  sessions: Map<string, CardScanSession>;
  tokenIndex: Map<string, string>;
  rateLimits: Map<string, RateLimit>;
};

declare global {
  // eslint-disable-next-line no-var
  var __tcgCardScanState: CardScanState | undefined;
}

const state = globalThis.__tcgCardScanState ?? {
  sessions: new Map<string, CardScanSession>(),
  tokenIndex: new Map<string, string>(),
  rateLimits: new Map<string, RateLimit>(),
};
globalThis.__tcgCardScanState = state;

const configuredTtl = Number(process.env.CARD_SCAN_SESSION_TTL_SECONDS ?? 600);
export const CARD_SCAN_SESSION_TTL_SECONDS = Number.isFinite(configuredTtl)
  ? Math.min(1800, Math.max(120, Math.floor(configuredTtl)))
  : 600;
export const CARD_SCAN_MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const CARD_SCAN_MAX_BATCH_IMAGE_BYTES = 32 * 1024 * 1024;

export class CardScanError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
  }
}

function now() {
  return Date.now();
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function newCaptureToken() {
  return randomBytes(32).toString("base64url");
}

function removeSession(session: CardScanSession) {
  if (session.captureTokenHash) state.tokenIndex.delete(session.captureTokenHash);
  state.sessions.delete(session.id);
}

export function cleanupCardScanSessions(at = now()) {
  for (const session of state.sessions.values()) {
    if (session.expiresAt <= at) removeSession(session);
  }
  for (const [key, limit] of state.rateLimits) {
    if (limit.resetAt <= at) state.rateLimits.delete(key);
  }
}

export function enforceCardScanRateLimit(key: string, maximum: number, windowMs: number) {
  cleanupCardScanSessions();
  const current = state.rateLimits.get(key);
  if (!current || current.resetAt <= now()) {
    state.rateLimits.set(key, { count: 1, resetAt: now() + windowMs });
    return;
  }
  if (current.count >= maximum) {
    throw new CardScanError("Too many scan requests. Wait a moment and try again.", 429, "rate_limited");
  }
  current.count += 1;
}

export function createCardScanSession(ownerUserId: string, mode: "direct" | "paired") {
  enforceCardScanRateLimit(`create:${ownerUserId}`, 12, 10 * 60 * 1000);
  const token = newCaptureToken();
  const tokenHash = hashToken(token);
  const createdAt = now();
  const session: CardScanSession = {
    id: randomUUID(),
    ownerUserId,
    mode,
    captureTokenHash: mode === "paired" ? tokenHash : null,
    status: mode === "paired" ? "waiting_for_phone" : "phone_connected",
    createdAt,
    expiresAt: createdAt + CARD_SCAN_SESSION_TTL_SECONDS * 1000,
    updatedAt: createdAt,
    photos: {},
    candidates: [],
    results: [],
  };
  state.sessions.set(session.id, session);
  if (mode === "paired") state.tokenIndex.set(tokenHash, session.id);
  return { session, captureToken: mode === "paired" ? token : null };
}

function activeSession(id: string) {
  cleanupCardScanSessions();
  const session = state.sessions.get(id);
  if (!session) throw new CardScanError("This scan session expired or was not found.", 410, "session_expired");
  return session;
}

export function getOwnedCardScanSession(id: string, ownerUserId: string) {
  const session = activeSession(id);
  if (session.ownerUserId !== ownerUserId) {
    throw new CardScanError("You cannot access this scan session.", 403, "forbidden");
  }
  return session;
}

export function getCapturedCardScanSession(token: string) {
  cleanupCardScanSessions();
  const tokenHash = hashToken(token);
  const id = state.tokenIndex.get(tokenHash);
  if (!id) throw new CardScanError("This phone link expired or was already used.", 410, "capture_link_expired");
  const session = activeSession(id);
  if (session.captureTokenHash !== tokenHash || session.mode !== "paired") {
    throw new CardScanError("This phone link is not valid.", 403, "invalid_capture_link");
  }
  return session;
}

export function publicCardScanSession(session: CardScanSession): PublicCardScanSession {
  const publicPhotos = (photos: Partial<Record<CardScanSide, StoredPhoto>>) => ({
    front: photos.front
      ? { present: true as const, uploadedAt: new Date(photos.front.uploadedAt).toISOString() }
      : { present: false as const },
    back: photos.back
      ? { present: true as const, uploadedAt: new Date(photos.back.uploadedAt).toISOString() }
      : { present: false as const },
  });
  return {
    id: session.id,
    mode: session.mode,
    status: session.status,
    createdAt: session.createdAt,
    expiresAt: session.expiresAt,
    updatedAt: session.updatedAt,
    extraction: session.extraction,
    candidates: session.candidates,
    confirmedCardId: session.confirmedCardId,
    error: session.error,
    photos: publicPhotos(session.photos),
    results: session.results.map((result) => ({
      id: result.id,
      createdAt: result.createdAt,
      extraction: result.extraction,
      candidates: result.candidates,
      confirmedCardId: result.confirmedCardId,
      photos: publicPhotos(result.photos),
    })),
  };
}

export function connectCapturedCardScanSession(token: string) {
  const session = getCapturedCardScanSession(token);
  if (session.status === "waiting_for_phone") {
    session.status = "phone_connected";
    session.updatedAt = now();
  }
  return session;
}

export function cardScanImageError(bytes: Uint8Array, contentType: string): string | null {
  if (bytes.byteLength < 1 || bytes.byteLength > CARD_SCAN_MAX_IMAGE_BYTES) {
    return "Use an image no larger than 8 MB.";
  }
  if (contentType === "image/jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff ? null : "The JPEG signature is invalid.";
  }
  if (contentType === "image/png") {
    const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    return signature.every((value, index) => bytes[index] === value) ? null : "The PNG signature is invalid.";
  }
  if (contentType === "image/webp") {
    const decoder = new TextDecoder();
    return decoder.decode(bytes.slice(0, 4)) === "RIFF" && decoder.decode(bytes.slice(8, 12)) === "WEBP"
      ? null
      : "The WebP signature is invalid.";
  }
  return "Use a JPG, PNG, or WebP image.";
}

export function storeCardScanPhoto(
  session: CardScanSession,
  side: CardScanSide,
  photo: StoredPhoto,
) {
  if (["cancelled", "confirmed"].includes(session.status)) {
    throw new CardScanError("This scan session can no longer accept photos.", 409, "session_complete");
  }
  const error = cardScanImageError(photo.bytes, photo.contentType);
  if (error) throw new CardScanError(error, 400, "invalid_image");
  if (session.mode === "paired") {
    const retained = new Set<Uint8Array>();
    for (const result of session.results) {
      for (const stored of Object.values(result.photos)) if (stored) retained.add(stored.bytes);
    }
    for (const [storedSide, stored] of Object.entries(session.photos)) {
      if (storedSide !== side && stored) retained.add(stored.bytes);
    }
    retained.add(photo.bytes);
    const retainedBytes = [...retained].reduce((total, bytes) => total + bytes.byteLength, 0);
    if (retainedBytes > CARD_SCAN_MAX_BATCH_IMAGE_BYTES) {
      throw new CardScanError(
        "This scan batch reached its temporary photo limit. Review these cards on the computer and start a new batch.",
        413,
        "scan_batch_storage_limit",
      );
    }
  }
  session.photos[side] = photo;
  session.status = "uploading";
  session.error = undefined;
  session.candidates = [];
  session.confirmedCardId = undefined;
  session.updatedAt = now();
  return session;
}

export function removeCardScanPhoto(session: CardScanSession, side: CardScanSide) {
  delete session.photos[side];
  session.updatedAt = now();
}

export function getCardScanPhoto(session: CardScanSession, side: CardScanSide, resultId?: string) {
  const result = resultId ? session.results.find((item) => item.id === resultId) : undefined;
  if (resultId && !result) throw new CardScanError("That scanned card was not found.", 404, "scan_result_not_found");
  const photo = (result?.photos ?? session.photos)[side];
  if (!photo) throw new CardScanError("That scan photo was not found.", 404, "photo_not_found");
  return photo;
}

export function getCardScanResult(session: CardScanSession, resultId: string) {
  const result = session.results.find((item) => item.id === resultId);
  if (!result) throw new CardScanError("That scanned card was not found.", 404, "scan_result_not_found");
  return result;
}

export function beginCardScanIdentification(session: CardScanSession) {
  if (!session.photos.front) {
    throw new CardScanError("Add a front photo before finding the card.", 400, "front_photo_required");
  }
  if (["cancelled", "confirmed"].includes(session.status)) {
    throw new CardScanError("This scan session is already complete.", 409, "session_complete");
  }
  session.status = "identifying";
  session.error = undefined;
  session.updatedAt = now();
}

export function finishCardScanIdentification(
  session: CardScanSession,
  extraction: CardScanExtraction,
  candidates: CardScanCandidate[],
) {
  session.extraction = extraction;
  session.candidates = candidates;
  session.status = candidates.length ? "ready" : "failed";
  session.error = candidates.length ? undefined : "No confident catalog matches were found. Add search details or search manually.";
  session.updatedAt = now();
  if (session.mode === "paired" && candidates.length) {
    if (session.results.length >= CARD_SCAN_MAX_RESULTS) {
      session.status = "failed";
      session.error = `This batch is full at ${CARD_SCAN_MAX_RESULTS} cards. Confirm or add them from the computer, then start a new phone session.`;
      return;
    }
    session.results.push({
      id: randomUUID(),
      createdAt: now(),
      extraction,
      candidates: candidates.slice(0, 6),
      photos: { ...session.photos },
    });
  }
}

export function failCardScanIdentification(session: CardScanSession, message: string) {
  session.status = "failed";
  session.error = message;
  session.updatedAt = now();
}

export function confirmCardScanCandidate(session: CardScanSession, scryfallId: string, resultId?: string) {
  const result = resultId ? session.results.find((item) => item.id === resultId) : undefined;
  if (resultId && !result) throw new CardScanError("That scanned card was not found.", 404, "scan_result_not_found");
  const candidate = (result?.candidates ?? session.candidates).find((item) => item.card.scryfallId === scryfallId);
  if (!candidate) throw new CardScanError("Choose one of the suggested catalog matches.", 400, "invalid_candidate");
  if (result) {
    result.confirmedCardId = candidate.card.scryfallId;
    session.confirmedCardId = candidate.card.scryfallId;
    session.updatedAt = now();
    return candidate;
  }
  session.confirmedCardId = candidate.card.scryfallId;
  session.status = "confirmed";
  session.updatedAt = now();
  return candidate;
}

export function startNextCardScan(session: CardScanSession) {
  if (session.mode !== "paired") throw new CardScanError("Only paired phone sessions can scan a batch.", 400, "not_paired");
  if (!session.captureTokenHash) throw new CardScanError("This phone link is no longer active.", 410, "capture_link_expired");
  if (session.results.length >= CARD_SCAN_MAX_RESULTS) {
    throw new CardScanError(`This batch is full at ${CARD_SCAN_MAX_RESULTS} cards. Start a new phone session to continue.`, 409, "scan_batch_full");
  }
  if (session.status === "identifying" || session.status === "uploading") {
    throw new CardScanError("Wait for the current card to finish processing.", 409, "scan_in_progress");
  }
  session.photos = {};
  session.extraction = undefined;
  session.candidates = [];
  session.confirmedCardId = undefined;
  session.error = undefined;
  session.status = "phone_connected";
  session.updatedAt = now();
  return session;
}

export function regenerateCardScanCapture(session: CardScanSession) {
  if (session.mode !== "paired") throw new CardScanError("Only paired sessions have phone links.", 400, "not_paired");
  if (session.captureTokenHash) state.tokenIndex.delete(session.captureTokenHash);
  const token = newCaptureToken();
  session.captureTokenHash = hashToken(token);
  session.status = "waiting_for_phone";
  session.expiresAt = now() + CARD_SCAN_SESSION_TTL_SECONDS * 1000;
  session.updatedAt = now();
  session.error = undefined;
  state.tokenIndex.set(session.captureTokenHash, session.id);
  return token;
}

export function cancelCardScanSession(session: CardScanSession) {
  if (session.captureTokenHash) state.tokenIndex.delete(session.captureTokenHash);
  session.captureTokenHash = null;
  session.status = "cancelled";
  session.photos = {};
  session.candidates = [];
  session.results = [];
  session.updatedAt = now();
  session.expiresAt = now() + 30_000;
}

export function resetCardScanStateForTests() {
  state.sessions.clear();
  state.tokenIndex.clear();
  state.rateLimits.clear();
}
