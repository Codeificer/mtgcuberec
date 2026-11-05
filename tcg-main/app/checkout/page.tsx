import type { Metadata } from "next";
import { CheckoutPage } from "@/components/shop-pages";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };
export const dynamic = "force-dynamic";

export default function CheckoutRoute({ searchParams }: { searchParams: { group?: string } }) {
  return <CheckoutPage groupId={searchParams.group} />;
}
