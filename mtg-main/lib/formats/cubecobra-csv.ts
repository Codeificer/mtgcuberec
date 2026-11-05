/**
 * lib/formats/cubecobra-csv.ts
 *
 * Parser for the CubeCobra CSV export format.
 *
 * Expected header (columns are positional after being parsed):
 *   name, CMC, Type, Color, Set, Collector Number, Rarity, Color Category,
 *   status, Finish, board, maybeboard, image URL, image Back URL, tags,
 *   Notes, MTGO ID, Custom, Voucher, Artist
 *
 * Notable field behaviours:
 *   - All values may be optionally double-quoted.
 *   - `name` is always quoted and may contain apostrophes, commas inside quotes.
 *   - `Color` is empty for colourless cards; multi-colour uses combined letters
 *     e.g. "BU", "WR", "BUW".
 *   - `Set` is lowercase (normalised to uppercase on output).
 *   - `Collector Number` follows the same permissive rules as card-versions:
 *     plain integers, compound PLST numbers (e.g. AFR-33), promo suffixes
 *     (e.g. 42★, 96p, 255s).
 *   - `board` is "mainboard" or "sideboard".
 *   - `maybeboard` is "true" or "false".
 *   - `MTGO ID` is -1 when unavailable.
 *   - The header row is always skipped.
 */

export type CubeCobraBoard = 'mainboard' | 'sideboard' | 'maybeboard' | string;
export type CubeCobraFinish = 'Foil' | 'Non-foil' | 'Etched' | string;
export type CubeCobraRarity = 'common' | 'uncommon' | 'rare' | 'mythic' | 'special' | string;

export interface ParsedCubeCobraCard {
  /** Normalised card name (trimmed, whitespace collapsed). */
  name: string;
  /** Converted mana cost as a number. */
  cmc: number;
  /** Full type line, e.g. "Artifact Creature - Construct". */
  type: string;
  /**
   * Colour identity string exactly as it appears in the CSV, e.g. "W", "BU",
   * "BUW". Empty string for colourless cards.
   */
  color: string;
  /** Uppercase set code, e.g. "MH2", "PLST". */
  setCode: string;
  /** Collector number exactly as printed, e.g. "141", "AFR-33", "42★". */
  collectorNumber: string;
  /** Card rarity. */
  rarity: CubeCobraRarity;
  /** Which deck zone this card belongs to. */
  board: CubeCobraBoard;
  /** True when the card is in the maybeboard (the `maybeboard` column is "true"). */
  maybeboard: boolean;
  /** Print finish. */
  finish: CubeCobraFinish;
  /** Tags array (parsed from the semicolon- or comma-separated tags field). */
  tags: string[];
  /** Free-text notes. */
  notes: string;
  /** MTGO card ID, or -1 when not available. */
  mtgoId: number;
  /** Artist credit. */
  artist: string;
  /** Image URL for the front face, if present. */
  imageUrl: string;
  /** Image URL for the back face of DFCs, if present. */
  imageBackUrl: string;
  /** The original raw CSV line. */
  raw: string;
}

export interface CubeCobraCsvParseResult {
  cards: ParsedCubeCobraCard[];
  /** Lines that could not be parsed (the header row is not included). */
  unparseable: Array<{ lineNumber: number; raw: string }>;
}

// ---------------------------------------------------------------------------
// CSV field splitter — handles double-quoted fields with embedded commas
// ---------------------------------------------------------------------------

function splitCsvRow(row: string): string[] {
  const fields: string[] = [];
  let i = 0;

  while (i < row.length) {
    if (row[i] === '"') {
      // Quoted field
      let value = '';
      i++; // skip opening quote
      while (i < row.length) {
        if (row[i] === '"' && row[i + 1] === '"') {
          // Escaped double-quote inside a quoted field
          value += '"';
          i += 2;
        } else if (row[i] === '"') {
          i++; // skip closing quote
          break;
        } else {
          value += row[i++];
        }
      }
      fields.push(value);
      // Skip the field separator
      if (row[i] === ',') i++;
    } else {
      // Unquoted field — read until next comma or end of row
      const start = i;
      while (i < row.length && row[i] !== ',') i++;
      fields.push(row.slice(start, i));
      if (row[i] === ',') i++;
    }
  }

  // If the row ends with a trailing comma, push a final empty field
  if (row.endsWith(',')) fields.push('');

  return fields;
}

// ---------------------------------------------------------------------------
// Column index constants (matches the documented header order)
// ---------------------------------------------------------------------------

const COL = {
  NAME: 0,
  CMC: 1,
  TYPE: 2,
  COLOR: 3,
  SET: 4,
  COLLECTOR_NUMBER: 5,
  RARITY: 6,
  COLOR_CATEGORY: 7,
  STATUS: 8,
  FINISH: 9,
  BOARD: 10,
  MAYBEBOARD: 11,
  IMAGE_URL: 12,
  IMAGE_BACK_URL: 13,
  TAGS: 14,
  NOTES: 15,
  MTGO_ID: 16,
  CUSTOM: 17,
  VOUCHER: 18,
  ARTIST: 19,
} as const;

const EXPECTED_COLS = 20;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function col(fields: string[], idx: number): string {
  return (fields[idx] ?? '').trim();
}

function normaliseName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

function parseTags(raw: string): string[] {
  if (!raw) return [];
  // Tags may be separated by semicolons or commas
  return raw
    .split(/[;,]/)
    .map(t => t.trim())
    .filter(Boolean);
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Parse a CubeCobra CSV export into structured card entries.
 *
 * The first row (header) is always skipped. If the header is absent the first
 * card will fail to parse (its `name` field will equal the literal header text)
 * and be recorded in `unparseable`.
 *
 * @param text - Full CSV file or pasted text.
 */
export function parseCubeCobraCsv(text: string): CubeCobraCsvParseResult {
  const rawLines = text.split(/\r?\n/);
  const cards: ParsedCubeCobraCard[] = [];
  const unparseable: Array<{ lineNumber: number; raw: string }> = [];

  rawLines.forEach((raw, idx) => {
    const lineNumber = idx + 1;

    // Skip blank lines
    if (!raw.trim()) return;

    // Skip the header row (first non-blank line that starts with "name")
    if (idx === 0 && /^"?name"?,/i.test(raw.trim())) return;

    const fields = splitCsvRow(raw);

    if (fields.length < EXPECTED_COLS) {
      unparseable.push({ lineNumber, raw });
      return;
    }

    const name = normaliseName(col(fields, COL.NAME));
    if (!name) {
      unparseable.push({ lineNumber, raw });
      return;
    }

    const setCode = col(fields, COL.SET).toUpperCase();
    const collectorNumber = col(fields, COL.COLLECTOR_NUMBER);

    if (!setCode || !collectorNumber) {
      unparseable.push({ lineNumber, raw });
      return;
    }

    const cmcRaw = col(fields, COL.CMC);
    const cmc = cmcRaw !== '' ? parseFloat(cmcRaw) : 0;

    const mtgoIdRaw = col(fields, COL.MTGO_ID);
    const mtgoId = mtgoIdRaw !== '' ? parseInt(mtgoIdRaw, 10) : -1;

    const maybeboard = col(fields, COL.MAYBEBOARD).toLowerCase() === 'true';

    cards.push({
      name,
      cmc: isNaN(cmc) ? 0 : cmc,
      type: col(fields, COL.TYPE),
      color: col(fields, COL.COLOR),
      setCode,
      collectorNumber,
      rarity: col(fields, COL.RARITY) as CubeCobraRarity,
      board: col(fields, COL.BOARD) as CubeCobraBoard,
      maybeboard,
      finish: col(fields, COL.FINISH) as CubeCobraFinish,
      tags: parseTags(col(fields, COL.TAGS)),
      notes: col(fields, COL.NOTES),
      mtgoId: isNaN(mtgoId) ? -1 : mtgoId,
      artist: col(fields, COL.ARTIST),
      imageUrl: col(fields, COL.IMAGE_URL),
      imageBackUrl: col(fields, COL.IMAGE_BACK_URL),
      raw,
    });
  });

  return { cards, unparseable };
}
