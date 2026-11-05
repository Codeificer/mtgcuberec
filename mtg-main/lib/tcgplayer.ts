import {
  tcgPlayerCardUrl as buildCardUrl,
  tcgPlayerMassEntryPayload,
  tcgPlayerMassEntryUrl as buildMassEntryUrl,
} from '@repo/commerce-links';

const affiliateOptions = {
  partner: process.env.NEXT_PUBLIC_TCGPLAYER_AFFILIATE_ID ?? '',
  source: 'mtgcuberec',
  campaign: 'mtgcuberec',
};

export function tcgPlayerCardUrl(cardName: string): string {
  return buildCardUrl(cardName, affiliateOptions);
}

export function tcgPlayerMassEntryUrl(
  cards: Array<{ name: string; quantity?: number }>
): string {
  return buildMassEntryUrl(cards, affiliateOptions);
}

export { tcgPlayerMassEntryPayload };
