import type { ShoppingListItem } from "@repo/commerce-links";

export const SHOPPING_LIST_STORAGE_KEY: string;
export function readShoppingList(storage?: Storage | null): ShoppingListItem[];
export function persistShoppingList(items: ShoppingListItem[], storage?: Storage | null): ShoppingListItem[];
export function clearShoppingList(storage?: Storage | null): void;
