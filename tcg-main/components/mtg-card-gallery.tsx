import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { gameToolPath } from '@/lib/game-routes';
import { cards, getGame } from '@/lib/site-data';

export function MtgCardGallery() {
  const mtg = getGame('magic-the-gathering')!;
  const mtgCards = cards.filter((card) => card.game === 'MTG' && card.image);

  return (
    <section className="content-section content-section--tint mtg-gallery-section">
      <div className="shell">
        <div className="section-heading">
          <div><p className="eyebrow">Real cards, clearer context</p><h2>Popular MTG building blocks</h2></div>
          <Link href={gameToolPath(mtg, 'cards')}>Search MTG cards <ArrowRight /></Link>
        </div>
        <div className="mtg-card-gallery">
          {mtgCards.map((card) => (
            <Link href={`${gameToolPath(mtg, 'cards')}?q=${encodeURIComponent(card.name)}`} className="mtg-card-feature" key={card.name}>
              <div className="mtg-card-feature__image">
                <Image src={card.image!} alt={card.imageAlt ?? card.name} fill sizes="(max-width: 560px) 44vw, 220px" />
              </div>
              <div><p className="eyebrow">{card.role}</p><h3>{card.name}</h3><small>{card.imageCredit}</small></div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
