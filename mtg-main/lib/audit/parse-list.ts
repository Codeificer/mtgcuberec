/**
 * lib/audit/parse-list.ts
 *
 * Parse raw pasted text or a file's plain-text content into ImportedLine[].
 *
 * Supported formats (AUD-FR-002):
 *   - "4 Lightning Bolt"
 *   - "4x Lightning Bolt"
 *   - "Lightning Bolt" (quantity defaults to 1)
 *   - "4 Lightning Bolt (LEA) 161"
 *   - "4 Lightning Bolt [LEA] 161"
 *   - CSV export: quantity,name[,set[,collector]]
 *   - Section headings: "// Mainboard", "[MAINBOARD]", "Maybeboard:", "SB:", "Tokens:", "Basics:"
 *   - Comments: lines starting with "#" or "//"
 *
 * Double-faced cards (AUD-FR-005): accepts "Front // Back" as one card.
 */

import type {
  ImportedLine,
  ParsedImport,
  AuditSection,
} from './contracts';
import { AUDIT_LIMITS } from './contracts';
import { normalizeCardName, parseCsvFields } from '@repo/mtg-deck-import';

// ---------------------------------------------------------------------------
// Section-heading detection
// ---------------------------------------------------------------------------

const SECTION_PATTERNS: Array<{ pattern: RegExp; section: AuditSection }> = [
  { pattern: /^\/\/\s*(main(board)?|deck)\b/i,      section: 'MAIN' },
  { pattern: /^\[(main(board)?|deck)\]/i,             section: 'MAIN' },
  { pattern: /^(main(board)?|deck)\s*:/i,             section: 'MAIN' },
  { pattern: /^\/\/\s*maybe(board)?\b/i,             section: 'MAYBEBOARD' },
  { pattern: /^\[maybe(board)?\]/i,                   section: 'MAYBEBOARD' },
  { pattern: /^maybe(board)?\s*:/i,                   section: 'MAYBEBOARD' },
  { pattern: /^sb\s*:/i,                              section: 'MAYBEBOARD' },
  { pattern: /^sideboard\s*:/i,                       section: 'MAYBEBOARD' },
  { pattern: /^\/\/\s*tokens?\b/i,                   section: 'TOKENS' },
  { pattern: /^\[tokens?\]/i,                         section: 'TOKENS' },
  { pattern: /^tokens?\s*:/i,                        section: 'TOKENS' },
  { pattern: /^\/\/\s*(basic\s*)?lands?\b/i,         section: 'BASICS' },
  { pattern: /^\[basics?\]/i,                         section: 'BASICS' },
  { pattern: /^basics?\s*:/i,                        section: 'BASICS' },
];

function detectSection(line: string): AuditSection | null {
  for (const { pattern, section } of SECTION_PATTERNS) {
    if (pattern.test(line.trim())) return section;
  }
  return null;
}

function isComment(line: string): boolean {
  const t = line.trim();
  return t.startsWith('#') || (t.startsWith('//') && detectSection(t) === null);
}

// ---------------------------------------------------------------------------
// Card-line parsing
// ---------------------------------------------------------------------------

/**
 * Matches lines like:
 *   4 Lightning Bolt (LEA) 161
 *   4 Lightning Bolt [LEA] 161
 *   4x Lightning Bolt
 *   Lightning Bolt
 *   1 Huntmaster of the Fells // Ravager of the Weak (DKA) 140
 */
const CARD_LINE_RE =
  /^(\d+)x?\s+(.+?)(?:\s+[\[(]([A-Z0-9]{2,6})[\])](?:\s+(\d+[a-z]?))?)?$/i;

type ParsedCardLine = {
  quantity: number;
  name: string;
  setCode?: string;
  collectorNumber?: string;
};

function parseCardLine(raw: string): ParsedCardLine | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const m = CARD_LINE_RE.exec(trimmed);
  if (m) {
    const quantity = parseInt(m[1]!, 10);
    const rawName = m[2]!.trim();
    const name = normalizeName(rawName);
    return {
      quantity,
      name,
      setCode: m[3]?.toUpperCase(),
      collectorNumber: m[4],
    };
  }

  // No leading quantity — treat whole line as card name, quantity = 1
  if (trimmed.length > 0 && !trimmed.startsWith('//') && !trimmed.startsWith('#')) {
    return { quantity: 1, name: normalizeName(trimmed) };
  }

  return null;
}

/** CSV row: quantity,name[,set[,collector]] */
function parseCsvRow(row: string): ParsedCardLine | null {
  const cols = parseCsvFields(row);
  if (cols.length < 2) return null;
  const quantity = parseInt(cols[0]!, 10);
  if (isNaN(quantity) || quantity < 1) return null;
  const name = normalizeName(cols[1]!);
  if (!name) return null;
  return {
    quantity,
    name,
    setCode: cols[2]?.toUpperCase() || undefined,
    collectorNumber: cols[3] || undefined,
  };
}

/**
 * Normalize card name:
 *  - Trim whitespace
 *  - Collapse internal whitespace
 *  - DFC: keep full "Front // Back" name (AUD-FR-005)
 *  - Remove trailing set/collector remnants that weren't captured by the regex
 */
function normalizeName(raw: string): string {
  return normalizeCardName(raw)
    .replace(/\s+[\[(][A-Z0-9]{2,6}[\])]\s*\d*[a-z]?$/i, '');
}

// ---------------------------------------------------------------------------
// Main export
// ---------------------------------------------------------------------------

/**
 * Parse a plain-text or CSV string into a ParsedImport.
 * Never throws — bad lines result in omitted entries with no side-effects.
 */
export function parseList(text: string): ParsedImport {
  const rawLines = text.split(/\r?\n/);
  const result: ImportedLine[] = [];
  let currentSection: AuditSection = 'MAIN';
  const seenNames = new Map<string, number>(); // normalized name → count
  let lineNumber = 0;

  const isLikelyCsv =
    rawLines.slice(0, 5).filter(l => l.includes(',')).length >= 3;

  for (const raw of rawLines) {
    lineNumber++;
    const trimmed = raw.trim();

    if (!trimmed) continue;
    if (isComment(trimmed)) continue;

    // Section heading
    const newSection = detectSection(trimmed);
    if (newSection !== null) {
      currentSection = newSection;
      continue;
    }

    let parsed: ParsedCardLine | null = null;
    if (isLikelyCsv) {
      parsed = parseCsvRow(trimmed) ?? parseCardLine(trimmed);
    } else {
      parsed = parseCardLine(trimmed) ?? parseCsvRow(trimmed);
    }

    if (!parsed) continue;
    if (!parsed.name) continue;

    const lower = parsed.name.toLowerCase();
    seenNames.set(lower, (seenNames.get(lower) ?? 0) + 1);

    result.push({
      lineNumber,
      original: raw,
      quantity: parsed.quantity,
      name: parsed.name,
      setCode: parsed.setCode,
      collectorNumber: parsed.collectorNumber,
      section: currentSection,
    });

    // Hard limit
    if (result.length >= AUDIT_LIMITS.MAX_INPUT_LINES) break;
  }

  const detectedSections: AuditSection[] = [
    ...new Set(result.map(l => l.section)),
  ] as AuditSection[];

  const totalQuantity = result.reduce((s, l) => s + l.quantity, 0);

  // Count names that appear more than once (AUD-FR-006)
  const duplicateNameCount = [...seenNames.values()].filter(c => c > 1).length;

  return {
    lines: result,
    totalQuantity,
    detectedSections,
    duplicateNameCount,
  };
}

/**
 * Return a quick preview of the raw text without full parsing.
 * Used by audits.previewImport — no DB calls, runs in < 10ms.
 */
export function previewList(text: string): {
  lineCount: number;
  totalQuantity: number;
  detectedSections: AuditSection[];
  duplicateNameCount: number;
} {
  const parsed = parseList(text);
  return {
    lineCount: parsed.lines.length,
    totalQuantity: parsed.totalQuantity,
    detectedSections: parsed.detectedSections,
    duplicateNameCount: parsed.duplicateNameCount,
  };
}
