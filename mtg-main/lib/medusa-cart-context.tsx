'use client';

/**
 * medusa-cart-context.tsx
 *
 * React context that holds the Medusa cart ID (persisted in localStorage)
 * and exposes cart mutation helpers to all shop pages.
 *
 * Wrap the shop route group layout in <CartProvider> so cart state
 * is isolated from the rest of the app.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { getMedusaClient, formatPrice } from '@/lib/medusa-client';

// ── Types ─────────────────────────────────────────────────────────────────────

export interface CartLineItem {
  id: string;
  title: string;
  description?: string | null;
  thumbnail?: string | null;
  quantity: number;
  unit_price: number;
  variant_id: string | null;
  variant?: {
    id: string;
    title: string;
    product?: { handle?: string | null } | null;
  } | null;
}

export interface Cart {
  id: string;
  items: CartLineItem[];
  total: number;
  subtotal: number;
  tax_total: number;
  shipping_total: number;
  currency_code: string;
  region_id?: string | null;
}

interface CartContextValue {
  cart: Cart | null;
  cartId: string | null;
  isLoading: boolean;
  /** Total number of items in the cart (sum of quantities). */
  itemCount: number;
  addItem: (variantId: string, quantity?: number) => Promise<void>;
  updateItem: (lineItemId: string, quantity: number) => Promise<void>;
  removeItem: (lineItemId: string) => Promise<void>;
  clearCart: () => void;
  /** Formatted total string, e.g. "$24.99" */
  formattedTotal: string;
}

// ── Context ───────────────────────────────────────────────────────────────────

const CartContext = createContext<CartContextValue | null>(null);

const CART_ID_KEY = 'mtgcuberec_shop_cart_id';

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<Cart | null>(null);
  const [cartId, setCartId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const initialised = useRef(false);

  // ── Persist cart ID ────────────────────────────────────────────────────────
  const persistCartId = useCallback((id: string) => {
    setCartId(id);
    try {
      localStorage.setItem(CART_ID_KEY, id);
    } catch {
      // localStorage unavailable (SSR / incognito) — in-memory only
    }
  }, []);

  const clearCart = useCallback(() => {
    setCart(null);
    setCartId(null);
    try {
      localStorage.removeItem(CART_ID_KEY);
    } catch {
      // noop
    }
  }, []);

  // ── Load or create cart on mount ───────────────────────────────────────────
  useEffect(() => {
    if (initialised.current) return;
    initialised.current = true;

    const stored = (() => {
      try {
        return localStorage.getItem(CART_ID_KEY);
      } catch {
        return null;
      }
    })();

    const client = getMedusaClient();

    const init = async () => {
      if (stored) {
        try {
          const { cart: existing } = await client.store.cart.retrieve(stored);
          setCart(existing as unknown as Cart);
          setCartId(stored);
          return;
        } catch {
          // Cart no longer valid — create a fresh one below
          try { localStorage.removeItem(CART_ID_KEY); } catch { /* noop */ }
        }
      }

      try {
        const { cart: fresh } = await client.store.cart.create({});
        setCart(fresh as unknown as Cart);
        persistCartId(fresh.id);
      } catch {
        // Backend unreachable — cart stays null; pages gracefully degrade
      }
    };

    void init();
  }, [persistCartId]);

  // ── Mutations ──────────────────────────────────────────────────────────────
  const addItem = useCallback(
    async (variantId: string, quantity = 1) => {
      if (!cartId) return;
      setIsLoading(true);
      try {
        const client = getMedusaClient();
        const { cart: updated } = await client.store.cart.createLineItem(cartId, {
          variant_id: variantId,
          quantity,
        });
        setCart(updated as unknown as Cart);
      } finally {
        setIsLoading(false);
      }
    },
    [cartId]
  );

  const updateItem = useCallback(
    async (lineItemId: string, quantity: number) => {
      if (!cartId) return;
      setIsLoading(true);
      try {
        const client = getMedusaClient();
        const { cart: updated } = await client.store.cart.updateLineItem(cartId, lineItemId, {
          quantity,
        });
        setCart(updated as unknown as Cart);
      } finally {
        setIsLoading(false);
      }
    },
    [cartId]
  );

  const removeItem = useCallback(
    async (lineItemId: string) => {
      if (!cartId) return;
      setIsLoading(true);
      try {
        const client = getMedusaClient();
        const { cart: updated } = await client.store.cart.deleteLineItem(cartId, lineItemId);
        setCart(updated as unknown as Cart);
      } finally {
        setIsLoading(false);
      }
    },
    [cartId]
  );

  // ── Derived values ─────────────────────────────────────────────────────────
  const itemCount = cart?.items.reduce((s, i) => s + i.quantity, 0) ?? 0;
  const formattedTotal = cart
    ? formatPrice(cart.total, cart.currency_code)
    : formatPrice(0);

  return (
    <CartContext.Provider
      value={{ cart, cartId, isLoading, itemCount, addItem, updateItem, removeItem, clearCart, formattedTotal }}
    >
      {children}
    </CartContext.Provider>
  );
}

/** Access the Medusa cart context. Must be used inside <CartProvider>. */
export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used inside <CartProvider>');
  }
  return ctx;
}
