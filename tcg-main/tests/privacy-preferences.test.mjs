import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  PRIVACY_STORAGE_KEY,
  clearDeckStorage,
  normalizePrivacyPreferences,
  persistPrivacyPreferences,
  readPrivacyPreferences,
  tcgConsentConfig,
} from "../lib/privacy-preferences.mjs";

class MemoryStorage {
  values = new Map();

  get length() {
    return this.values.size;
  }

  getItem(key) {
    return this.values.get(key) ?? null;
  }

  key(index) {
    return [...this.values.keys()][index] ?? null;
  }

  removeItem(key) {
    this.values.delete(key);
  }

  setItem(key, value) {
    this.values.set(key, String(value));
  }
}

test("uses opt-in defaults for every optional category", () => {
  assert.deepEqual(normalizePrivacyPreferences(null), {
    version: 1,
    siteId: "tcgrec",
    policyVersion: "2026-10-27",
    essential: true,
    functional: false,
    analytics: false,
    marketing: false,
    updatedAt: null,
    expiresAt: null,
    method: null,
    gpc: false,
  });
});

test("discloses the first-party referral attribution cookie", () => {
  const technology = tcgConsentConfig.technologies.find(
    ({ key }) => key === "tcgrec_referral",
  );
  assert.equal(technology?.category, "essential");
  assert.match(technology?.purpose ?? "", /newly created account/);
  assert.equal(technology?.duration, "30 days or until account verification");
});

test("reads valid choices and ignores malformed stored preferences", () => {
  const storage = new MemoryStorage();
  persistPrivacyPreferences(
    { functional: false, analytics: true, marketing: true },
    { storage, documentTarget: { cookie: "" }, eventTarget: null },
  );
  assert.equal(readPrivacyPreferences(storage).functional, false);
  assert.equal(readPrivacyPreferences(storage).analytics, true);

  storage.setItem(PRIVACY_STORAGE_KEY, "not json");
  assert.equal(readPrivacyPreferences(storage).functional, false);
  assert.equal(readPrivacyPreferences(storage).analytics, false);
});

test("disabling functional storage removes deck drafts and the shopping list", () => {
  const storage = new MemoryStorage();
  storage.setItem("tcgrec:deck:mtg", "draft");
  storage.setItem("tcgrec:deck:pokemon", "draft");
  storage.setItem("tcgrec:shopping-list:v1", "list");
  storage.setItem("another-product", "keep");
  const documentTarget = { cookie: "" };

  const saved = persistPrivacyPreferences(
    { functional: false, analytics: false, marketing: false },
    { storage, documentTarget, eventTarget: null },
  );

  assert.equal(saved.functional, false);
  assert.equal(clearDeckStorage(storage), 0);
  assert.equal(storage.getItem("tcgrec:deck:mtg"), null);
  assert.equal(storage.getItem("tcgrec:deck:pokemon"), null);
  assert.equal(storage.getItem("tcgrec:shopping-list:v1"), null);
  assert.equal(storage.getItem("another-product"), "keep");
  assert.match(documentTarget.cookie, /^tcgrec_privacy=/);
  assert.match(documentTarget.cookie, /Max-Age=15552000/);
});

test("uses the shared consent controller and exposes settings in the account", () => {
  const banner = readFileSync(
    new URL("../components/cookie-consent-banner.tsx", import.meta.url),
    "utf8",
  );
  const account = readFileSync(
    new URL("../app/auth/account/page.tsx", import.meta.url),
    "utf8",
  );

  assert.match(banner, /ConsentManager/);
  assert.match(banner, /ConsentSettingsButton/);
  assert.match(account, /CookieSettingsButton/);
  assert.match(account, /Manage privacy choices/);
  assert.match(account, /choices apply to this browser/i);
});
