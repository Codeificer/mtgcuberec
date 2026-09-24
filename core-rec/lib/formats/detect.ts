/**
 * lib/formats/detect.ts
 *
 * Heuristic detection of which import format a block of text is in.
 *
 * Formats (most to least specific):
 *   cubecobra-csv  — first non-blank line is the exact CubeCobra CSV header
 *   xmage          — card lines contain [SET:num] before the name
 *   forge-dck      — contains [Main] or [metadata] section headers
 *   card-versions  — card lines contain (SET) num suffix  (Arena / Scryfall)
 *   mtgo           — plain qty+name lines that include a "Sideboard" heading
 *   card-name      — plain qty+name lines with no other markers
 *
 * card-name and mtgo are structurally identical except for the optional
 * "Sideboard" heading in MTGO lists. When a list has no "Sideboard" heading
 * it cannot be distinguished — both formats will parse it identically, so
 * `detectFormat` returns BOTH in `candidates` and sets `certain` to false.
 *
 * All other pairs are unambiguous.
 *
 * Versioning levels per format:
 *   'full'      — set code + collector number  (card-versions, xmage, cubecobra-csv)
 *   'set-only'  — set code only, no collector number  (forge-dck)
 *   'none'      — name only  (card-name, mtgo)
 */

export type ImportFormat =
  | 'card-name'
  | 'card-versions'
  | 'forge-dck'
  | 'cubecobra-csv'
  | 'mtgo'
  | 'xmage';

/**
 * Describes how much printing-specific data is available in a given format.
 *
 * - `'full'`     — set code **and** collector number are present; a specific
 *                  printing can be resolved unambiguously.
 * - `'set-only'` — set code is present but no collector number; the resolver
 *                  will pick the first matching printing within that set.
 * - `'none'`     — name only; the resolver must find the canonical/preferred
 *                  printing by oracle name.
 */
export type VersioningLevel = 'full' | 'set-only' | 'none';

/**
 * Maps each import format to its versioning level.
 * This is a pure constant — no detection logic needed.
 */
export const FORMAT_VERSIONING: Record<ImportFormat, VersioningLevel> = {
  'card-versions': 'full',
  'xmage':         'full',
  'cubecobra-csv': 'full',
  'forge-dck':     'set-only',
  'card-name':     'none',
  'mtgo':          'none',
};

export type DetectResult =
  | { certain: true;  format: ImportFormat; versioning: VersioningLevel }
  | { certain: false; candidates: [ImportFormat, ImportFormat]; versioning: 'none' };

// ---------------------------------------------------------------------------
// Signature regexes — checked against real card lines (non-blank, non-comment)
// ---------------------------------------------------------------------------

/** XMage: quantity [SET:collectorNumber] Card Name */
const XMAGE_RE = /^\d+\s+\[[A-Z0-9]{1,6}:[A-Za-z0-9★*-]+\]/i;

/** Forge section header: [Main], [Sideboard], [metadata] */
const FORGE_SECTION_RE = /^\[(main|sideboard|metadata)\]$/i;

/** Forge card line: quantity Name|SET */
const FORGE_CARD_RE = /^\d+\s+.+\|[A-Z0-9]{1,8}$/i;

/** Card-versions (Arena/Scryfall): quantity Name (SET) collectorNumber */
const CARD_VERSIONS_RE = /^\d+\s+.+\([A-Z0-9]{2,6}\)\s+[A-Za-z0-9★*-]+$/i;

/** CubeCobra CSV header — exact column order */
const CUBECOBRA_HEADER_RE =
  /^"?name"?,\s*"?CMC"?,\s*"?Type"?,\s*"?Color"?,\s*"?Set"?,\s*"?Collector Number"?/i;

/** MTGO sideboard heading */
const MTGO_SIDEBOARD_RE = /^sideboard\s*:?\s*$/i;

/** Plain card-name / MTGO: [optional quantity] card name, no special suffixes */
const PLAIN_LINE_RE = /^(\d+x?\s+)?.+$/;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Return the first N non-blank, non-comment lines of the text. */
function sampleLines(text: string, n = 30): string[] {
  return text
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(l => l.length > 0 && !l.startsWith('#'))
    .slice(0, n);
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Detect the import format of `text`.
 *
 * - Returns `{ certain: true, format }` when the format is unambiguous.
 * - Returns `{ certain: false, candidates: [a, b] }` when the text could be
 *   either `card-name` or `mtgo` (plain lists with no Sideboard heading).
 *
 * Detection is done on a sample of up to 30 lines for performance.
 */
/** Helper: build a certain result with its versioning level automatically. */
function certain(format: ImportFormat): Extract<DetectResult, { certain: true }> {
  return { certain: true, format, versioning: FORMAT_VERSIONING[format] };
}

export function detectFormat(text: string): DetectResult {
  const lines = sampleLines(text, 30);

  if (lines.length === 0) {
    return { certain: false, candidates: ['card-name', 'mtgo'], versioning: 'none' };
  }

  // ── 1. CubeCobra CSV — first line is the header ──────────────────────────
  if (CUBECOBRA_HEADER_RE.test(lines[0]!)) {
    return certain('cubecobra-csv');
  }

  // ── 2. Count signature hits across sampled card lines ───────────────────
  let xmageHits = 0;
  let forgeHeaderHits = 0;
  let forgeCardHits = 0;
  let cardVersionsHits = 0;
  let mtgoSideboardHits = 0;
  let plainHits = 0;
  let cardLineCount = 0;

  for (const line of lines) {
    // Section headers are not card lines
    if (FORGE_SECTION_RE.test(line)) { forgeHeaderHits++; continue; }
    if (MTGO_SIDEBOARD_RE.test(line))  { mtgoSideboardHits++; continue; }
    if (/^\[/.test(line) && /\]$/.test(line)) continue; // other bracket headers

    // Card line scoring
    if (XMAGE_RE.test(line))              xmageHits++;
    else if (FORGE_CARD_RE.test(line))    forgeCardHits++;
    else if (CARD_VERSIONS_RE.test(line)) cardVersionsHits++;
    else if (PLAIN_LINE_RE.test(line))    plainHits++;

    cardLineCount++;
  }

  if (cardLineCount === 0) {
    // Only headers / blanks
    if (forgeHeaderHits > 0) return certain('forge-dck');
    return { certain: false, candidates: ['card-name', 'mtgo'], versioning: 'none' };
  }

  // ── 3. Clear majority wins ───────────────────────────────────────────────

  // XMage: any [SET:num] line is conclusive
  if (xmageHits > 0 && xmageHits >= cardLineCount * 0.8) {
    return certain('xmage');
  }

  // Forge: section header OR majority pipe-separated card lines
  if (forgeHeaderHits > 0 || (forgeCardHits > 0 && forgeCardHits >= cardLineCount * 0.8)) {
    return certain('forge-dck');
  }

  // Card-versions: majority (SET) num suffix
  if (cardVersionsHits > 0 && cardVersionsHits >= cardLineCount * 0.8) {
    return certain('card-versions');
  }

  // MTGO: plain lines AND a Sideboard heading → certain MTGO
  if (mtgoSideboardHits > 0 && plainHits > 0) {
    return certain('mtgo');
  }

  // Plain list with no distinguishing marker → ambiguous card-name vs mtgo
  if (plainHits > 0 && xmageHits === 0 && forgeCardHits === 0 && cardVersionsHits === 0) {
    return { certain: false, candidates: ['card-name', 'mtgo'], versioning: 'none' };
  }

  // Fallback: pick whatever had the most hits
  const scores: [ImportFormat, number][] = [
    ['xmage',         xmageHits],
    ['forge-dck',     forgeCardHits + forgeHeaderHits],
    ['card-versions', cardVersionsHits],
    ['card-name',     plainHits],
  ];
  scores.sort((a, b) => b[1] - a[1]);
  if (scores[0]![1] > 0) {
    return certain(scores[0]![0]);
  }

  return { certain: false, candidates: ['card-name', 'mtgo'], versioning: 'none' };
}
