"use client";

import { useState } from "react";
import { Check, ListPlus } from "lucide-react";
import type { ShoppingListItem } from "@repo/commerce-links";
import { useShoppingList } from "@/components/shopping-list-provider";

export function AddToShoppingListButton({
  item,
  className = "button button--small",
}: {
  item: ShoppingListItem;
  className?: string;
}) {
  const { addItem, ready, savesToDevice } = useShoppingList();
  const [added, setAdded] = useState(false);

  return (
    <button
      className={className}
      type="button"
      disabled={!ready}
      title={savesToDevice ? "Save this printing to your shopping list" : "Add for this browser session only"}
      onClick={() => {
        addItem(item);
        setAdded(true);
        window.setTimeout(() => setAdded(false), 1800);
      }}
    >
      {added ? <Check size={16} aria-hidden="true" /> : <ListPlus size={16} aria-hidden="true" />}
      {added ? "Added" : "Add to list"}
    </button>
  );
}
