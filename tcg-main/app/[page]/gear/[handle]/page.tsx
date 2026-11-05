import { notFound, permanentRedirect } from "next/navigation";
import { getGame } from "@/lib/site-data";

export default function GameGearProductPage({
  params,
}: {
  params: { page: string; handle: string };
}) {
  const game = getGame(params.page);
  if (!game) notFound();
  permanentRedirect(`/${game.slug}/shop/products/${encodeURIComponent(params.handle)}`);
}
