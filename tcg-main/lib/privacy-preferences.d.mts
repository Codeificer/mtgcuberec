import type {
  ConsentEnvironment,
  ConsentPreferences,
  ConsentReadResult,
  ConsentSiteConfig,
  SaveConsentOptions,
} from "@repo/cookie-consent";

export type PrivacyPreferences = ConsentPreferences;

export const PRIVACY_STORAGE_KEY: string;
export const PRIVACY_COOKIE_NAME: string;
export const PRIVACY_EVENT: string;
export const OPEN_PRIVACY_SETTINGS_EVENT: string;
export const tcgConsentConfig: ConsentSiteConfig;
export const defaultPrivacyPreferences: Readonly<PrivacyPreferences>;

export function normalizePrivacyPreferences(value: unknown): PrivacyPreferences;
export function readPrivacyConsent(
  options?: ConsentEnvironment,
): ConsentReadResult;
export function readPrivacyPreferences(
  storage?: Storage | null,
): PrivacyPreferences;
export function clearDeckStorage(storage?: Storage | null): number;
export function clearFunctionalStorage(storage?: Storage | null): number;
export function persistPrivacyPreferences(
  preferences: Partial<PrivacyPreferences>,
  options?: SaveConsentOptions,
): PrivacyPreferences;
export function openPrivacySettings(eventTarget?: EventTarget | null): void;
