import Image from 'next/image';
import type { Game } from '@/lib/site-data';

export function GameArt({ game, compact = false }: { game: Game; compact?: boolean }) {
  return (
    <div
      className={`game-art game-art--${game.slug} ${game.image ? 'game-art--real' : ''} ${compact ? 'game-art--compact' : ''}`}
      style={{ '--game-accent': game.accent, '--game-dark': game.accentSoft } as React.CSSProperties}
    >
      {game.image && <Image className="game-art__image" src={game.image} alt={game.imageAlt ?? ''} fill sizes={compact ? '(max-width: 860px) 100vw, 33vw' : '(max-width: 560px) 76vw, 17vw'} />}
      <span className="game-art__orb" />
      <span className="game-art__symbol">{game.symbol}</span>
      <span className="game-art__card game-art__card--one" />
      <span className="game-art__card game-art__card--two" />
      <span className="game-art__spark game-art__spark--one" />
      <span className="game-art__spark game-art__spark--two" />
      {game.imageCredit && <small className="game-art__credit">{game.imageCredit}</small>}
    </div>
  );
}
