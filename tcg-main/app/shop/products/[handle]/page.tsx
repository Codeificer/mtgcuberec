import type { Metadata } from "next";
import { GearDetail } from "@/components/gear-detail";

export const metadata: Metadata = { title: "Shop product" };
export const dynamic = "force-dynamic";

export default function ShopProductPage({ params }: { params: { handle: string } }) {
  return <GearDetail handle={params.handle} />;
}
