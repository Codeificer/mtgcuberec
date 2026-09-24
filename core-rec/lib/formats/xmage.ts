/**
 * lib/formats/xmage.ts
 *
 * Parser for the XMage .dck plain-text format.
 *
 * Card line format:
 *   <quantity> [SET:collectorNumber] <name>
 *   SB: <quantity> [SET:collectorNumber] <name>   ← sideboard prefix
 *
 * Examples:
 *   1 [MH2:2] Arcbound Javelineer
 *   1 [PLST:AFR-33] Portable Hole          ← compound PLST collector number
 *   1 [PNPH:42★] Phyrexian Metamorph       ← star suffix
 *   1 [PKLD:96p] Noxious Gearhulk          ← promo suffix
 *   1 [40K:58★] Skorpekh Lord              ← numeric set code
 *   1 [PELD:235★] Stonecoil Serpent
 *   SB: 2 [EMA:142] Pyroblast
 *
 * Set codes are 1–6 uppercase alphanumeric characters.
 * Collector numbers follow the same permissive rules as card-versions and
 * xmage-specific compound numbers (e.g. AFR-33, 5DN-107, CNS-58).
 *
 * An optional "NAME:" header line is parsed and exposed as `deckName`.
 * Lines starting with "#" or "//" are treated as comments and skipped.
 * Blank lines are skipped.
 */

export interface ParsedXMageCard {
  /** Normalised card name (trimmed, whitespace collapsed). */
  name: string;
  /** Number of copies. */
  quantity: number;
  /** Uppercase set code, e.g. "MH2", "PLST". */
  setCode: string;
  /** Collector number exactly as printed, e.g. "2", "AFR-33", "42★". */
  collectorNumber: string;
  /** True when this card was prefixed with "SB:". */
  sideboard: boolean;
  /** The original raw line as it appeared in the input. */
  raw: string;
}

export interface XMageParseResult {
  /** Deck name from the "NAME:…" header line, if present. */
  deckName: string | undefined;
  cards: ParsedXMageCard[];
  /** Lines that could not be parsed (comments and blanks are not included). */
  unparseable: Array<{ lineNumber: number; raw: string }>;
}

// ---------------------------------------------------------------------------
// Regex
// ---------------------------------------------------------------------------

/**
 * Matches:
 *   [optional "SB: "] <quantity> [SET:collectorNumber] <name>
 *
 * Groups:
 *   1 — "SB" when a sideboard prefix is present (otherwise undefined)
 *   2 — quantity
 *   3 — set code
 *   4 — collector number (permissive: digits, letters, ★, -)
 *   5 — card name
 */
const XMAGE_LINE_RE =
  /^(?:(SB):\s*)?(\d+)\s+\[([A-Z0-9]{1,6}):([A-Za-z0-9★*-]+)\]\s+(.+)$/i;

const NAME_HEADER_RE = /^NAME:\s*(.+)$/i;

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
 * Parse an XMage deck file's text content into structured card entries.
 *
 * @param text - Full file or pasted text (lines separated by `\n` or `\r\n`).
 */
export function parseXMage(text: string): XMageParseResult {
  const rawLines = text.split(/\r?\n/);
  const cards: ParsedXMageCard[] = [];
  const unparseable: Array<{ lineNumber: number; raw: string }> = [];
  let deckName: string | undefined;

  rawLines.forEach((raw, idx) => {
    const lineNumber = idx + 1;

    if (isSkippable(raw)) return;

    const trimmed = raw.trim();

    // Optional deck name header
    const nameMatch = NAME_HEADER_RE.exec(trimmed);
    if (nameMatch) {
      deckName = nameMatch[1]!.trim();
      return;
    }

    const m = XMAGE_LINE_RE.exec(trimmed);
    if (m) {
      const sideboard = m[1] !== undefined; // "SB" group present
      const quantity = parseInt(m[2]!, 10);
      const setCode = m[3]!.toUpperCase();
      const collectorNumber = m[4]!;
      const name = normaliseName(m[5]!);

      if (name && setCode && collectorNumber) {
        cards.push({ name, quantity, setCode, collectorNumber, sideboard, raw });
        return;
      }
    }

    unparseable.push({ lineNumber, raw });
  });

  return { deckName, cards, unparseable };
}
