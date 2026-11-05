import assert from "node:assert/strict";
import test from "node:test";
import {
  CardScanError,
  cardScanImageError,
  confirmCardScanCandidate,
  createCardScanSession,
  finishCardScanIdentification,
  getCapturedCardScanSession,
  getCardScanResult,
  getOwnedCardScanSession,
  publicCardScanSession,
  resetCardScanStateForTests,
  startNextCardScan,
  storeCardScanPhoto,
} from "../lib/card-scan.ts";

const card = {
  scryfallId: "00000000-0000-4000-8000-000000000001",
  name: "Sol Ring",
  cmc: 1,
  colors: [],
  type: "Artifact",
  rarity: "uncommon",
  set: "cmm",
  setName: "Commander Masters",
  collectorNumber: "396",
};

test.beforeEach(() => resetCardScanStateForTests());

test("creates an opaque owner-bound pairing session", () => {
  const { session, captureToken } = createCardScanSession("seller-one", "paired");
  assert.equal(session.status, "waiting_for_phone");
  assert.ok(captureToken);
  assert.equal(getCapturedCardScanSession(captureToken).id, session.id);
  assert.equal(getOwnedCardScanSession(session.id, "seller-one").id, session.id);
  assert.throws(() => getOwnedCardScanSession(session.id, "seller-two"), (error) => error instanceof CardScanError && error.status === 403);
  const exposed = publicCardScanSession(session);
  assert.equal("ownerUserId" in exposed, false);
  assert.equal("captureTokenHash" in exposed, false);
});

test("validates actual image signatures before retaining temporary photos", () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0x00]);
  assert.equal(cardScanImageError(jpeg, "image/jpeg"), null);
  assert.match(cardScanImageError(new Uint8Array([1, 2, 3]), "image/jpeg"), /signature/);
  const { session } = createCardScanSession("seller-one", "direct");
  storeCardScanPhoto(session, "front", { bytes: jpeg, contentType: "image/jpeg", filename: "front.jpg", uploadedAt: Date.now() });
  assert.equal(publicCardScanSession(session).photos.front.present, true);
});

test("keeps a paired token active for a bounded multi-card scan queue", () => {
  const { session, captureToken } = createCardScanSession("seller-one", "paired");
  finishCardScanIdentification(session, { title: "Sol Ring", set: "cmm", collectorNumber: "396" }, [{ card, confidence: 0.98, reasons: ["Collector number matches"] }]);
  assert.equal(session.status, "ready");
  assert.equal(getCapturedCardScanSession(captureToken).id, session.id);
  assert.equal(session.results.length, 1);
  const firstResult = session.results[0];
  assert.equal(getCardScanResult(session, firstResult.id).extraction.title, "Sol Ring");
  assert.throws(() => confirmCardScanCandidate(session, "wrong-card", firstResult.id), (error) => error instanceof CardScanError && error.code === "invalid_candidate");
  assert.equal(confirmCardScanCandidate(session, card.scryfallId, firstResult.id).card.scryfallId, card.scryfallId);
  assert.equal(firstResult.confirmedCardId, card.scryfallId);
  assert.equal(session.status, "ready");

  startNextCardScan(session);
  assert.equal(session.status, "phone_connected");
  assert.equal(session.candidates.length, 0);
  finishCardScanIdentification(session, { title: "Sol Ring" }, [{ card, confidence: 0.9, reasons: ["Name matches"] }]);
  assert.equal(session.results.length, 2);
  assert.equal(publicCardScanSession(session).results.length, 2);
});

test("requires explicit confirmation for a direct scan", () => {
  const { session } = createCardScanSession("seller-one", "direct");
  finishCardScanIdentification(session, { title: "Sol Ring" }, [{ card, confidence: 0.98, reasons: ["Name matches"] }]);
  assert.throws(() => confirmCardScanCandidate(session, "wrong-card"), (error) => error instanceof CardScanError && error.code === "invalid_candidate");
  confirmCardScanCandidate(session, card.scryfallId);
  assert.equal(session.status, "confirmed");
});
