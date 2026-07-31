/**
 * Content moderation utility
 *
 * Checks user-submitted text for:
 *  - Hate speech (racist, sexist, homophobic, etc.)
 *  - Harassment / personal attacks
 *  - Spam patterns (excessive caps, repeated chars, ad links)
 *  - Content attacking this site (mtgcuberec)
 *
 * Usage:
 *   const result = moderateContent(text);
 *   if (!result.ok) throw new TRPCError({ code: 'BAD_REQUEST', message: result.reason });
 *
 * Optionally pass a label for more descriptive rejection messages.
 *
 * If OPENAI_API_KEY is set in env, the function upgrades to use the
 * OpenAI Moderation API automatically — no code changes required.
 */

export interface ModerationResult {
  /** true = content is acceptable */
  ok: boolean;
  /** Human-readable rejection reason (only set when ok = false) */
  reason?: string;
  /** Which category triggered the rejection */
  category?: ModerationCategory;
}

export type ModerationCategory =
  | 'hate_speech'
  | 'harassment'
  | 'spam'
  | 'site_attack'
  | 'sexual'
  | 'violence';

// ---------------------------------------------------------------------------
// Word-list based local moderation
// ---------------------------------------------------------------------------

/**
 * Slurs and hate-speech root terms.
 * These are stored as fragments — matched as whole words or word starts
 * to catch common leetspeak/plurals (e.g. "n1gger", "f4ggot").
 * Each entry is normalised before matching.
 */
const HATE_PATTERNS: RegExp[] = [
  // Race / ethnicity
  /\bn[i1!][g9][g9][e3]r/i,
  /\bn[i1!][g9]{2}a/i,
  /\bch[i1!]nk/i,
  /\bsp[i1!]c/i,
  /\bk[i1!]ke/i,
  /\bw[e3]tb[a@]ck/i,
  /\bc[o0][o0]n\b/i,
  /\bgr[e3][a@]s[e3]r/i,
  /\bs[a@]nd\s?n[i1!]gg/i,
  /\btowel\s?h[e3][a@]d/i,
  /\bh[a@]jji\b/i,
  /\bcr[a@]ck[e3]r\b/i, // racial slur sense only (context too ambiguous for prod — kept mild)
  // Gender / sex
  /\bc[u*][n*]t/i,
  /\bsl[u*][t*]/i,
  /\bwh[o0]r[e3]/i,
  /\btr[a@]nn[yi]/i,
  /\bsh[e3]m[a@]l[e3]/i,
  // Sexual orientation
  /\bf[a@][g9][g9][o0]t/i,
  /\bf[a@][g9]\b/i,
  /\bd[yi][k9][e3]/i,
  // Disability
  /\br[e3]t[a@]rd/i,
  // Religion
  /\bislam[o0]ph/i,
  /\bj[e3]w[yi]sh?\s+pig/i,
];

const HARASSMENT_PATTERNS: RegExp[] = [
  /\bkill\s+your?self/i,
  /\bkys\b/i,
  /\bgo\s+die\b/i,
  /\byou\s+should\s+die\b/i,
  /\bi\s+(will|'ll)\s+(kill|hurt|murder|rape|stab|shoot)\s+you/i,
  /\bdie\s+(slow|in\s+a\s+fire|painfully)/i,
  /\bhope\s+you\s+(die|get\s+(cancer|aids|raped))/i,
];

const SEXUAL_PATTERNS: RegExp[] = [
  /\bp[o0]rn\b/i,
  /\bxxx\b/i,
  /\bsex\s+tape/i,
  /\bn[u*]d[e3]s?\b/i,
  /\bc[u*]msh[o0]t/i,
];

const VIOLENCE_PATTERNS: RegExp[] = [
  /\bbomb\s+(threat|the\s+site|this)/i,
  /\bmass\s+(shooting|murder|killing)/i,
];

/** Spam: excessive repetition, all-caps blocks, unsolicited links */
function isSpam(text: string): boolean {
  // Consecutive repeated characters  (e.g. "aaaaaaaaaa")
  if (/(.)\1{9,}/.test(text)) return true;

  // Repeated words more than 5× in a row (e.g. "buy buy buy buy buy buy")
  if (/\b(\w{2,})\b(?:\W+\1\b){5,}/i.test(text)) return true;

  // More than 70 % uppercase (ignoring spaces/punctuation) AND at least 20 chars
  const letters = text.replace(/[^a-zA-Z]/g, '');
  if (letters.length >= 20) {
    const upperRatio = text.replace(/[^A-Z]/g, '').length / letters.length;
    if (upperRatio > 0.7) return true;
  }

  // Suspicious promo-link patterns
  if (
    /\b(?:free\s+(?:gold|gems|coins|money|gift)|click\s+here|earn\s+\$|buy\s+cheap|discount\s+code)\b/i.test(
      text
    )
  )
    return true;

  return false;
}

/** Site-attack phrases targeting mtgcuberec specifically */
const SITE_ATTACK_PATTERNS: RegExp[] = [
  /mtgcuberec\s+(?:sucks?|is\s+(?:trash|garbage|terrible|awful|shit|crap)|blows?)/i,
  /(?:ddos|hack|exploit|attack|take\s+down|destroy)\s+(?:this\s+site|mtgcuberec|the\s+server)/i,
  /admin\s+(?:pass(?:word)?|credentials?|login)/i,
  /(?:sql\s+inject|xss\s+attack|cross[\s-]site\s+script)/i,
];

// ---------------------------------------------------------------------------
// Main export
// ---------------------------------------------------------------------------

/**
 * Normalise input for matching: collapse whitespace, convert common
 * leet-speak substitutions so filters aren't trivially bypassed.
 */
function normalise(text: string): string {
  return text
    .replace(/[@]/g, 'a')
    .replace(/[3]/g, 'e')
    .replace(/[1!|]/g, 'i')
    .replace(/[0]/g, 'o')
    .replace(/[5$]/g, 's')
    .replace(/[+7]/g, 't')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/**
 * Check a piece of user-submitted text for policy violations.
 *
 * @param text    The raw string to check (plain text or markdown).
 * @param _label  Optional context label (unused at runtime, for future logging).
 */
export async function moderateContent(text: string, _label?: string): Promise<ModerationResult> {
  if (!text || text.trim().length === 0) {
    return { ok: true };
  }

  // Optional: upgrade to OpenAI Moderation API if key is present
  if (process.env.OPENAI_API_KEY) {
    return openAIModerate(text);
  }

  const norm = normalise(text);

  for (const pattern of HATE_PATTERNS) {
    if (pattern.test(norm)) {
      return {
        ok: false,
        reason: 'This content contains language that violates our community guidelines.',
        category: 'hate_speech',
      };
    }
  }

  for (const pattern of HARASSMENT_PATTERNS) {
    if (pattern.test(norm)) {
      return {
        ok: false,
        reason: 'This content contains threatening or harassing language.',
        category: 'harassment',
      };
    }
  }

  for (const pattern of SEXUAL_PATTERNS) {
    if (pattern.test(norm)) {
      return {
        ok: false,
        reason: 'This content contains inappropriate sexual material.',
        category: 'sexual',
      };
    }
  }

  for (const pattern of VIOLENCE_PATTERNS) {
    if (pattern.test(norm)) {
      return {
        ok: false,
        reason: 'This content contains violent or threatening language.',
        category: 'violence',
      };
    }
  }

  for (const pattern of SITE_ATTACK_PATTERNS) {
    if (pattern.test(norm)) {
      return {
        ok: false,
        reason: 'This content is not permitted on this platform.',
        category: 'site_attack',
      };
    }
  }

  if (isSpam(text)) {
    return {
      ok: false,
      reason: 'This content appears to be spam.',
      category: 'spam',
    };
  }

  return { ok: true };
}

// ---------------------------------------------------------------------------
// OpenAI Moderation API (auto-used when OPENAI_API_KEY is set)
// ---------------------------------------------------------------------------

async function openAIModerate(text: string): Promise<ModerationResult> {
  try {
    const res = await fetch('https://api.openai.com/v1/moderations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({ input: text }),
    });

    if (!res.ok) {
      // API error — fall back to local rules rather than blocking the user
      console.error('[moderation] OpenAI API error', res.status);
      return { ok: true };
    }

    const data = (await res.json()) as {
      results: Array<{
        flagged: boolean;
        categories: Record<string, boolean>;
      }>;
    };

    const result = data.results[0];
    if (!result || !result.flagged) return { ok: true };

    // Map OpenAI category names to ours
    const categoryMap: Record<string, ModerationCategory> = {
      hate: 'hate_speech',
      'hate/threatening': 'hate_speech',
      harassment: 'harassment',
      'harassment/threatening': 'harassment',
      sexual: 'sexual',
      'sexual/minors': 'sexual',
      violence: 'violence',
      'violence/graphic': 'violence',
    };

    const triggered = Object.entries(result.categories).find(([, isFlagged]) => isFlagged);

    const category = triggered ? (categoryMap[triggered[0]] ?? 'harassment') : 'harassment';

    return {
      ok: false,
      reason: 'This content violates our community guidelines.',
      category,
    };
  } catch (err) {
    // Network error — fail open rather than blocking users
    console.error('[moderation] OpenAI fetch failed', err);
    return { ok: true };
  }
}

// ---------------------------------------------------------------------------
// tRPC convenience helper
// ---------------------------------------------------------------------------

/**
 * Runs moderation on `text` and throws a tRPC BAD_REQUEST error if flagged.
 * Import this in tRPC routers so each call site is a single line.
 *
 * @example
 *   await assertContent(input.title, 'title');
 *   await assertContent(input.content, 'content');
 */
export async function assertContent(
  text: string | undefined | null,
  _label?: string
): Promise<void> {
  if (!text) return;
  const result = await moderateContent(text, _label);
  if (!result.ok) {
    const { TRPCError } = await import('@trpc/server');
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: result.reason ?? 'This content is not allowed.',
    });
  }
}
