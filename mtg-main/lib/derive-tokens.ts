/**
 * derive-tokens.ts
 *
 * Parses oracle text to extract all token names a card creates or puts onto the
 * battlefield.  Returns a deduplicated list of token name strings to be
 * reconciled against the Scryfall token card database.
 *
 * Patterns covered:
 *   - "create a/an/one/two/X <adj*> <NAME> token"
 *   - "create <N> <NAME> tokens"
 *   - "put a/an <NAME> token onto the battlefield"
 *   - "becomes a <NAME> token"
 *   - "that's a <NAME> token"
 */

/**
 * Token name patterns derived from oracle text.
 * Each regex has a named capture group `name`.
 */
const TOKEN_PATTERNS: RegExp[] = [
  // "create a(n)? <adj*> <Name> token"
  /create (?:a(?:n)?|one|two|three|four|five|six|seven|eight|nine|ten|x) (?:[\w\/]+ )*?([A-Z][a-zA-Z\/\- ]+?) token/g,
  // "creates? a(n)? <adj*> <Name> token"
  /creates? (?:a(?:n)?|one|two|three|four|five|six|seven|eight|nine|ten|x) (?:[\w\/]+ )*?([A-Z][a-zA-Z\/\- ]+?) token/g,
  // "put a(n)? <adj*> <Name> token onto the battlefield"
  /put (?:a(?:n)?|one) (?:[\w\/]+ )*?([A-Z][a-zA-Z\/\- ]+?) token(?:s)? onto the battlefield/g,
  // "becomes a <Name> token"
  /becomes? a(?:n)? (?:[\w\/]+ )*?([A-Z][a-zA-Z\/\- ]+?) token/g,
  // "that's a <Name> token"
  /that'?s? a(?:n)? ([A-Z][a-zA-Z\/\- ]+?) token/g,
  // "a <Name> token with"
  /a(?:n)? ([A-Z][a-zA-Z\/\- ]+?) token with/g,
];

/**
 * Low-signal words that bleed into the capture group from surrounding text.
 * Any extracted name containing one of these as a whole word is discarded.
 */
const STOP_WORDS = new Set([
  'that', 'with', 'and', 'or', 'the', 'of', 'onto', 'into', 'its',
  'which', 'whose', 'when', 'this', 'those', 'them', 'their',
  'creature', 'artifact', 'enchantment', 'land', 'planeswalker',
  'tapped', 'attacking', 'defending', 'face-up', 'face-down',
]);

/** Clean a raw captured name — trim whitespace, remove trailing punctuation. */
function cleanName(raw: string): string {
  return raw
    .replace(/[.,;:!?()]+$/, '')
    .replace(/^[^A-Z]+/, '')
    .trim();
}

/** Return true if the name looks valid. */
function isValidName(name: string): boolean {
  if (!name || name.length < 2) return false;
  const words = name.toLowerCase().split(/\s+/);
  if (words.some((w) => STOP_WORDS.has(w))) return false;
  // Must start with a capital letter
  if (!/^[A-Z]/.test(name)) return false;
  // No more than 5 words (prevents run-ons)
  if (words.length > 5) return false;
  return true;
}

/**
 * Derive a deduplicated list of token names from oracle text.
 * Returns an empty array when the oracle text is null/empty or contains no matches.
 */
export function deriveTokenNamesFromOracleText(oracleText: string | null | undefined): string[] {
  if (!oracleText) return [];

  const found = new Set<string>();

  for (const pattern of TOKEN_PATTERNS) {
    pattern.lastIndex = 0; // reset stateful regex
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(oracleText)) !== null) {
      const raw = match[1];
      if (!raw) continue;
      const name = cleanName(raw);
      if (isValidName(name)) {
        found.add(name);
      }
    }
  }

  return [...found];
}

export interface DerivedTokenResult {
  /** Original card that produces the token */
  sourceCardName: string;
  sourceScryfallId: string;
  /** Token names derived from its oracle text */
  tokenNames: string[];
}

/**
 * Given a list of cube cards with their oracle texts, return every
 * unique token name produced by at least one card.
 *
 * @param cards - minimal card records with scryfallId, name, and oracleText
 */
export function deriveTokenNamesFromCube(
  cards: Array<{ scryfallId: string; name: string; oracleText?: string | null }>
): { uniqueTokenNames: string[]; perCard: DerivedTokenResult[] } {
  const perCard: DerivedTokenResult[] = [];
  const allNames = new Set<string>();

  for (const card of cards) {
    const tokenNames = deriveTokenNamesFromOracleText(card.oracleText);
    if (tokenNames.length > 0) {
      perCard.push({ sourceCardName: card.name, sourceScryfallId: card.scryfallId, tokenNames });
      tokenNames.forEach((n) => allNames.add(n));
    }
  }

  return { uniqueTokenNames: [...allNames].sort(), perCard };
}
