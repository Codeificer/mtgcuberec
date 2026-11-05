import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { GameArt } from '@/components/game-art';
import { games } from '@/lib/site-data';
import { gameHref } from '@/lib/game-routes';

export const metadata = { title: 'Games' };

export default function GamesPage() {
  return (
    <>
      <section className="page-hero"><div className="shell"><p className="eyebrow eyebrow--mint">Six games. One smarter toolkit.</p><h1>Choose your game.</h1><p>Jump into card discovery, deck building, recommendations, and market comparisons tailored to the way each game is played.</p></div></section>
      <section className="content-section content-section--tint"><div className="shell game-directory">
        {games.map((game) => (
          <Link className="game-directory__card" href={gameHref(game)} key={game.slug}>
            <GameArt game={game} compact />
            <div className="game-directory__body"><p className="eyebrow" style={{ color: game.accent }}>{game.eyebrow}</p><h2>{game.name}</h2><p>{game.description}</p><span>Open game hub <ArrowRight size={16} /></span></div>
          </Link>
        ))}
      </div></section>
    </>
  );
}
