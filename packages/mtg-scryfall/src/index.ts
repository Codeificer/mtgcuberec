export interface ScryfallCardRecord {
  id: string;
  oracle_id: string;
  illustration_id?: string;
  name: string;
  mana_cost?: string;
  cmc: number;
  colors: string[];
  color_identity: string[];
  type_line: string;
  oracle_text?: string;
  power?: string;
  toughness?: string;
  loyalty?: string;
  defense?: string;
  keywords: string[];
  legalities: Record<string, string>;
  released_at?: string;
  set: string;
  set_name: string;
  collector_number: string;
  rarity: string;
  prices?: Record<string, string | null>;
  multiverse_ids?: number[];
  image_uris?: { normal?: string; small?: string };
  card_faces?: Array<{
    oracle_text?: string;
    mana_cost?: string;
    image_uris?: { normal?: string; small?: string };
  }>;
}

export function resolveScryfallImages(card: ScryfallCardRecord): {
  normal: string | null;
  small: string | null;
} {
  const normal = card.image_uris?.normal ?? card.card_faces?.[0]?.image_uris?.normal ?? null;
  const small = card.image_uris?.small ?? card.card_faces?.[0]?.image_uris?.small ?? normal;
  return { normal, small };
}

export function scryfallGameplayHash(card: ScryfallCardRecord): string {
  const relevant = {
    mana_cost: card.mana_cost,
    cmc: card.cmc,
    colors: card.colors ?? [],
    color_identity: card.color_identity ?? [],
    type_line: card.type_line,
    oracle_text: card.oracle_text,
    power: card.power,
    toughness: card.toughness,
    loyalty: card.loyalty,
    defense: card.defense,
    keywords: card.keywords ?? [],
    legalities: card.legalities ?? {},
  };
  return Buffer.from(JSON.stringify(relevant)).toString("base64");
}
