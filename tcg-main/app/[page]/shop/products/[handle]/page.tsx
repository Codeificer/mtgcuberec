import { notFound } from "next/navigation";
import { GearDetail } from "@/components/gear-detail";
import { getGame } from "@/lib/site-data";

export const dynamic = "force-dynamic";

export default function ContextShopProductPage({ params }: { params: { page: string; handle: string } }) {
  const game = getGame(params.page);
  if (!game) notFound();
  return <GearDetail handle={params.handle} game={game} />;
}
