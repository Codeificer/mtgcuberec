import type { Metadata } from "next";
import MarketplaceAccountHub from "@/components/marketplace-account-hub";

export const metadata: Metadata = {
  title: "My Marketplace",
  description:
    "Manage TCGRec watchlists, alerts, seller follows, printing preferences, rewards, trade-ins, buylists, and bundles.",
};
export const dynamic = "force-dynamic";

export default function MarketplacePage() {
  return <MarketplaceAccountHub />;
}
