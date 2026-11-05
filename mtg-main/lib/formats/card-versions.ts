/**
 * lib/formats/card-versions.ts
 *
 * Parser for the "card versions" import format.
 *
 * Each line encodes a specific printing of a card using its set code and
 * collector number, matching the MTG Arena / Scryfall export convention:
 *
 *   1 Card Name (SET) CollectorNumber
 *
 * Examples:
 *   1 Lightning Bolt (A25) 141
 *   1 Huntmaster of the Fells // Ravager of the Weak (DKA) 140
 *   1 Portable Hole (PLST) AFR-33          ← compound collector number
 *   1 Phyrexian Metamorph (PNPH) 42★       ← star suffix
 *   1 Noxious Gearhulk (PKLD) 96p          ← promo suffix
 *   1 Reckoner Bankbuster (PNEO) 255s       ← showcase suffix
 *
 * Collector numbers may be:
 *   - Plain integers            "141"
 *   - Integer + suffix          "42★"  "96p"  "255s"
 *   - Compound (PLST style)     "AFR-33"  "5DN-107"
 *
 * Set codes are 2–6 uppercase alphanumeric characters.
 *
 * Lines starting with "#" or "//" (that are not section headings) are
 * treated as comments and skipped, as are blank lines.
 */

export interface ParsedVersionedCard {
  /** Normalised card name (trimmed, whitespace collapsed). */
  name: string;
  /** Number of copies; defaults to 1 when no leading quantity is present. */
  quantity: number;
  /**
   * Uppercase set code, e.g. "MH2", "PLST".
   * Present on every successfully parsed line in this format.
   */
  setCode: string;
  /**
   * Collector number exactly as printed, e.g. "141", "AFR-33", "42★".
   * Present on every successfully parsed line in this format.
   */
  collectorNumber: string;
  /** The original raw line as it appeared in the input. */
  raw: string;
}

export interface CardVersionsParseResult {
  cards: ParsedVersionedCard[];
  /** Lines that could not be parsed (comments and blanks are not included). */
  unparseable: Array<{ lineNumber: number; raw: string }>;
}

// ---------------------------------------------------------------------------
// Regex
// ---------------------------------------------------------------------------

/**
 * Full card-versions line:
 *   [quantity[x]] <name> (<SET>) <collectorNumber>
 *
 * Group 1: optional leading quantity
 * Group 2: card name (may contain " // " for DFCs)
 * Group 3: set code (2–6 uppercase alphanumeric characters inside parentheses)
 * Group 4: collector number (alphanumeric + optional punctuation: ★ - p s ★)
 *
 * The collector number is intentionally permissive to cover:
 *   - Compound PLST numbers:  AFR-33  MRD-282
 *   - Promo/variant suffixes: 42★  96p  255s
 */
const CARD_VERSIONS_RE =
  /^(?:(\d+)x?\s+)?(.+?)\s+\(([A-Z0-9]{2,6})\)\s+([A-Za-z0-9★*-]+[A-Za-z0-9★*]?)$/i;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function isSkippable(line: string): boolean {
  const t = line.trim();
  return t === '' || t.startsWith('#') || t.startsWith('//');
}

function normaliseName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Parse a "card versions" format list into structured `ParsedVersionedCard`
 * entries, each carrying the set code and collector number needed to resolve
 * a specific printing via Scryfall or a local card cache.
 *
 * Lines that lack a valid `(SET) CollectorNumber` suffix are recorded in
 * `unparseable` rather than silently dropped or partially accepted.
 *
 * @param text - Raw pasted or file text (lines separated by `\n` or `\r\n`).
 */
export function parseCardVersions(text: string): CardVersionsParseResult {
  const rawLines = text.split(/\r?\n/);
  const cards: ParsedVersionedCard[] = [];
  const unparseable: Array<{ lineNumber: number; raw: string }> = [];

  rawLines.forEach((raw, idx) => {
    const lineNumber = idx + 1;

    if (isSkippable(raw)) return;

    const trimmed = raw.trim();
    const m = CARD_VERSIONS_RE.exec(trimmed);

    if (m) {
      const quantity = m[1] ? parseInt(m[1], 10) : 1;
      const name = normaliseName(m[2]!);
      const setCode = m[3]!.toUpperCase();
      const collectorNumber = m[4]!;

      if (name && setCode && collectorNumber) {
        cards.push({ name, quantity, setCode, collectorNumber, raw });
        return;
      }
    }

    unparseable.push({ lineNumber, raw });
  });

  return { cards, unparseable };
}
