/**
 * lib/formats/card-name.ts
 *
 * Parser for the "card name only" import format.
 *
 * Supported line shapes:
 *   Lightning Bolt
 *   4 Lightning Bolt
 *   4x Lightning Bolt
 *   Huntmaster of the Fells // Ravager of the Weak
 *
 * Lines starting with "#" or "//" are treated as comments and ignored.
 * Blank lines are skipped.
 */

export interface ParsedCard {
  /** Normalised card name (trimmed, whitespace collapsed). */
  name: string;
  /** Number of copies; defaults to 1 when no leading quantity is present. */
  quantity: number;
  /** The original raw line as it appeared in the input. */
  raw: string;
}

export interface CardNameParseResult {
  cards: ParsedCard[];
  /** Lines that could not be parsed (comments and blanks are not included). */
  unparseable: Array<{ lineNumber: number; raw: string }>;
}

// Matches:  [quantity[x]] <name>
// Quantity is optional; name may contain " // " for double-faced cards.
const LINE_RE = /^(\d+)x?\s+(.+)$/i;

function isSkippable(line: string): boolean {
  const t = line.trim();
  return t === '' || t.startsWith('#') || t.startsWith('//');
}

/**
 * Normalise a card name: trim, collapse whitespace.
 * Does NOT strip trailing set/collector references — this format doesn't have them.
 */
function normaliseName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

/**
 * Parse a plain-text list of card names into structured `ParsedCard` entries.
 *
 * @param text - Raw pasted or file text (lines separated by `\n` or `\r\n`).
 * @returns Parsed cards and a list of lines that could not be interpreted.
 */
export function parseCardNames(text: string): CardNameParseResult {
  const rawLines = text.split(/\r?\n/);
  const cards: ParsedCard[] = [];
  const unparseable: Array<{ lineNumber: number; raw: string }> = [];

  rawLines.forEach((raw, idx) => {
    const lineNumber = idx + 1;

    if (isSkippable(raw)) return;

    const trimmed = raw.trim();
    const m = LINE_RE.exec(trimmed);

    if (m) {
      // Leading quantity present
      const quantity = parseInt(m[1]!, 10);
      const name = normaliseName(m[2]!);
      if (name) {
        cards.push({ name, quantity, raw });
      }
      return;
    }

    // No leading quantity — treat the whole line as the card name
    const name = normaliseName(trimmed);
    if (name) {
      cards.push({ name, quantity: 1, raw });
    } else {
      unparseable.push({ lineNumber, raw });
    }
  });

  return { cards, unparseable };
}
