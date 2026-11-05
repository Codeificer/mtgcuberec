import { createHmac, timingSafeEqual } from "node:crypto";
import { normalizeReturnPath } from "./contracts";

export const TCG_IMPERSONATION_COOKIE = "tcgrec_impersonation";
export const TCG_IMPERSONATION_HANDOFF_TTL_SECONDS = 60;
export const TCG_IMPERSONATION_SESSION_TTL_SECONDS = 15 * 60;

const LOCAL_IMPERSONATION_SECRET =
  "tcgrec-local-support-impersonation-secret-v1";

export type TcgImpersonationKind = "handoff" | "session";

export type TcgImpersonationClaims = {
  version: 1;
  kind: TcgImpersonationKind;
  actorUserId: string;
  targetUserId: string;
  feedbackId: string;
  returnTo: string;
  issuedAt: number;
  expiresAt: number;
};

type CreateTcgImpersonationTokenInput = Omit<
  TcgImpersonationClaims,
  "version" | "issuedAt" | "expiresAt" | "returnTo"
> & {
  returnTo?: string;
  ttlSeconds: number;
};

function signature(payload: string, secret: string): Buffer {
  return createHmac("sha256", secret).update(payload).digest();
}

function isClaims(value: unknown): value is TcgImpersonationClaims {
  if (!value || typeof value !== "object") return false;
  const claims = value as Partial<TcgImpersonationClaims>;
  return (
    claims.version === 1 &&
    (claims.kind === "handoff" || claims.kind === "session") &&
    typeof claims.actorUserId === "string" &&
    Boolean(claims.actorUserId) &&
    typeof claims.targetUserId === "string" &&
    Boolean(claims.targetUserId) &&
    typeof claims.feedbackId === "string" &&
    Boolean(claims.feedbackId) &&
    typeof claims.returnTo === "string" &&
    typeof claims.issuedAt === "number" &&
    Number.isInteger(claims.issuedAt) &&
    typeof claims.expiresAt === "number" &&
    Number.isInteger(claims.expiresAt) &&
    claims.expiresAt > claims.issuedAt
  );
}

export function resolveTcgImpersonationSecret(
  configured: string | undefined,
  nodeEnv = process.env.NODE_ENV,
): string | null {
  const secret = configured?.trim() ?? "";
  if (secret.length >= 32) return secret;
  return nodeEnv === "production" ? null : LOCAL_IMPERSONATION_SECRET;
}

export function createTcgImpersonationToken(
  input: CreateTcgImpersonationTokenInput,
  secret: string,
  now = Date.now(),
): string {
  if (secret.length < 32) {
    throw new Error("TCG impersonation secret must be at least 32 characters.");
  }
  if (!Number.isInteger(input.ttlSeconds) || input.ttlSeconds < 1) {
    throw new Error("TCG impersonation token lifetime is invalid.");
  }
  const issuedAt = Math.floor(now / 1000);
  const claims: TcgImpersonationClaims = {
    version: 1,
    kind: input.kind,
    actorUserId: input.actorUserId,
    targetUserId: input.targetUserId,
    feedbackId: input.feedbackId,
    returnTo: normalizeReturnPath(input.returnTo),
    issuedAt,
    expiresAt: issuedAt + input.ttlSeconds,
  };
  if (!isClaims(claims)) {
    throw new Error("TCG impersonation token claims are invalid.");
  }
  const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
  return `${payload}.${signature(payload, secret).toString("base64url")}`;
}

export function verifyTcgImpersonationToken(
  token: string | undefined,
  secret: string,
  options: { kind?: TcgImpersonationKind; now?: number } = {},
): TcgImpersonationClaims | null {
  if (!token || secret.length < 32) return null;
  const [payload, providedSignature, extra] = token.split(".");
  if (!payload || !providedSignature || extra) return null;
  try {
    const expected = signature(payload, secret);
    const provided = Buffer.from(providedSignature, "base64url");
    if (
      provided.length !== expected.length ||
      !timingSafeEqual(provided, expected)
    ) {
      return null;
    }
    const claims = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as unknown;
    if (!isClaims(claims)) return null;
    const now = Math.floor((options.now ?? Date.now()) / 1000);
    if (
      claims.issuedAt > now + 5 ||
      claims.expiresAt <= now ||
      (options.kind && claims.kind !== options.kind)
    ) {
      return null;
    }
    return { ...claims, returnTo: normalizeReturnPath(claims.returnTo) };
  } catch {
    return null;
  }
}
