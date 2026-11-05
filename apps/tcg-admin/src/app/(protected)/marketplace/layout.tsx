import { MarketplaceNav } from "@/components/marketplace-nav";

export default function MarketplaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <MarketplaceNav />
      {children}
    </>
  );
}
