export const REFERRAL_COOKIE: string;
export const REFERRAL_WINDOW_DAYS: number;
export function normalizeReferralCode(value: unknown): string | null;
export function createReferralCode(): string;
export function createReferralToken(): string;
export function hashReferralToken(token: string): string | null;
export function referralCookieValue(code: string, token: string): string | null;
export function parseReferralCookie(
  value?: string,
): { code: string; token: string } | null;
export function referralCookieOptions(production?: boolean): {
  httpOnly: boolean;
  sameSite: "lax";
  secure: boolean;
  path: string;
  maxAge: number;
};
export function isEligibleReferralConversion(input: {
  userCreatedAt: Date | string;
  firstVisitedAt: Date | string;
  now?: Date | string;
}): boolean;
