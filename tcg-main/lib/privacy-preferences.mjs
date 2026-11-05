import {
  clearCategoryStorage,
  createDefaultConsent,
  defineConsentSite,
  normalizeConsentPreferences,
  readConsent,
  requestConsentSettings,
  saveConsentAndClearDenied,
} from "@repo/cookie-consent";

export const PRIVACY_STORAGE_KEY = "tcgrec:privacy-preferences";
export const PRIVACY_COOKIE_NAME = "tcgrec_privacy";
export const PRIVACY_EVENT = "tcgrec:privacy-preferences";
export const OPEN_PRIVACY_SETTINGS_EVENT = "tcgrec:open-privacy-settings";

export const tcgConsentConfig = defineConsentSite({
  siteId: "tcgrec",
  siteName: "TCGRec",
  policyVersion: "2026-10-27",
  cookieName: PRIVACY_COOKIE_NAME,
  storageKey: PRIVACY_STORAGE_KEY,
  eventName: PRIVACY_EVENT,
  openSettingsEventName: OPEN_PRIVACY_SETTINGS_EVENT,
  privacyPolicyUrl: "/privacy",
  categories: [
    {
      key: "essential",
      title: "Strictly necessary",
      description:
        "Runs security, sign-in, checkout, navigation, and remembers your privacy choice. These technologies cannot be switched off.",
      required: true,
    },
    {
      key: "functional",
      title: "Functional storage",
      description:
        "Saves deck-builder drafts and your shopping list in this browser.",
      required: false,
    },
    {
      key: "analytics",
      title: "Product analytics",
      description:
        "Permits anonymous usage measurement. TCGRec does not currently load an analytics provider.",
      required: false,
    },
    {
      key: "marketing",
      title: "Marketing measurement",
      description:
        "Permits advertising attribution or personalization. TCGRec does not currently load marketing trackers.",
      required: false,
    },
  ],
  technologies: [
    {
      id: "consent-cookie",
      name: "tcgrec_privacy",
      category: "essential",
      kind: "cookie",
      provider: "TCGRec",
      purpose: "Records this browser's consent choices and policy version.",
      duration: "6 months",
      key: PRIVACY_COOKIE_NAME,
    },
    {
      id: "consent-local-record",
      name: "tcgrec:privacy-preferences",
      category: "essential",
      kind: "localStorage",
      provider: "TCGRec",
      purpose:
        "Provides a browser-readable copy of the consent choices for category gating.",
      duration: "6 months",
      key: PRIVACY_STORAGE_KEY,
    },
    {
      id: "selected-game",
      name: "tcgrec:selected-game",
      category: "essential",
      kind: "localStorage",
      provider: "TCGRec",
      purpose:
        "Keeps the game explicitly selected for consistent navigation until another game is chosen.",
      duration: "Until another game is selected or site data is cleared",
      key: "tcgrec:selected-game",
    },
    {
      id: "auth-session",
      name: "next-auth session and CSRF cookies",
      category: "essential",
      kind: "cookie",
      provider: "MTGCubeRec / TCGRec",
      purpose: "Secures a sign-in or account session requested by the user.",
      duration: "Session or up to 30 days",
    },
    {
      id: "account-risk-cookie",
      name: "tcgrec_risk_device",
      category: "essential",
      kind: "cookie",
      provider: "TCGRec",
      purpose:
        "Provides a random first-party security identifier used after successful sign-in to investigate account abuse and ban evasion. The retained account record contains only a keyed hash.",
      duration: "180 days by default",
      key: "tcgrec_risk_device",
    },
    {
      id: "referral-attribution",
      name: "tcgrec_referral",
      category: "essential",
      kind: "cookie",
      provider: "TCGRec",
      purpose:
        "Remembers an explicitly opened member invite long enough to credit a newly created account. The database retains only a one-way hash of its random token.",
      duration: "30 days or until account verification",
      key: "tcgrec_referral",
    },
    {
      id: "account-risk-fingerprint",
      name: "FingerprintJS open-source browser signal",
      category: "essential",
      kind: "script",
      provider: "TCGRec (self-hosted package)",
      purpose:
        "Computes a browser identifier during successful sign-in for fraud review. Package telemetry is disabled and only a keyed hash is retained.",
      duration: "Computed at sign-in; retained up to 180 days by default",
    },
    {
      id: "commerce-cart",
      name: "tcgrec_cart",
      category: "essential",
      kind: "cookie",
      provider: "TCGRec",
      purpose: "Keeps requested platform and marketplace cart groups together.",
      duration: "30 days",
      key: "tcgrec_cart",
    },
    {
      id: "commerce-order",
      name: "tcgrec_order",
      category: "essential",
      kind: "cookie",
      provider: "TCGRec",
      purpose: "Displays the order confirmation requested after checkout.",
      duration: "1 day",
      key: "tcgrec_order",
    },
    {
      id: "deck-drafts",
      name: "tcgrec:deck:*",
      category: "functional",
      kind: "localStorage",
      provider: "TCGRec",
      purpose: "Saves deck-builder drafts on this device.",
      duration: "Until removed or functional consent is withdrawn",
      key: "tcgrec:deck:",
      match: "prefix",
    },
    {
      id: "shopping-list",
      name: "tcgrec:shopping-list:v1",
      category: "functional",
      kind: "localStorage",
      provider: "TCGRec",
      purpose: "Saves a printing-aware shopping list on this device.",
      duration: "Until removed or functional consent is withdrawn",
      key: "tcgrec:shopping-list:v1",
    },
  ],
});

export const defaultPrivacyPreferences = Object.freeze(
  createDefaultConsent(tcgConsentConfig),
);

export function normalizePrivacyPreferences(value) {
  return normalizeConsentPreferences(value, tcgConsentConfig);
}

export function readPrivacyConsent(options = {}) {
  return readConsent(tcgConsentConfig, options);
}

export function readPrivacyPreferences(storage) {
  return readPrivacyConsent({ storage }).preferences;
}

export function clearDeckStorage(storage) {
  const target =
    storage ?? (typeof window !== "undefined" ? window.localStorage : null);
  if (!target) return 0;
  let removed = 0;
  try {
    for (let index = target.length - 1; index >= 0; index -= 1) {
      const key = target.key(index);
      if (key?.startsWith("tcgrec:deck:")) {
        target.removeItem(key);
        removed += 1;
      }
    }
  } catch {
    // Consent still applies when browser storage access is unavailable.
  }
  return removed;
}

export function clearFunctionalStorage(storage) {
  const before = storage?.length ?? 0;
  clearCategoryStorage(tcgConsentConfig, "functional", {
    storage,
    documentTarget: null,
  });
  return Math.max(0, before - (storage?.length ?? 0));
}

export function persistPrivacyPreferences(preferences, options = {}) {
  return saveConsentAndClearDenied(tcgConsentConfig, preferences, options);
}

export function openPrivacySettings(eventTarget) {
  requestConsentSettings(tcgConsentConfig, eventTarget);
}
