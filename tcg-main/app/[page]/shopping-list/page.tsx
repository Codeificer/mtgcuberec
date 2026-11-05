import { notFound } from "next/navigation";
import { ShoppingListPage } from "@/components/shopping-list-page";
import { getGame } from "@/lib/site-data";

export function generateMetadata({ params }: { params: { page: string } }) {
  const game = getGame(params.page);
  return { title: game ? `${game.name} Shopping List` : "Shopping List" };
}

export default function GameShoppingListRoute({ params }: { params: { page: string } }) {
  const game = getGame(params.page);
  if (!game) notFound();
  return <ShoppingListPage game={game} />;
}
