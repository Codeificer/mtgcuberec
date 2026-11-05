export type DeckImportFormat =
  | "arena"
  | "cubecobra-csv"
  | "forge"
  | "mtgo"
  | "plain"
  | "xmage";

export type ImportedDeckCard = {
  name: string;
  quantity: number;
  board: "mainboard" | "sideboard";
  raw: string;
};

export type DeckImportResult = {
  cards: ImportedDeckCard[];
  deckName?: string;
  format: DeckImportFormat;
  formatLabel: string;
  issues: Array<{ lineNumber: number; raw: string }>;
  totalCards: number;
};

export function detectDeckFormat(text: string): DeckImportFormat;
export function parseDeckList(text: string): DeckImportResult;
