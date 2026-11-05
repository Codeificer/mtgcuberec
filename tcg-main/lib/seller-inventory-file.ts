import { parseCsvFields } from "@repo/mtg-deck-import";

export type SellerFileImportRow = {
  key: string;
  source: "MANUAL";
  sourceReference: string;
  sourceItemReference: string;
  scryfallId: string;
  cardName: string;
  setCode?: string | null;
  quantity: number;
  finish?: string | null;
  condition?: string | null;
};

function headerKey(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}

export function parseSellerInventoryCsv(text: string, fileName = "inventory.csv") {
  const lines = text.split(/\r?\n/).filter((line) => line.trim());
  const headers = parseCsvFields(lines[0] ?? "").map(headerKey);
  const index = (...names: string[]) => names.map((name) => headers.indexOf(name)).find((value) => value >= 0) ?? -1;
  const idIndex = index("scryfall_id", "scryfallid", "printing_id");
  const nameIndex = index("card_name", "name");
  const setIndex = index("set_code", "set");
  const quantityIndex = index("quantity", "count");
  const finishIndex = index("finish", "foil");
  const conditionIndex = index("condition");
  if (idIndex < 0 || nameIndex < 0) return { rows: [] as SellerFileImportRow[], issues: ["CSV must include scryfall_id and card_name columns."] };

  const rows: SellerFileImportRow[] = [];
  const issues: string[] = [];
  for (const [offset, line] of lines.slice(1, 101).entries()) {
    const fields = parseCsvFields(line);
    const scryfallId = String(fields[idIndex] ?? "").trim().toLowerCase();
    const cardName = String(fields[nameIndex] ?? "").trim();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(scryfallId) || !cardName) {
      issues.push(`Row ${offset + 2} needs a valid Scryfall ID and card name.`);
      continue;
    }
    const quantity = Math.min(999, Math.max(1, Number.parseInt(fields[quantityIndex] ?? "1", 10) || 1));
    const finishValue = String(fields[finishIndex] ?? "").toLowerCase();
    const conditionValue = String(fields[conditionIndex] ?? "").toLowerCase().replace(/[ -]+/g, "_");
    const condition = ({ nm: "NEAR_MINT", near_mint: "NEAR_MINT", lp: "LIGHTLY_PLAYED", lightly_played: "LIGHTLY_PLAYED", mp: "MODERATELY_PLAYED", moderately_played: "MODERATELY_PLAYED", hp: "HEAVILY_PLAYED", heavily_played: "HEAVILY_PLAYED", damaged: "DAMAGED" } as Record<string, string>)[conditionValue] ?? "NEAR_MINT";
    rows.push({
      key: `file:${offset + 2}:${scryfallId}`,
      source: "MANUAL",
      sourceReference: `csv:${fileName.slice(0, 120)}`,
      sourceItemReference: `row-${offset + 2}`,
      scryfallId,
      cardName,
      setCode: String(fields[setIndex] ?? "unknown").trim().toLowerCase() || "unknown",
      quantity,
      finish: finishValue.includes("etched") ? "ETCHED" : finishValue.includes("foil") || finishValue === "true" ? "FOIL" : "NONFOIL",
      condition,
    });
  }
  if (lines.length > 101) issues.push("Only the first 100 inventory rows were loaded.");
  return { rows, issues };
}
