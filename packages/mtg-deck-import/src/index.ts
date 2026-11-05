export type DeckFormat = "arena" | "cubecobra-csv" | "forge" | "mtgo" | "plain" | "xmage";
export type DeckBoard = "mainboard" | "sideboard";
export interface DeckEntry { name: string; quantity: number; board: DeckBoard; raw: string }
export interface DeckImportIssue { lineNumber: number; raw: string }
export interface ParsedDeckList {
  cards: DeckEntry[];
  deckName?: string;
  format: DeckFormat;
  formatLabel: string;
  issues: DeckImportIssue[];
  totalCards: number;
}

const FORMAT_LABELS: Record<DeckFormat, string> = {
  arena: "Arena / card versions", "cubecobra-csv": "CubeCobra CSV", forge: "Forge .dck", mtgo: "MTGO", plain: "card names", xmage: "XMage .dck",
};
const SECTION_HEADERS = new Map<string, DeckBoard>([["main", "mainboard"], ["mainboard", "mainboard"], ["deck", "mainboard"], ["commander", "mainboard"], ["companion", "mainboard"], ["sideboard", "sideboard"], ["maybeboard", "sideboard"]]);

export function normalizeCardName(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function parseCsvFields(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    if (character === '"') {
      if (quoted && line[index + 1] === '"') { current += '"'; index += 1; }
      else quoted = !quoted;
    } else if (character === "," && !quoted) { fields.push(current.trim()); current = ""; }
    else current += character;
  }
  fields.push(current.trim());
  return fields;
}

export function detectDeckFormat(text: string): DeckFormat {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const first = lines[0]?.toLowerCase() ?? "";
  if (first.startsWith("name,") && first.includes("set")) return "cubecobra-csv";
  if (lines.some((line) => /^(?:sb:\s*)?\d+\s+\[[^\]]+:[^\]]+\]\s+.+$/i.test(line))) return "xmage";
  if (lines.some((line) => /^\[(?:metadata|main|sideboard)\]$/i.test(line)) || lines.some((line) => /^\d+x?\s+.+\|[a-z0-9]{1,8}$/i.test(line))) return "forge";
  if (lines.some((line) => /^(?:\d+x?\s+)?\S.+\s+\([a-z0-9]{2,6}\)\s+[a-z0-9★*-]+$/i.test(line))) return "arena";
  if (lines.some((line) => /^sideboard\s*:?$/i.test(line))) return "mtgo";
  return "plain";
}

export function parseDeckList(text: string): ParsedDeckList {
  const format = detectDeckFormat(text);
  const rawLines = text.split(/\r?\n/);
  const entries: DeckEntry[] = [];
  const issues: DeckImportIssue[] = [];
  let board: DeckBoard = "mainboard";
  let deckName: string | undefined;
  if (format === "cubecobra-csv") {
    const header = parseCsvFields(rawLines[0] ?? "").map((field) => field.toLowerCase());
    const nameIndex = header.indexOf("name");
    const boardIndex = header.indexOf("board");
    const quantityIndex = header.findIndex((field) => field === "quantity" || field === "count");
    rawLines.slice(1).forEach((raw, offset) => {
      if (!raw.trim()) return;
      const fields = parseCsvFields(raw);
      const name = normalizeCardName(fields[nameIndex] ?? "");
      const quantity = Math.max(1, Math.min(999, Number.parseInt(fields[quantityIndex] ?? "1", 10) || 1));
      const csvBoard = /side|maybe/i.test(fields[boardIndex] ?? "") ? "sideboard" : "mainboard";
      if (name) entries.push({ name, quantity, board: csvBoard, raw });
      else issues.push({ lineNumber: offset + 2, raw });
    });
  } else {
    let inMetadata = false;
    rawLines.forEach((raw, index) => {
      const line = raw.trim();
      if (!line || line.startsWith("#") || line.startsWith("//")) return;
      const bracketHeader = /^\[([^\]]+)\]$/.exec(line);
      if (bracketHeader) {
        const header = bracketHeader[1]!.toLowerCase();
        inMetadata = header === "metadata";
        if (SECTION_HEADERS.has(header)) board = SECTION_HEADERS.get(header)!;
        return;
      }
      const plainHeader = line.replace(/:$/, "").toLowerCase();
      if (SECTION_HEADERS.has(plainHeader)) { board = SECTION_HEADERS.get(plainHeader)!; inMetadata = false; return; }
      const nameHeader = /^name\s*[:=]\s*(.+)$/i.exec(line);
      if (nameHeader) { deckName = normalizeCardName(nameHeader[1]!); return; }
      if (inMetadata || /^[a-z][a-z\s_-]*=/.test(line)) return;
      let working = line;
      let entryBoard = board;
      if (/^sb:\s*/i.test(working)) { entryBoard = "sideboard"; working = working.replace(/^sb:\s*/i, ""); }
      let quantity = 1;
      const quantityMatch = /^(\d+)x?\s+(.+)$/.exec(working);
      if (quantityMatch) { quantity = Math.max(1, Math.min(999, Number.parseInt(quantityMatch[1]!, 10) || 1)); working = quantityMatch[2]!; }
      working = working.replace(/^\[[a-z0-9]{1,8}:[^\]]+\]\s+/i, "").replace(/\|[a-z0-9]{1,8}$/i, "").replace(/\s+\([a-z0-9]{2,6}\)\s+[a-z0-9★*-]+$/i, "");
      const name = normalizeCardName(working);
      if (name && /[\p{L}\p{N}]/u.test(name)) entries.push({ name, quantity, board: entryBoard, raw });
      else issues.push({ lineNumber: index + 1, raw });
    });
  }
  const merged = new Map<string, DeckEntry>();
  for (const entry of entries) {
    const key = `${entry.board}:${entry.name.toLocaleLowerCase()}`;
    const current = merged.get(key);
    if (current) current.quantity = Math.min(999, current.quantity + entry.quantity);
    else merged.set(key, { ...entry });
  }
  const cards = [...merged.values()];
  return { cards, deckName, format, formatLabel: FORMAT_LABELS[format], issues, totalCards: cards.reduce((total, card) => total + card.quantity, 0) };
}
