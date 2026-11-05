import { RecommendationDemo } from '@/components/recommendation-demo';
import { searchCards } from '@/lib/card-search-client';
import { listPublicOffers } from '@/lib/marketplace-public';
export const metadata = { title: 'Recommendations' };
export default async function RecommendationsPage() {
  const catalog = await searchCards({ q: 'Swords to Plowshares', pageSize: 3 });
  const resolved = await Promise.all(catalog.items.slice(0, 3).map((card) => listPublicOffers({ game: 'magic-the-gathering', printingId: card.scryfallId, sort: 'landed', limit: 1 })));
  const offers = resolved.flatMap((result) => result.offers.slice(0, 1));
  return <><section className="page-hero"><div className="shell"><p className="eyebrow eyebrow--mint">Role-aware upgrades</p><h1>Improve the deck. Keep its identity.</h1><p>Set a goal, describe the list, and preview clear recommendations with the reason behind every change.</p></div></section><section className="content-section content-section--tint"><div className="shell"><RecommendationDemo offers={offers} /></div></section></>;
}
