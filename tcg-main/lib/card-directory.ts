import { cardPath, gameToolPath } from "@/lib/game-routes";
import { cards, games, type CardRecord, type Game } from "@/lib/site-data";

export function gameForCard(card: Pick<CardRecord, "game">): Game | undefined {
  const label = card.game.toLocaleLowerCase();
  return games.find(
    (game) =>
      game.shortName.toLocaleLowerCase() === label ||
      game.name.toLocaleLowerCase() === label,
  );
}

export function searchCuratedCards(query: string, game?: Game): CardRecord[] {
  const normalized = query.trim().replace(/\s+/g, " ").toLocaleLowerCase();
  return cards.filter((card) => {
    const cardGame = gameForCard(card);
    if (!cardGame || (game && cardGame.slug !== game.slug)) return false;
    if (!normalized) return true;
    return `${card.name} ${card.game} ${card.type} ${card.role}`
      .toLocaleLowerCase()
      .includes(normalized);
  });
}

export function curatedCardHref(card: CardRecord): string {
  const game = gameForCard(card);
  if (!game) return "/cards";
  if (game.slug === "magic-the-gathering") return cardPath(game, card.name);
  return `${gameToolPath(game, "cards")}?q=${encodeURIComponent(card.name)}`;
}
