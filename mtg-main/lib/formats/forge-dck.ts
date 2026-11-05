/**
 * lib/formats/forge-dck.ts
 *
 * Parser for the Forge .dck import format.
 *
 * File structure:
 *   [metadata]           ← optional section; key=value pairs
 *   name=Deck Name
 *   [Main]               ← mainboard cards
 *   1 Card Name|SET
 *   [Sideboard]          ← optional sideboard cards
 *   1 Card Name|SET
 *
 * Card line format:
 *   <quantity> <name>|<SET>
 *
 * Set code is separated from the name by a pipe character "|".
 * Collector numbers are not part of this format.
 * Blank lines and lines starting with "#" are skipped.
 *
 * Section headers are detected case-insensitively and are not emitted as cards.
 */

export type ForgeDeckSection = 'MAIN' | 'SIDEBOARD' | 'METADATA' | 'UNKNOWN';

export interface ParsedForgeCard {
  /** Normalised card name (trimmed, whitespace collapsed). */
  name: string;
  /** Number of copies. */
  quantity: number;
  /**
   * Uppercase set code extracted from the pipe-separated suffix, e.g. "MH2".
   * Present whenever the line contains a "|SET" suffix.
   */
  setCode: string | undefined;
  /** Which section of the .dck file this line belonged to. */
  section: ForgeDeckSection;
  /** The original raw line as it appeared in the input. */
  raw: string;
}

export interface ForgeDeckParseResult {
  /** Deck name extracted from [metadata] name= field, if present. */
  deckName: string | undefined;
  cards: ParsedForgeCard[];
  /** Raw metadata key/value pairs from the [metadata] section. */
  metadata: Record<string, string>;
  /** Lines that could not be parsed (comments and blanks are not included). */
  unparseable: Array<{ lineNumber: number; raw: string }>;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const SECTION_RE = /^\[([^\]]+)\]$/;

function detectSection(line: string): ForgeDeckSection | null {
  const m = SECTION_RE.exec(line.trim());
  if (!m) return null;
  const label = m[1]!.toLowerCase();
  if (label === 'metadata') return 'METADATA';
  if (label === 'main')     return 'MAIN';
  if (label === 'sideboard') return 'SIDEBOARD';
  return 'UNKNOWN';
}

function isSkippable(line: string): boolean {
  const t = line.trim();
  return t === '' || t.startsWith('#');
}

// Matches:  <quantity> <name>|<SET>
//  or just: <quantity> <name>   (no set code)
const CARD_LINE_RE = /^(\d+)x?\s+(.+?)(?:\|([A-Z0-9]{1,8}))?$/i;

function normaliseName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Parse a Forge .dck file's text content into structured entries.
 *
 * @param text - Full file or pasted text (lines separated by `\n` or `\r\n`).
 */
export function parseForgeDck(text: string): ForgeDeckParseResult {
  const rawLines = text.split(/\r?\n/);
  const cards: ParsedForgeCard[] = [];
  const metadata: Record<string, string> = {};
  const unparseable: Array<{ lineNumber: number; raw: string }> = [];

  let currentSection: ForgeDeckSection = 'UNKNOWN';

  rawLines.forEach((raw, idx) => {
    const lineNumber = idx + 1;

    if (isSkippable(raw)) return;

    const trimmed = raw.trim();

    // Section header
    const section = detectSection(trimmed);
    if (section !== null) {
      currentSection = section;
      return;
    }

    // Metadata key=value
    if (currentSection === 'METADATA') {
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx > 0) {
        const key = trimmed.slice(0, eqIdx).trim().toLowerCase();
        const value = trimmed.slice(eqIdx + 1).trim();
        metadata[key] = value;
        return;
      }
      // Metadata line that isn't key=value — skip silently
      return;
    }

    // Card line
    const m = CARD_LINE_RE.exec(trimmed);
    if (m) {
      const quantity = parseInt(m[1]!, 10);
      const name = normaliseName(m[2]!);
      const setCode = m[3] ? m[3].toUpperCase() : undefined;
      if (name) {
        cards.push({ name, quantity, setCode, section: currentSection, raw });
        return;
      }
    }

    unparseable.push({ lineNumber, raw });
  });

  return {
    deckName: metadata['name'],
    cards,
    metadata,
    unparseable,
  };
}
