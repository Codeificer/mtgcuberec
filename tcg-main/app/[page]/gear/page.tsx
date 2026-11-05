import { notFound, permanentRedirect } from "next/navigation";
import { getGame } from "@/lib/site-data";

export default function LegacyGameGearPage({ params }: { params: { page: string } }) {
  const game = getGame(params.page);
  if (!game) notFound();
  permanentRedirect(`/${game.slug}/shop?category=accessories`);
}
