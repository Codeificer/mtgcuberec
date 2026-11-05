import type { Metadata } from "next";
import { ConfirmationPage } from "@/components/shop-pages";

export const metadata: Metadata = { title: "Order confirmation", robots: { index: false } };
export const dynamic = "force-dynamic";

export default function ConfirmationRoute() {
  return <ConfirmationPage />;
}
