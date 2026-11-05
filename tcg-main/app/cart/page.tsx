import type { Metadata } from "next";
import { CartPage } from "@/components/shop-pages";

export const metadata: Metadata = { title: "Cart", robots: { index: false } };
export const dynamic = "force-dynamic";

export default function CartRoute() {
  return <CartPage />;
}
