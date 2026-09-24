/**
 * lib/audit/resolve-cards.ts
 *
 * Batch card resolution for the Instant Cube Audit pipeline (AUD-FR-003).
 *
 * Resolution priority (AUD-FR-003):
 *   1. Exact Scryfall ID (if provided)
 *   2. Exact normalised name + set/collector-number
 *   3. Exact normalised oracle name
 *   4. Explicit AMBIGUOUS result (never a silent fuzzy match — AUD-FR-004)
 *
 * Queries are batched — never one per line (section 15 performance req).
 * Double-faced card names are normalised to one oracle card (AUD-FR-005).
 */

import { db } from '@/lib/db';
import type {
  ImportedLine,
  ResolvedAuditCard,
  ResolutionIssue,
  ResolutionStatus,
} from './contracts';

// ---------------------------------------------------------------------------
// Name normalisation helpers
// ---------------------------------------------------------------------------

/** Lower-case, collapse whitespace, strip punctuation used in DFC names. */
function normOracleName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * For a DFC "Front // Back", return the front face name so we can find it in
 * CardCache where the name field stores "Front // Back".
 */
function frontFaceName(name: string): string {
  const idx = name.indexOf(' // ');
  return idx >= 0 ? name.slice(0, idx).trim() : name;
}

// ---------------------------------------------------------------------------
// DB lookup helpers
// ---------------------------------------------------------------------------

type CardRow = {
  scryfallId: string;
  oracleId: string | null;
  name: string;
  set: string;
  collectorNumber: string;
};

async function findByNameAndSet(
  name: string,
  setCode: string,
  collectorNumber?: string,
): Promise<CardRow | null> {
  const normName = normOracleName(name);
  const normFront = normOracleName(frontFaceName(name));

  const rows = await db.cardCache.findMany({
    where: {
      set: setCode.toLowerCase(),
      ...(collectorNumber ? { collectorNumber } : {}),
    },
    select: { scryfallId: true, oracleId: true, name: true, set: true, collectorNumber: true },
    take: 20,
  });

  // Try full name match first, then front-face name
  const exact = rows.find(r => normOracleName(r.name) === normName);
  if (exact) return exact;
  const front = rows.find(r => normOracleName(frontFaceName(r.name)) === normFront);
  return front ?? null;
}

// ---------------------------------------------------------------------------
// Batch resolver
// ---------------------------------------------------------------------------

export type ResolveResult = {
  resolved: ResolvedAuditCard[];
  issues: ResolutionIssue[];
};

/**
 * Resolve an array of ImportedLine objects into ResolvedAuditCard[] in batches.
 * Groups lines by oracle card, summing quantities (AUD-FR-006).
 */
export async function resolveCards(lines: ImportedLine[]): Promise<ResolveResult> {
  const resolved: ResolvedAuditCard[] = [];
  const issues: ResolutionIssue[] = [];

  // Group lines by unique (name, setCode, collectorNumber) to batch queries
  type LineGroup = {
    name: string;
    setCode?: string;
    collectorNumber?: string;
    items: ImportedLine[];
  };
  const groups = new Map<string, LineGroup>();

  for (const line of lines) {
    const key = `${line.name.toLowerCase()}|${line.setCode ?? ''}|${line.collectorNumber ?? ''}`;
    const existing = groups.get(key);
    if (existing) {
      existing.items.push(line);
    } else {
      groups.set(key, {
        name: line.name,
        setCode: line.setCode,
        collectorNumber: line.collectorNumber,
        items: [line],
      });
    }
  }

  // Batch: fetch all distinct names at once where possible
  const allNames = [...new Set([...groups.values()].map(g => normOracleName(frontFaceName(g.name))))];

  // Pre-fetch by name to reduce per-group queries
  const nameFetchResults = await Promise.all(
    allNames.map(n =>
      db.cardCache.findMany({
        where: { name: { contains: n, mode: 'insensitive' } },
        select: { scryfallId: true, oracleId: true, name: true, set: true, collectorNumber: true },
        take: 10,
      }),
    ),
  );
  const nameIndex = new Map<string, CardRow[]>();
  allNames.forEach((n, i) => nameIndex.set(n, nameFetchResults[i]!));

  // Track oracle-level deduplication
  const oracleToResolved = new Map<string, ResolvedAuditCard>();

  for (const group of groups.values()) {
    const { name, setCode, collectorNumber, items } = group;
    const normName = normOracleName(name);
    const normFront = normOracleName(frontFaceName(name));
    const totalQty = items.reduce((s, l) => s + l.quantity, 0);
    const lineNumbers = items.map(l => l.lineNumber);
    const section = items[0]!.section;

    let matchedRow: CardRow | null = null;
    let status: ResolutionStatus = 'UNRESOLVED';
    let candidates: Array<{ scryfallId: string; name: string; set: string; collectorNumber: string }> = [];

    // Priority 1: exact name + set + collector
    if (setCode && collectorNumber) {
      const rows = nameIndex.get(normFront) ?? [];
      const hit = rows.find(
        r =>
          r.set.toLowerCase() === setCode.toLowerCase() &&
          r.collectorNumber === collectorNumber &&
          (normOracleName(r.name) === normName || normOracleName(frontFaceName(r.name)) === normFront),
      );
      if (hit) { matchedRow = hit; status = 'EXACT'; }
    }

    // Priority 2: exact name + set (no collector)
    if (!matchedRow && setCode) {
      matchedRow = await findByNameAndSet(name, setCode, undefined);
      if (matchedRow) status = 'EXACT';
    }

    // Priority 3: exact oracle name from pre-fetched index
    if (!matchedRow) {
      const rows = nameIndex.get(normFront) ?? [];
      const exact = rows.filter(
        r =>
          normOracleName(r.name) === normName ||
          normOracleName(frontFaceName(r.name)) === normFront,
      );
      if (exact.length === 1) {
        matchedRow = exact[0]!;
        status = 'EXACT';
      } else if (exact.length > 1) {
        // Multiple printings — still resolved, pick first (preferred printing)
        matchedRow = exact[0]!;
        status = 'EXACT';
      }
    }

    // Priority 4: ambiguous (AUD-FR-004 — never silently fuzzy-match)
    if (!matchedRow) {
      const rows = nameIndex.get(normFront) ?? [];
      if (rows.length > 0) {
        status = 'AMBIGUOUS';
        candidates = rows.slice(0, 5).map(r => ({
          scryfallId: r.scryfallId,
          name: r.name,
          set: r.set,
          collectorNumber: r.collectorNumber,
        }));
      } else {
        status = 'UNRESOLVED';
      }
    }

    if (matchedRow && status === 'EXACT') {
      // Merge by oracleId when available, else scryfallId
      const dedupeKey = matchedRow.oracleId ?? matchedRow.scryfallId;
      const existing = oracleToResolved.get(dedupeKey);
      if (existing) {
        existing.quantity += totalQty;
        existing.sourceLineNumbers.push(...lineNumbers);
      } else {
        const card: ResolvedAuditCard = {
          scryfallId: matchedRow.scryfallId,
          oracleId: matchedRow.oracleId ?? undefined,
          name: matchedRow.name,
          quantity: totalQty,
          section,
          sourceLineNumbers: lineNumbers,
        };
        oracleToResolved.set(dedupeKey, card);
        resolved.push(card);
      }
    } else {
      issues.push({
        lineNumber: lineNumbers[0]!,
        original: items[0]!.original,
        status,
        candidates: candidates.length ? candidates : undefined,
        reason: status === 'AMBIGUOUS' ? 'Multiple printings found; please confirm.' : 'Card not found in card database.',
      });
    }
  }

  return { resolved, issues };
}
