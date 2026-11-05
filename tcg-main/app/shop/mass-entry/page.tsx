import { ShopMassEntryPage } from "@/components/shop-mass-entry-page";
import { getGame } from "@/lib/site-data";

export const metadata = { title: "Magic Mass Entry" };

export default function MassEntryRoute() {
  return <ShopMassEntryPage game={getGame("magic-the-gathering")!} />;
}
