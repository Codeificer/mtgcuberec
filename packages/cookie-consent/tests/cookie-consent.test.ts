import assert from "node:assert/strict";
import test from "node:test";
import {
  clearCategoryStorage,
  createDefaultConsent,
  defineConsentSite,
  parseConsentCookie,
  readConsent,
  saveConsentAndClearDenied,
  serializeConsentCookie,
} from "../src/index";

class MemoryStorage {
  values = new Map<string, string>();

  get length() {
    return this.values.size;
  }

  getItem(key: string) {
    return this.values.get(key) ?? null;
  }

  key(index: number) {
    return [...this.values.keys()][index] ?? null;
  }

  removeItem(key: string) {
    this.values.delete(key);
  }

  setItem(key: string, value: string) {
    this.values.set(key, String(value));
  }
}

const site = defineConsentSite({
  siteId: "test-site",
  siteName: "Test Site",
  policyVersion: "2026-10-26",
  cookieName: "test_consent",
  storageKey: "test:consent",
  eventName: "test:consent-change",
  openSettingsEventName: "test:open-consent",
  privacyPolicyUrl: "/privacy",
  maxAgeSeconds: 60,
  technologies: [
    {
      id: "drafts",
      name: "Drafts",
      category: "functional",
      kind: "localStorage",
      provider: "Test Site",
      purpose: "Remember drafts.",
      duration: "Until removed",
      key: "test:draft:",
      match: "prefix",
    },
  ],
});

test("optional categories are off until a valid affirmative decision", () => {
  const defaults = createDefaultConsent(site);
  assert.equal(defaults.essential, true);
  assert.equal(defaults.functional, false);
  assert.equal(defaults.analytics, false);
  assert.equal(defaults.marketing, false);

  const result = readConsent(site, {
    storage: new MemoryStorage(),
    documentTarget: { cookie: "" },
  });
  assert.equal(result.hasDecision, false);
  assert.equal(result.reason, "missing");
});

test("records a versioned decision and expires it at the configured interval", () => {
  const storage = new MemoryStorage();
  const documentTarget = { cookie: "" };
  const now = new Date("2026-10-26T12:00:00.000Z");

  const saved = saveConsentAndClearDenied(
    site,
    { functional: true, analytics: false, marketing: false },
    {
      storage,
      documentTarget,
      eventTarget: null,
      now,
      method: "custom",
    },
  );

  assert.equal(saved.functional, true);
  assert.equal(saved.expiresAt, "2026-10-26T12:01:00.000Z");
  assert.match(documentTarget.cookie, /^test_consent=/);
  assert.equal(
    readConsent(site, {
      storage,
      documentTarget,
      now: new Date("2026-10-26T12:00:30.000Z"),
    }).hasDecision,
    true,
  );
  const expired = readConsent(site, {
    storage,
    documentTarget,
    now: new Date("2026-10-26T12:01:00.000Z"),
  });
  assert.equal(expired.reason, "expired");
  assert.equal(expired.preferences.functional, false);
});

test("cookie serialization round-trips the consent record", () => {
  const value = {
    ...createDefaultConsent(site),
    functional: true,
    updatedAt: "2026-10-26T12:00:00.000Z",
    expiresAt: "2026-10-26T12:01:00.000Z",
    method: "custom" as const,
  };
  assert.deepEqual(parseConsentCookie(serializeConsentCookie(value)), value);
});

test("Global Privacy Control overrides a marketing opt-in", () => {
  const saved = saveConsentAndClearDenied(
    site,
    { functional: true, analytics: true, marketing: true },
    {
      storage: new MemoryStorage(),
      documentTarget: { cookie: "" },
      eventTarget: null,
      navigatorTarget: { globalPrivacyControl: true },
      now: new Date("2026-10-26T12:00:00.000Z"),
      method: "accept-all",
    },
  );
  assert.equal(saved.marketing, false);
  assert.equal(saved.gpc, true);
  assert.equal(saved.method, "gpc");
});

test("a no-longer-present GPC signal does not permanently disable the control", () => {
  const storage = new MemoryStorage();
  const documentTarget = { cookie: "" };
  saveConsentAndClearDenied(
    site,
    { functional: true, analytics: true, marketing: true },
    {
      storage,
      documentTarget,
      eventTarget: null,
      navigatorTarget: { globalPrivacyControl: true },
      now: new Date("2026-10-26T12:00:00.000Z"),
      method: "accept-all",
    },
  );

  const read = readConsent(site, {
    storage,
    documentTarget,
    navigatorTarget: { globalPrivacyControl: false },
    now: new Date("2026-10-26T12:00:30.000Z"),
  });
  assert.equal(read.preferences.gpc, false);
  assert.equal(read.preferences.marketing, false);
});

test("denied categories remove only their declared site storage", () => {
  const storage = new MemoryStorage();
  storage.setItem("test:draft:one", "remove");
  storage.setItem("test:draft:two", "remove");
  storage.setItem("another-site", "keep");

  assert.equal(
    clearCategoryStorage(site, "functional", {
      storage,
      documentTarget: { cookie: "" },
    }),
    2,
  );
  assert.equal(storage.getItem("test:draft:one"), null);
  assert.equal(storage.getItem("another-site"), "keep");
});

test("a policy version change requires a fresh choice", () => {
  const storage = new MemoryStorage();
  saveConsentAndClearDenied(
    site,
    { functional: true },
    {
      storage,
      documentTarget: { cookie: "" },
      eventTarget: null,
      now: new Date("2026-10-26T12:00:00.000Z"),
    },
  );
  const changed = defineConsentSite({ ...site, policyVersion: "2026-11-01" });
  assert.equal(
    readConsent(changed, {
      storage,
      documentTarget: { cookie: "" },
      now: new Date("2026-10-26T12:00:30.000Z"),
    }).reason,
    "policy-changed",
  );
  assert.equal(
    readConsent(changed, {
      storage,
      documentTarget: { cookie: "" },
      now: new Date("2026-10-26T12:00:30.000Z"),
    }).preferences.functional,
    false,
  );
});
