/**
 * TCGPlayer Affiliate Program helpers
 *
 * Docs: https://docs.tcgplayer.com/docs/tcgplayer-affiliate-program
 *
 * The affiliate ID is exposed to the browser via NEXT_PUBLIC_TCGPLAYER_AFFILIATE_ID.
 * If the env var is absent, links are still generated but without an affiliate tag.
 */

const PARTNER = process.env.NEXT_PUBLIC_TCGPLAYER_AFFILIATE_ID ?? '';
const UTM_MEDIUM = 'affiliate';
const UTM_SOURCE = 'mtgcuberec';
const UTM_CAMPAIGN = 'mtgcuberec';

/**
 * Build a TCGPlayer search URL for a single card name.
 * Opens in TCGPlayer's Magic search with affiliate attribution.
 */
export function tcgPlayerCardUrl(cardName: string): string {
  const params = new URLSearchParams({
    q: cardName,
    utm_medium: UTM_MEDIUM,
    utm_source: UTM_SOURCE,
    utm_campaign: UTM_CAMPAIGN,
  });
  if (PARTNER) params.set('partner', PARTNER);
  return `https://www.tcgplayer.com/search/magic/product?${params.toString()}`;
}

/**
 * Build the TCGPlayer Mass Entry URL that pre-populates a shopping cart.
 *
 * TCGPlayer Mass Entry format:
 *   POST https://www.tcgplayer.com/massentry
 *   Body: TCGVars=<qty> <name>||<qty> <name>...
 *
 * Because we cannot POST from a plain anchor, we encode the card list as the
 * `c` query-string parameter that TCGPlayer Mass Entry also accepts for GET
 * requests (undocumented but widely used).  Each entry is `<qty> <name>`,
 * separated by `||`.
 *
 * Affiliate attribution is applied via `partner` + standard UTM params.
 */
export function tcgPlayerMassEntryUrl(cards: Array<{ name: string; quantity?: number }>): string {
  const entries = cards
    .filter((c) => c.name)
    .map((c) => `${c.quantity ?? 1} ${c.name}`)
    .join('||');

  const params = new URLSearchParams({
    c: entries,
    utm_medium: UTM_MEDIUM,
    utm_source: UTM_SOURCE,
    utm_campaign: UTM_CAMPAIGN,
  });
  if (PARTNER) params.set('partner', PARTNER);
  return `https://www.tcgplayer.com/massentry?${params.toString()}`;
}

/**
 * Build a TCGPlayer Mass Entry form payload (for use with a hidden form POST).
 * Returns the value for the `TCGVars` field.
 */
export function tcgPlayerMassEntryPayload(
  cards: Array<{ name: string; quantity?: number }>
): string {
  return cards
    .filter((c) => c.name)
    .map((c) => `${c.quantity ?? 1} ${c.name}`)
    .join('||');
}
