import { notFound, redirect } from 'next/navigation';
import { gameHref } from '@/lib/game-routes';
import { games, getGame } from '@/lib/site-data';

export function generateStaticParams() { return games.map((game) => ({ slug: game.slug })); }

export function generateMetadata({ params }: { params: { slug: string } }) {
  const game = getGame(params.slug);
  return { title: game?.name ?? 'Game' };
}

export default function GamePage({ params }: { params: { slug: string } }) {
  const game = getGame(params.slug);
  if (!game) notFound();
  redirect(gameHref(game));
}
