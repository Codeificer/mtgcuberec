/**
 * lib/audit/access.ts
 *
 * Possession-token and access-control helpers for the Instant Cube Audit.
 *
 * - Possession tokens are random 32-byte values encoded as URL-safe base64.
 * - Only the SHA-256 digest is stored; raw tokens never persist (section 11).
 * - Constant-time comparison prevents timing attacks.
 */

import { createHash, randomBytes, timingSafeEqual } from 'crypto';

// ---------------------------------------------------------------------------
// Token generation and hashing
// ---------------------------------------------------------------------------

/** Generate a cryptographically random, URL-safe possession token. */
export function generatePossessionToken(): string {
  return randomBytes(32).toString('base64url');
}

/** Hash a possession token with SHA-256 for storage. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** Generate a URL-safe publicId (16 random bytes → base64url). */
export function generatePublicId(): string {
  return randomBytes(16).toString('base64url');
}

// ---------------------------------------------------------------------------
// Access verification
// ---------------------------------------------------------------------------

/**
 * Compare a candidate possession token against a stored hash in constant time.
 * Returns false if either value is missing or malformed.
 */
export function verifyPossessionToken(candidate: string, storedHash: string): boolean {
  if (!candidate || !storedHash) return false;
  const candidateHash = hashToken(candidate);
  try {
    return timingSafeEqual(
      Buffer.from(candidateHash, 'hex'),
      Buffer.from(storedHash, 'hex'),
    );
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Cookie name
// ---------------------------------------------------------------------------

export function auditCookieName(publicId: string): string {
  return `audit_tok_${publicId}`;
}

// ---------------------------------------------------------------------------
// Expiry helpers
// ---------------------------------------------------------------------------

export function guestExpiresAt(): Date {
  const d = new Date();
  d.setHours(d.getHours() + 24);
  return d;
}

export function authExpiresAt(): Date {
  const d = new Date();
  d.setDate(d.getDate() + 90);
  return d;
}
