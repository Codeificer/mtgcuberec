export const CONSENT_SCHEMA_VERSION = 1 as const;
export const DEFAULT_CONSENT_MAX_AGE_SECONDS = 60 * 60 * 24 * 180;

export const CONSENT_CATEGORIES = [
  "essential",
  "functional",
  "analytics",
  "marketing",
] as const;

export type ConsentCategory = (typeof CONSENT_CATEGORIES)[number];
export type OptionalConsentCategory = Exclude<ConsentCategory, "essential">;
export type ConsentMethod = "accept-all" | "reject-all" | "custom" | "gpc";
export type StorageKind =
  "cookie" | "localStorage" | "sessionStorage" | "script";

export interface ConsentCategoryDefinition {
  key: ConsentCategory;
  title: string;
  description: string;
  required: boolean;
}

export interface StorageTechnology {
  id: string;
  name: string;
  category: ConsentCategory;
  kind: StorageKind;
  provider: string;
  purpose: string;
  duration: string;
  key?: string;
  match?: "exact" | "prefix";
}

export interface ConsentSiteConfig {
  siteId: string;
  siteName: string;
  policyVersion: string;
  cookieName: string;
  storageKey: string;
  eventName: string;
  openSettingsEventName: string;
  privacyPolicyUrl: string;
  maxAgeSeconds: number;
  categories: readonly ConsentCategoryDefinition[];
  technologies: readonly StorageTechnology[];
}

export interface ConsentPreferences {
  version: typeof CONSENT_SCHEMA_VERSION;
  siteId: string;
  policyVersion: string;
  essential: true;
  functional: boolean;
  analytics: boolean;
  marketing: boolean;
  updatedAt: string | null;
  expiresAt: string | null;
  method: ConsentMethod | null;
  gpc: boolean;
}

export interface ConsentReadResult {
  preferences: ConsentPreferences;
  hasDecision: boolean;
  reason: "valid" | "missing" | "expired" | "policy-changed" | "invalid";
}

interface StorageLike {
  readonly length: number;
  getItem(key: string): string | null;
  key(index: number): string | null;
  removeItem(key: string): void;
  setItem(key: string, value: string): void;
}

interface DocumentLike {
  cookie: string;
}

interface EventTargetLike {
  dispatchEvent(event: Event): boolean;
}

interface NavigatorLike {
  globalPrivacyControl?: boolean;
}

export interface ConsentEnvironment {
  storage?: StorageLike | null;
  sessionStorage?: StorageLike | null;
  documentTarget?: DocumentLike | null;
  eventTarget?: EventTargetLike | null;
  navigatorTarget?: NavigatorLike | null;
  now?: Date;
  secure?: boolean;
}

export interface SaveConsentOptions extends ConsentEnvironment {
  method?: ConsentMethod;
}

const DEFAULT_CATEGORIES: readonly ConsentCategoryDefinition[] = [
  {
    key: "essential",
    title: "Strictly necessary",
    description:
      "Required for security, requested services, and remembering your privacy choice.",
    required: true,
  },
  {
    key: "functional",
    title: "Functional",
    description: "Remembers optional settings and content on this device.",
    required: false,
  },
  {
    key: "analytics",
    title: "Analytics",
    description: "Measures site use so the service can be improved.",
    required: false,
  },
  {
    key: "marketing",
    title: "Marketing",
    description: "Supports advertising measurement and personalization.",
    required: false,
  },
];

export function defineConsentSite(
  input: Omit<ConsentSiteConfig, "maxAgeSeconds" | "categories"> & {
    maxAgeSeconds?: number;
    categories?: readonly ConsentCategoryDefinition[];
  },
): ConsentSiteConfig {
  if (!input.siteId.trim() || !input.policyVersion.trim()) {
    throw new Error("Consent sites require a siteId and policyVersion.");
  }

  const categories = input.categories ?? DEFAULT_CATEGORIES;
  const keys = new Set(categories.map((category) => category.key));
  if (CONSENT_CATEGORIES.some((category) => !keys.has(category))) {
    throw new Error("Consent sites must define every consent category.");
  }

  const ids = new Set<string>();
  for (const technology of input.technologies) {
    if (ids.has(technology.id)) {
      throw new Error(`Duplicate storage technology id: ${technology.id}`);
    }
    ids.add(technology.id);
  }

  return Object.freeze({
    ...input,
    categories: Object.freeze([...categories]),
    technologies: Object.freeze([...input.technologies]),
    maxAgeSeconds: input.maxAgeSeconds ?? DEFAULT_CONSENT_MAX_AGE_SECONDS,
  });
}

export function detectsGlobalPrivacyControl(
  navigatorTarget?: NavigatorLike | null,
): boolean {
  const target =
    navigatorTarget ??
    (typeof navigator !== "undefined" ? (navigator as NavigatorLike) : null);
  return target?.globalPrivacyControl === true;
}

export function createDefaultConsent(
  config: ConsentSiteConfig,
  gpc = false,
): ConsentPreferences {
  return {
    version: CONSENT_SCHEMA_VERSION,
    siteId: config.siteId,
    policyVersion: config.policyVersion,
    essential: true,
    functional: false,
    analytics: false,
    marketing: false,
    updatedAt: null,
    expiresAt: null,
    method: null,
    gpc,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isConsentMethod(value: unknown): value is ConsentMethod {
  return (
    value === "accept-all" ||
    value === "reject-all" ||
    value === "custom" ||
    value === "gpc"
  );
}

export function normalizeConsentPreferences(
  value: unknown,
  config: ConsentSiteConfig,
  gpc = false,
): ConsentPreferences {
  const defaults = createDefaultConsent(config, gpc);
  if (!isRecord(value)) return defaults;

  return {
    ...defaults,
    functional:
      typeof value.functional === "boolean" ? value.functional : false,
    analytics: typeof value.analytics === "boolean" ? value.analytics : false,
    marketing:
      !gpc && typeof value.marketing === "boolean" ? value.marketing : false,
    updatedAt:
      typeof value.updatedAt === "string" && value.updatedAt
        ? value.updatedAt
        : null,
    expiresAt:
      typeof value.expiresAt === "string" && value.expiresAt
        ? value.expiresAt
        : null,
    method: isConsentMethod(value.method) ? value.method : null,
    // GPC is a live browser signal. The stored decision method preserves that
    // it affected the original choice without treating a later-disabled signal
    // as permanently active.
    gpc,
  };
}

type CompactConsent = {
  v: number;
  s: string;
  p: string;
  f: boolean;
  a: boolean;
  m: boolean;
  u: string;
  e: string;
  h: ConsentMethod;
  g: boolean;
};

export function serializeConsentCookie(
  preferences: ConsentPreferences,
): string {
  const compact: CompactConsent = {
    v: preferences.version,
    s: preferences.siteId,
    p: preferences.policyVersion,
    f: preferences.functional,
    a: preferences.analytics,
    m: preferences.marketing,
    u: preferences.updatedAt ?? "",
    e: preferences.expiresAt ?? "",
    h: preferences.method ?? "custom",
    g: preferences.gpc,
  };
  return encodeURIComponent(JSON.stringify(compact));
}

export function parseConsentCookie(value: string | null | undefined): unknown {
  if (!value) return null;
  try {
    const compact = JSON.parse(decodeURIComponent(value)) as CompactConsent;
    return {
      version: compact.v,
      siteId: compact.s,
      policyVersion: compact.p,
      essential: true,
      functional: compact.f,
      analytics: compact.a,
      marketing: compact.m,
      updatedAt: compact.u,
      expiresAt: compact.e,
      method: compact.h,
      gpc: compact.g,
    };
  } catch {
    return null;
  }
}

function cookieValue(cookieHeader: string, name: string): string | null {
  const prefix = `${name}=`;
  for (const part of cookieHeader.split(";")) {
    const candidate = part.trim();
    if (candidate.startsWith(prefix)) return candidate.slice(prefix.length);
  }
  return null;
}

function targetStorage(value?: StorageLike | null): StorageLike | null {
  return value ?? (typeof window !== "undefined" ? window.localStorage : null);
}

function targetSessionStorage(value?: StorageLike | null): StorageLike | null {
  return (
    value ?? (typeof window !== "undefined" ? window.sessionStorage : null)
  );
}

function targetDocument(value?: DocumentLike | null): DocumentLike | null {
  return value ?? (typeof document !== "undefined" ? document : null);
}

function readStoredValue(
  config: ConsentSiteConfig,
  environment: ConsentEnvironment,
): { value: unknown; source: "storage" | "cookie" | "missing" | "invalid" } {
  const storage = targetStorage(environment.storage);
  try {
    const stored = storage?.getItem(config.storageKey);
    if (stored) {
      try {
        return { value: JSON.parse(stored), source: "storage" };
      } catch {
        return { value: null, source: "invalid" };
      }
    }
  } catch {
    // Fall through to the first-party consent cookie.
  }

  const documentTarget = targetDocument(environment.documentTarget);
  const rawCookie = documentTarget
    ? cookieValue(documentTarget.cookie, config.cookieName)
    : null;
  const parsedCookie = parseConsentCookie(rawCookie);
  if (parsedCookie) return { value: parsedCookie, source: "cookie" };
  return { value: null, source: rawCookie ? "invalid" : "missing" };
}

export function readConsent(
  config: ConsentSiteConfig,
  environment: ConsentEnvironment = {},
): ConsentReadResult {
  const now = environment.now ?? new Date();
  const gpc = detectsGlobalPrivacyControl(environment.navigatorTarget);
  const stored = readStoredValue(config, environment);
  const preferences = normalizeConsentPreferences(stored.value, config, gpc);
  const pending = (
    reason: Exclude<ConsentReadResult["reason"], "valid">,
  ): ConsentReadResult => ({
    preferences: createDefaultConsent(config, gpc),
    hasDecision: false,
    reason,
  });

  if (stored.source === "missing") {
    return pending("missing");
  }
  if (stored.source === "invalid" || !isRecord(stored.value)) {
    return pending("invalid");
  }
  if (
    stored.value.version !== CONSENT_SCHEMA_VERSION ||
    stored.value.siteId !== config.siteId ||
    stored.value.policyVersion !== config.policyVersion
  ) {
    return pending("policy-changed");
  }
  if (!preferences.updatedAt || !preferences.expiresAt || !preferences.method) {
    return pending("invalid");
  }
  const expiresAt = Date.parse(preferences.expiresAt);
  if (!Number.isFinite(expiresAt) || expiresAt <= now.getTime()) {
    return pending("expired");
  }

  return { preferences, hasDecision: true, reason: "valid" };
}

function createConsentEvent(name: string, detail: ConsentPreferences): Event {
  if (typeof CustomEvent !== "undefined") {
    return new CustomEvent(name, { detail });
  }
  const event = new Event(name);
  Object.defineProperty(event, "detail", { value: detail });
  return event;
}

function writeCookie(
  config: ConsentSiteConfig,
  preferences: ConsentPreferences,
  documentTarget: DocumentLike,
  secure: boolean,
): void {
  const secureAttribute = secure ? "; Secure" : "";
  documentTarget.cookie = `${config.cookieName}=${serializeConsentCookie(
    preferences,
  )}; Max-Age=${config.maxAgeSeconds}; Path=/; SameSite=Lax${secureAttribute}`;
}

export function saveConsent(
  config: ConsentSiteConfig,
  choices: Partial<Pick<ConsentPreferences, OptionalConsentCategory>>,
  options: SaveConsentOptions = {},
): ConsentPreferences {
  const now = options.now ?? new Date();
  const gpc = detectsGlobalPrivacyControl(options.navigatorTarget);
  const method =
    gpc && choices.marketing === true ? "gpc" : (options.method ?? "custom");
  const preferences: ConsentPreferences = {
    ...createDefaultConsent(config, gpc),
    functional: choices.functional === true,
    analytics: choices.analytics === true,
    marketing: !gpc && choices.marketing === true,
    updatedAt: now.toISOString(),
    expiresAt: new Date(
      now.getTime() + config.maxAgeSeconds * 1000,
    ).toISOString(),
    method,
  };

  const storage = targetStorage(options.storage);
  try {
    storage?.setItem(config.storageKey, JSON.stringify(preferences));
  } catch {
    // The first-party cookie remains a fallback when local storage is blocked.
  }

  const documentTarget = targetDocument(options.documentTarget);
  if (documentTarget) {
    const secure =
      options.secure ??
      (typeof location !== "undefined" && location.protocol === "https:");
    writeCookie(config, preferences, documentTarget, secure);
  }

  const eventTarget =
    options.eventTarget ?? (typeof window !== "undefined" ? window : null);
  eventTarget?.dispatchEvent(createConsentEvent(config.eventName, preferences));

  return preferences;
}

function removeMatchingStorage(
  storage: StorageLike | null,
  technology: StorageTechnology,
): number {
  if (!storage || !technology.key) return 0;
  let removed = 0;
  try {
    for (let index = storage.length - 1; index >= 0; index -= 1) {
      const key = storage.key(index);
      const matches =
        technology.match === "prefix"
          ? key?.startsWith(technology.key)
          : key === technology.key;
      if (key && matches) {
        storage.removeItem(key);
        removed += 1;
      }
    }
  } catch {
    // Consent remains authoritative even if the browser blocks storage access.
  }
  return removed;
}

export function clearCategoryStorage(
  config: ConsentSiteConfig,
  category: OptionalConsentCategory,
  environment: ConsentEnvironment = {},
): number {
  const storage = targetStorage(environment.storage);
  const sessionStorage = targetSessionStorage(environment.sessionStorage);
  const documentTarget = targetDocument(environment.documentTarget);
  const secure =
    environment.secure ??
    (typeof location !== "undefined" && location.protocol === "https:");
  let removed = 0;

  for (const technology of config.technologies) {
    if (technology.category !== category) continue;
    if (technology.kind === "localStorage") {
      removed += removeMatchingStorage(storage, technology);
    } else if (technology.kind === "sessionStorage") {
      removed += removeMatchingStorage(sessionStorage, technology);
    } else if (
      technology.kind === "cookie" &&
      technology.key &&
      documentTarget
    ) {
      const secureAttribute = secure ? "; Secure" : "";
      documentTarget.cookie = `${technology.key}=; Max-Age=0; Path=/; SameSite=Lax${secureAttribute}`;
      removed += 1;
    }
  }

  return removed;
}

export function saveConsentAndClearDenied(
  config: ConsentSiteConfig,
  choices: Partial<Pick<ConsentPreferences, OptionalConsentCategory>>,
  options: SaveConsentOptions = {},
): ConsentPreferences {
  const preferences = saveConsent(config, choices, options);
  for (const category of ["functional", "analytics", "marketing"] as const) {
    if (!preferences[category]) clearCategoryStorage(config, category, options);
  }
  return preferences;
}

export function isCategoryAllowed(
  preferences: ConsentPreferences,
  category: ConsentCategory,
): boolean {
  return category === "essential" || preferences[category] === true;
}

export function technologiesForCategory(
  config: ConsentSiteConfig,
  category: ConsentCategory,
): readonly StorageTechnology[] {
  return config.technologies.filter(
    (technology) => technology.category === category,
  );
}

export function requestConsentSettings(
  config: ConsentSiteConfig,
  eventTarget?: EventTargetLike | null,
): void {
  const target = eventTarget ?? (typeof window !== "undefined" ? window : null);
  target?.dispatchEvent(new Event(config.openSettingsEventName));
}
