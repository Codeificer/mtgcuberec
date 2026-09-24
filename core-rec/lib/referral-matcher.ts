/**
 * Referral URL matching logic.
 *
 * Rules use a simple glob-like pattern where:
 *   *   matches any characters except "/"
 *   **  matches any characters including "/"
 *
 * Examples:
 *   "https://www.youtube.com/*"          → any path on youtube.com
 *   "https://reddit.com/r/mtg/**"        → any page under /r/mtg/
 *   "https://www.spammers.com/**"        → block all of spammers.com
 *   "https://example.com/cube-reviews"  → exact path only
 */

import type { ExternalLinkMode } from '@prisma/client';

export interface LinkRule {
  id: string;
  pattern: string;
  mode: ExternalLinkMode;
  label: string | null;
  faviconUrl: string | null;
  position: number;
}

/**
 * Convert a rule pattern to a RegExp.
 * Order of precedence: `**` (multi-segment) before `*` (single-segment).
 */
export function patternToRegex(pattern: string): RegExp {
  // Escape regex metacharacters except * which we handle specially
  const escaped = pattern
    .replace(/[.+?^${}()|[\]\\]/g, '\\$&') // escape all regex specials except *
    .replace(/\*\*/g, '\u0001')              // temporarily replace ** with a placeholder
    .replace(/\*/g, '[^/]*')                // * → any char except /
    .replace(/\u0001/g, '.*');              // ** → any char including /

  return new RegExp(`^${escaped}$`, 'i');
}

/**
 * Match a URL against an ordered list of rules.
 * Returns the first matching rule, or null if no rule matches.
 * Rules should be sorted ascending by `position` before calling.
 */
export function matchRules(url: string, rules: LinkRule[]): LinkRule | null {
  // Normalise: strip trailing slash for matching, but keep original for storage
  const normalised = url.replace(/\/$/, '');

  for (const rule of rules) {
    const regex = patternToRegex(rule.pattern.replace(/\/$/, ''));
    if (regex.test(normalised)) {
      return rule;
    }
  }
  return null;
}

/**
 * Given a matched rule and its mode, decide what to do with a referral:
 * - 'BLOCK'        → discard, do not persist
 * - 'ALLOW'        → persist and auto-approve
 * - 'ALLOW_APPROVE' → persist as pending (requires admin approval)
 *
 * Returns the `approved` and `status` values to write into the DB record.
 */
export function resolveReferralStatus(mode: ExternalLinkMode): {
  approved: boolean;
  status: string;
} {
  switch (mode) {
    case 'ALLOW':
      return { approved: true, status: 'approved' };
    case 'ALLOW_APPROVE':
      return { approved: false, status: 'pending' };
    case 'BLOCK':
      return { approved: false, status: 'blocked' };
  }
}

/**
 * Extract the origin (scheme + host, no trailing slash) from a URL string.
 * Returns null if the URL is invalid.
 */
export function extractOrigin(url: string): string | null {
  try {
    const { origin } = new URL(url);
    return origin;
  } catch {
    return null;
  }
}

/**
 * Determine whether a referrer URL comes from the same site (i.e. is an
 * internal navigation) and should be skipped.
 */
export function isInternalReferrer(referrerUrl: string, siteOrigin: string): boolean {
  const ref = extractOrigin(referrerUrl);
  if (!ref) return false;
  return ref.toLowerCase() === siteOrigin.toLowerCase();
}
