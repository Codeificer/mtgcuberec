import { normalizeShoppingItems } from "@repo/commerce-links";

export const SHOPPING_LIST_STORAGE_KEY = "tcgrec:shopping-list:v1";

function targetStorage(storage) {
  return storage ?? (typeof window !== "undefined" ? window.localStorage : null);
}

export function readShoppingList(storage) {
  const target = targetStorage(storage);
  if (!target) return [];
  try {
    const stored = target.getItem(SHOPPING_LIST_STORAGE_KEY);
    return stored ? normalizeShoppingItems(JSON.parse(stored)) : [];
  } catch {
    return [];
  }
}

export function persistShoppingList(items, storage) {
  const normalized = normalizeShoppingItems(items);
  try {
    targetStorage(storage)?.setItem(SHOPPING_LIST_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // The in-memory list remains available when browser storage is blocked.
  }
  return normalized;
}

export function clearShoppingList(storage) {
  try {
    targetStorage(storage)?.removeItem(SHOPPING_LIST_STORAGE_KEY);
  } catch {
    // Nothing else is required when storage is unavailable.
  }
}
