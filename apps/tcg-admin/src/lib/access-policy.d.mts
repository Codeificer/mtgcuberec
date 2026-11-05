import type { AuthSessionUser } from "@repo/mtg-auth";

export function parseAdminEmailAllowlist(value?: string): string[];
export function hasAdminAccess(user: AuthSessionUser | null | undefined, allowlist: string[]): boolean;
export function hasConsoleCandidateAccess(user: AuthSessionUser | null | undefined, allowlist: string[]): boolean;
export function normalizeAdminReturnPath(value?: string | string[], fallback?: string): string;
export function isTrustedMutationOrigin(origin: string | null, host: string | null, protocol: string | null): boolean;
