import {
  createDefaultConsent,
  defineConsentSite,
  isCategoryAllowed,
  readConsent,
  requestConsentSettings,
  saveConsentAndClearDenied,
  type ConsentCategory,
  type ConsentEnvironment,
  type ConsentPreferences,
  type SaveConsentOptions,
} from '@repo/cookie-consent';

export const MTG_CONSENT_EVENT = 'mtgcuberec:cookie-consent';
export const MTG_OPEN_CONSENT_EVENT = 'mtgcuberec:open-cookie-settings';

export const mtgConsentConfig = defineConsentSite({
  siteId: 'mtgcuberec',
  siteName: 'MTGCubeRec',
  policyVersion: '2026-10-26',
  cookieName: 'mtgcuberec_consent',
  storageKey: 'mtgcuberec:cookie-consent',
  eventName: MTG_CONSENT_EVENT,
  openSettingsEventName: MTG_OPEN_CONSENT_EVENT,
  privacyPolicyUrl: '/privacy',
  categories: [
    {
      key: 'essential',
      title: 'Strictly necessary',
      description:
        'Runs security, sign-in, requested carts and audits, and remembers your privacy choice. These technologies cannot be switched off.',
      required: true,
    },
    {
      key: 'functional',
      title: 'Functional storage',
      description:
        'Remembers optional display settings and keeps local diagnostic context for bug reports.',
      required: false,
    },
    {
      key: 'analytics',
      title: 'Analytics',
      description:
        'Allows Umami traffic measurement and browser-side Sentry performance, error, and masked replay monitoring.',
      required: false,
    },
    {
      key: 'marketing',
      title: 'Marketing',
      description:
        'Allows advertising attribution or personalization. MTGCubeRec does not currently load marketing trackers.',
      required: false,
    },
  ],
  technologies: [
    {
      id: 'consent-cookie',
      name: 'mtgcuberec_consent',
      category: 'essential',
      kind: 'cookie',
      provider: 'MTGCubeRec',
      purpose: "Records this browser's consent choices and policy version.",
      duration: '6 months',
      key: 'mtgcuberec_consent',
    },
    {
      id: 'consent-local-record',
      name: 'mtgcuberec:cookie-consent',
      category: 'essential',
      kind: 'localStorage',
      provider: 'MTGCubeRec',
      purpose: 'Provides a browser-readable copy of the consent choices for category gating.',
      duration: '6 months',
      key: 'mtgcuberec:cookie-consent',
    },
    {
      id: 'auth-session',
      name: 'next-auth session, callback, and CSRF cookies',
      category: 'essential',
      kind: 'cookie',
      provider: 'MTGCubeRec',
      purpose: 'Secures a sign-in or account session requested by the user.',
      duration: 'Session or up to 30 days',
    },
    {
      id: 'shop-cart',
      name: 'mtgcuberec_shop_cart_id',
      category: 'essential',
      kind: 'localStorage',
      provider: 'MTGCubeRec / Medusa',
      purpose: 'Keeps the requested shop cart available on this device.',
      duration: 'Until checkout, removal, or site data is cleared',
      key: 'mtgcuberec_shop_cart_id',
    },
    {
      id: 'auth-phone',
      name: 'auth_phone',
      category: 'essential',
      kind: 'sessionStorage',
      provider: 'MTGCubeRec',
      purpose: 'Carries the requested phone sign-in identifier to verification.',
      duration: 'Browser tab session',
      key: 'auth_phone',
    },
    {
      id: 'feature-request-followups',
      name: 'fr_followups',
      category: 'essential',
      kind: 'sessionStorage',
      provider: 'MTGCubeRec',
      purpose:
        'Carries the follow-up choice through the feature-request flow requested in this tab.',
      duration: 'Browser tab session',
      key: 'fr_followups',
    },
    {
      id: 'audit-token',
      name: 'audit_tok_*',
      category: 'essential',
      kind: 'sessionStorage',
      provider: 'MTGCubeRec',
      purpose: 'Keeps access to an anonymous cube audit requested in this tab.',
      duration: 'Browser tab session',
      key: 'audit_tok_',
      match: 'prefix',
    },
    {
      id: 'theme-mode',
      name: 'theme',
      category: 'essential',
      kind: 'localStorage',
      provider: 'MTGCubeRec',
      purpose: 'Applies the light or dark appearance explicitly requested by the user.',
      duration: 'Until another appearance is selected or site data is cleared',
      key: 'theme',
    },
    {
      id: 'theme-config',
      name: 'cuberec:theme-config',
      category: 'functional',
      kind: 'localStorage',
      provider: 'MTGCubeRec',
      purpose: 'Remembers optional visual customization settings.',
      duration: 'Until removed or functional consent is withdrawn',
      key: 'cuberec:theme-config',
    },
    {
      id: 'display-preferences',
      name: 'pref:*',
      category: 'functional',
      kind: 'localStorage',
      provider: 'MTGCubeRec',
      purpose: 'Remembers optional cube view, visibility, and notification settings.',
      duration: 'Until removed or functional consent is withdrawn',
      key: 'pref:',
      match: 'prefix',
    },
    {
      id: 'diagnostic-session',
      name: 'cuberec_session_debug',
      category: 'functional',
      kind: 'sessionStorage',
      provider: 'MTGCubeRec',
      purpose: 'Keeps bounded local navigation and error context for a bug report.',
      duration: 'Browser tab session',
      key: 'cuberec_session_debug',
    },
    {
      id: 'admin-recent-cubes',
      name: 'ab-test:recent-cubes',
      category: 'functional',
      kind: 'localStorage',
      provider: 'MTGCubeRec',
      purpose: 'Remembers recently selected cubes in the protected A/B test tool.',
      duration: 'Until removed or functional consent is withdrawn',
      key: 'ab-test:recent-cubes',
    },
    {
      id: 'sentry-browser-monitoring',
      name: 'Sentry browser monitoring and replay',
      category: 'analytics',
      kind: 'script',
      provider: 'Sentry',
      purpose:
        'Collects sampled browser performance, masked replay, and client error context after permission.',
      duration: 'Loaded only while analytics consent is active',
    },
    {
      id: 'umami',
      name: 'Umami analytics script',
      category: 'analytics',
      kind: 'script',
      provider: 'Self-hosted Umami',
      purpose: 'Measures page visits and aggregate site usage after permission.',
      duration: 'Loaded only while analytics consent is active',
    },
  ],
});

export const defaultMtgConsent = Object.freeze(createDefaultConsent(mtgConsentConfig));

export function readMtgConsent(environment: ConsentEnvironment = {}) {
  return readConsent(mtgConsentConfig, environment);
}

export function saveMtgConsent(
  choices: Partial<Pick<ConsentPreferences, 'functional' | 'analytics' | 'marketing'>>,
  options: SaveConsentOptions = {}
) {
  return saveConsentAndClearDenied(mtgConsentConfig, choices, options);
}

export function isMtgCategoryAllowed(category: ConsentCategory): boolean {
  return isCategoryAllowed(readMtgConsent().preferences, category);
}

export function openMtgCookieSettings(eventTarget?: EventTarget | null): void {
  requestConsentSettings(mtgConsentConfig, eventTarget);
}
