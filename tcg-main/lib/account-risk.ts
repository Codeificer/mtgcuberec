import "server-only";
import { isIP } from "node:net";
import { randomBytes } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import {
  accountRiskIpNetwork,
  hashRiskSignal,
  protectRiskSignalValue,
  resolveRiskHashSecret,
} from "@repo/account-risk";
import { db } from "@/lib/db";

export const ACCOUNT_RISK_COOKIE = "tcgrec_risk_device";
const DEFAULT_RETENTION_DAYS = 180;

type SignalKind =
  "DEVICE_COOKIE" | "BROWSER_FINGERPRINT" | "IP_ADDRESS" | "IP_NETWORK";

function retentionDays(): number {
  const configured = Number(process.env.ACCOUNT_RISK_RETENTION_DAYS);
  return Number.isInteger(configured) && configured >= 30 && configured <= 730
    ? configured
    : DEFAULT_RETENTION_DAYS;
}

function cleanIp(value: string | null): string | null {
  if (!value) return null;
  const candidate = value.trim().replace(/^\[|\]$/g, "");
  if (isIP(candidate)) return candidate;
  const ipv4WithPort = candidate.match(/^((?:\d{1,3}\.){3}\d{1,3}):\d+$/)?.[1];
  return ipv4WithPort && isIP(ipv4WithPort) ? ipv4WithPort : null;
}

function requestIp(request: NextRequest): string | null {
  const direct =
    cleanIp(request.headers.get("cf-connecting-ip")) ??
    cleanIp(request.headers.get("x-real-ip"));
  if (direct) return direct;
  const forwarded =
    request.headers.get("x-forwarded-for")?.split(",", 1)[0] ?? null;
  return cleanIp(forwarded);
}

function deviceCookie(request: NextRequest): string {
  const existing = request.cookies.get(ACCOUNT_RISK_COOKIE)?.value;
  return existing && /^[A-Za-z0-9_-]{32,128}$/.test(existing)
    ? existing
    : randomBytes(32).toString("base64url");
}

export async function recordSuccessfulAuthRisk(input: {
  userId: string;
  request: NextRequest;
  response: NextResponse;
  browserFingerprint?: string | null;
}): Promise<void> {
  const cookieValue = deviceCookie(input.request);
  const maxAge = retentionDays() * 24 * 60 * 60;
  input.response.cookies.set(ACCOUNT_RISK_COOKIE, cookieValue, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  });

  const secret = resolveRiskHashSecret(
    process.env.ACCOUNT_RISK_HASH_SECRET,
    process.env.NODE_ENV,
  );
  if (!secret) {
    console.error("[account-risk] ACCOUNT_RISK_HASH_SECRET is not configured.");
    return;
  }

  const signals: Array<{ kind: SignalKind; value: string }> = [
    { kind: "DEVICE_COOKIE", value: cookieValue },
  ];
  const fingerprint = input.browserFingerprint?.trim();
  if (fingerprint && /^[A-Za-z0-9_-]{16,128}$/.test(fingerprint)) {
    signals.push({ kind: "BROWSER_FINGERPRINT", value: fingerprint });
  }
  const ip = requestIp(input.request);
  if (ip) {
    signals.push({ kind: "IP_ADDRESS", value: ip });
    const network = accountRiskIpNetwork(ip);
    if (network) signals.push({ kind: "IP_NETWORK", value: network });
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + maxAge * 1000);
  try {
    await db.accountRiskSignal.deleteMany({
      where: { expiresAt: { lte: now } },
    });
    await db.$transaction(
      signals.map(({ kind, value }) => {
        const valueHash = hashRiskSignal(kind, value, secret);
        return db.accountRiskSignal.upsert({
          where: {
            userId_site_kind_valueHash: {
              userId: input.userId,
              site: "TCGREC",
              kind,
              valueHash,
            },
          },
          create: {
            userId: input.userId,
            site: "TCGREC",
            kind,
            valueHash,
            protectedValue: protectRiskSignalValue(value, secret),
            source: "AUTH_SUCCESS",
            firstSeenAt: now,
            lastSeenAt: now,
            expiresAt,
          },
          update: {
            source: "AUTH_SUCCESS",
            protectedValue: protectRiskSignalValue(value, secret),
            lastSeenAt: now,
            expiresAt,
            revokedAt: null,
            observationCount: { increment: 1 },
          },
        });
      }),
    );
  } catch (error) {
    // Risk telemetry must never break a verified user's authentication flow.
    console.error("[account-risk] Failed to retain sign-in signals:", error);
  }
}
