/**
 * lib/formats/mtgo.ts
 *
 * Parser for the MTGO (Magic: The Gathering Online) plain-text format.
 *
 * File structure:
 *   1 Arcbound Ravager
 *   4 Lightning Bolt
 *   …
 *
 *   Sideboard
 *   2 Pyroblast
 *
 * Each card line is:
 *   <quantity> <name>
 *
 * An optional "Sideboard" heading separates the sideboard from the mainboard.
 * Lines starting with "#" or "//" are treated as comments and skipped.
 * Blank lines are skipped.
 *
 * No set code or collector number is present in this format; use card-versions
 * if you need specific printing information.
 *
 * This format is structurally equivalent to card-name with an added sideboard
 * section header. `parseMtgo` delegates parsing to `parseCardNames` and
 * additionally splits cards into mainboard and sideboard arrays.
 */

import { parseCardNames, type ParsedCard } from './card-name';

export type { ParsedCard };

export interface MtgoParseResult {
  mainboard: ParsedCard[];
  sideboard: ParsedCard[];
  /** Lines that could not be parsed (comments and blanks are not included). */
  unparseable: Array<{ lineNumber: number; raw: string }>;
}

const SIDEBOARD_HEADING_RE = /^sideboard\s*:?\s*$/i;

/**
 * Parse an MTGO plain-text deck list into separate mainboard and sideboard
 * card arrays.
 *
 * @param text - Raw pasted or file text (lines separated by `\n` or `\r\n`).
 */
export function parseMtgo(text: string): MtgoParseResult {
  const rawLines = text.split(/\r?\n/);

  // Locate the first sideboard heading (if any) and split the text there
  let sideboardStartLine = -1;
  for (let i = 0; i < rawLines.length; i++) {
    if (SIDEBOARD_HEADING_RE.test(rawLines[i]!.trim())) {
      sideboardStartLine = i;
      break;
    }
  }

  let mainText: string;
  let sideText: string;

  if (sideboardStartLine >= 0) {
    mainText = rawLines.slice(0, sideboardStartLine).join('\n');
    sideText = rawLines.slice(sideboardStartLine + 1).join('\n');
  } else {
    mainText = text;
    sideText = '';
  }

  const mainResult = parseCardNames(mainText);
  const sideResult = sideText.trim() ? parseCardNames(sideText) : { cards: [], unparseable: [] };

  // Offset sideboard line numbers by the number of lines consumed by the mainboard section
  const lineOffset = sideboardStartLine >= 0 ? sideboardStartLine + 1 : 0;
  const sideUnparseable = sideResult.unparseable.map(u => ({
    lineNumber: u.lineNumber + lineOffset,
    raw: u.raw,
  }));

  return {
    mainboard: mainResult.cards,
    sideboard: sideResult.cards,
    unparseable: [...mainResult.unparseable, ...sideUnparseable],
  };
}
