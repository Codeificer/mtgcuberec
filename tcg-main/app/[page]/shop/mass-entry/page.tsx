import { notFound } from "next/navigation";
import { ShopMassEntryPage } from "@/components/shop-mass-entry-page";
import { getGame } from "@/lib/site-data";

export function generateMetadata({ params }: { params: { page: string } }) {
  const game = getGame(params.page);
  return { title: game ? `${game.name} Mass Entry` : "Mass Entry" };
}

export default function GameMassEntryRoute({
  params,
}: {
  params: { page: string };
}) {
  const game = getGame(params.page);
  if (!game || game.slug !== "magic-the-gathering") notFound();
  return <ShopMassEntryPage game={game} />;
}
