import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";

export const STEP_UP_COOKIE = "tcgrec_step_up";
const MAX_AGE_SECONDS = 10 * 60;

function secret() {
  const value =
    process.env.ACCOUNT_STEP_UP_SECRET ??
    process.env.ACCOUNT_RISK_HASH_SECRET ??
    (process.env.NODE_ENV === "production"
      ? ""
      : "tcgrec-local-account-step-up-secret-v1");
  if (value.length < 32)
    throw new Error("ACCOUNT_STEP_UP_SECRET must be at least 32 characters.");
  return value;
}

function sign(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function setStepUpCookie(response: NextResponse, userId: string) {
  const payload = Buffer.from(
    JSON.stringify({ userId, issuedAt: Math.floor(Date.now() / 1000) }),
  ).toString("base64url");
  response.cookies.set(STEP_UP_COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export function hasRecentStepUp(request: NextRequest, userId: string) {
  const value = request.cookies.get(STEP_UP_COOKIE)?.value ?? "";
  const [payload, supplied] = value.split(".");
  if (!payload || !supplied) return false;
  const expected = sign(payload);
  const a = Buffer.from(supplied);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as { userId?: string; issuedAt?: number };
    const age = Math.floor(Date.now() / 1000) - Number(parsed.issuedAt);
    return parsed.userId === userId && age >= 0 && age <= MAX_AGE_SECONDS;
  } catch {
    return false;
  }
}
