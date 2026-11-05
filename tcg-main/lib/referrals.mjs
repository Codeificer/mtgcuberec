import { createHash, randomBytes } from "node:crypto";

export const REFERRAL_COOKIE = "tcgrec_referral";
export const REFERRAL_WINDOW_DAYS = 30;

const CODE_PATTERN = /^[a-z2-9]{10}$/;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

export function normalizeReferralCode(value) {
  const code = typeof value === "string" ? value.trim().toLowerCase() : "";
  return CODE_PATTERN.test(code) ? code : null;
}

export function createReferralCode() {
  const bytes = randomBytes(10);
  return Array.from(
    bytes,
    (byte) => CODE_ALPHABET[byte % CODE_ALPHABET.length],
  ).join("");
}

export function createReferralToken() {
  return randomBytes(32).toString("base64url");
}

export function hashReferralToken(token) {
  if (!TOKEN_PATTERN.test(token)) return null;
  return createHash("sha256").update(token).digest("hex");
}

export function referralCookieValue(code, token) {
  const normalizedCode = normalizeReferralCode(code);
  if (!normalizedCode || !TOKEN_PATTERN.test(token)) return null;
  return `v1.${normalizedCode}.${token}`;
}

export function parseReferralCookie(value) {
  if (typeof value !== "string") return null;
  const [version, code, token, extra] = value.split(".");
  const normalizedCode = normalizeReferralCode(code);
  if (
    version !== "v1" ||
    extra ||
    !normalizedCode ||
    !TOKEN_PATTERN.test(token ?? "")
  ) {
    return null;
  }
  return { code: normalizedCode, token };
}

export function referralCookieOptions(production = false) {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: production,
    path: "/",
    maxAge: REFERRAL_WINDOW_DAYS * 24 * 60 * 60,
  };
}

export function isEligibleReferralConversion({
  userCreatedAt,
  firstVisitedAt,
  now = new Date(),
}) {
  const created = new Date(userCreatedAt).getTime();
  const visited = new Date(firstVisitedAt).getTime();
  const current = new Date(now).getTime();
  if (![created, visited, current].every(Number.isFinite)) return false;
  return (
    created >= visited &&
    created <= current &&
    current - visited <= REFERRAL_WINDOW_DAYS * 24 * 60 * 60 * 1000
  );
}
