import type { Metadata } from "next";
import { ShoppingListPage } from "@/components/shopping-list-page";

export const metadata: Metadata = {
  title: "Shopping List",
  description: "Organize card printings, quantities, estimates, and seller links before you buy.",
};

export default function ShoppingListRoute() {
  return <ShoppingListPage />;
}
