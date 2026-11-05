"use client";

import {
  addShoppingItem,
  removeShoppingItem,
  setShoppingItemCondition,
  setShoppingItemFinish,
  setShoppingItemQuantity,
  type ShoppingListFinish,
  type ShoppingListCondition,
  type ShoppingListItem,
} from "@repo/commerce-links";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  PRIVACY_EVENT,
  readPrivacyPreferences,
  type PrivacyPreferences,
} from "@/lib/privacy-preferences.mjs";
import {
  clearShoppingList,
  persistShoppingList,
  readShoppingList,
} from "@/lib/shopping-list-storage.mjs";

type ShoppingListContextValue = {
  items: ShoppingListItem[];
  ready: boolean;
  savesToDevice: boolean;
  itemCount: number;
  addItem: (item: ShoppingListItem) => void;
  setQuantity: (key: string, quantity: number) => void;
  setFinish: (key: string, finish: ShoppingListFinish) => void;
  setCondition: (key: string, condition: ShoppingListCondition) => void;
  removeItem: (key: string) => void;
  clearItems: (gameSlug?: string) => void;
};

const ShoppingListContext = createContext<ShoppingListContextValue | null>(null);

export function ShoppingListProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ShoppingListItem[]>([]);
  const [ready, setReady] = useState(false);
  const [savesToDevice, setSavesToDevice] = useState(true);

  useEffect(() => {
    const preferences = readPrivacyPreferences();
    setSavesToDevice(preferences.functional);
    setItems(preferences.functional ? readShoppingList() : []);
    setReady(true);

    const handlePrivacyChange = (event: Event) => {
      const next = (event as CustomEvent<PrivacyPreferences>).detail;
      setSavesToDevice(next.functional);
      if (!next.functional) {
        clearShoppingList();
        setItems([]);
      }
    };
    window.addEventListener(PRIVACY_EVENT, handlePrivacyChange);
    return () => window.removeEventListener(PRIVACY_EVENT, handlePrivacyChange);
  }, []);

  useEffect(() => {
    if (ready && savesToDevice) persistShoppingList(items);
  }, [items, ready, savesToDevice]);

  const value = useMemo<ShoppingListContextValue>(() => ({
    items,
    ready,
    savesToDevice,
    itemCount: items.reduce((total, item) => total + item.quantity, 0),
    addItem: (item) => setItems((current) => addShoppingItem(current, item)),
    setQuantity: (key, quantity) =>
      setItems((current) => setShoppingItemQuantity(current, key, quantity)),
    setFinish: (key, finish) =>
      setItems((current) => setShoppingItemFinish(current, key, finish)),
    setCondition: (key, condition) =>
      setItems((current) => setShoppingItemCondition(current, key, condition)),
    removeItem: (key) => setItems((current) => removeShoppingItem(current, key)),
    clearItems: (gameSlug) => setItems((current) => {
      if (!gameSlug) return [];
      return current.filter((item) => item.gameSlug !== gameSlug);
    }),
  }), [items, ready, savesToDevice]);

  return (
    <ShoppingListContext.Provider value={value}>
      {children}
    </ShoppingListContext.Provider>
  );
}

export function useShoppingList() {
  const context = useContext(ShoppingListContext);
  if (!context) throw new Error("useShoppingList must be used inside ShoppingListProvider");
  return context;
}
