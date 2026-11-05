'use client';

import Link from 'next/link';
import { ShoppingCart, Package } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useCart } from '@/lib/medusa-cart-context';

/**
 * ShopHeader — persistent header shown on all /shop/* pages.
 * Renders the shop title, navigation links, and a live cart item count badge.
 */
export function ShopHeader() {
  const { itemCount, isLoading } = useCart();

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container max-w-cr-content flex h-14 items-center justify-between gap-4">
        {/* Brand */}
        <Link
          href="/shop"
          className="flex items-center gap-2 font-semibold text-foreground hover:text-primary transition-colors"
        >
          <Package className="h-5 w-5" />
          <span>MTGCubeRec Shop</span>
        </Link>

        {/* Nav links */}
        <nav className="hidden sm:flex items-center gap-4 text-sm text-muted-foreground">
          <Link href="/shop" className="hover:text-foreground transition-colors">
            All Products
          </Link>
          <Link href="/shop/orders" className="hover:text-foreground transition-colors">
            My Orders
          </Link>
        </nav>

        {/* Cart button */}
        <Button asChild variant="outline" size="sm" className="relative gap-2">
          <Link href="/shop/cart">
            <ShoppingCart className="h-4 w-4" />
            <span className="hidden sm:inline">Cart</span>
            {itemCount > 0 && !isLoading && (
              <Badge
                variant="destructive"
                className="absolute -top-2 -right-2 h-5 min-w-5 px-1 text-[10px] leading-none flex items-center justify-center"
              >
                {itemCount > 99 ? '99+' : itemCount}
              </Badge>
            )}
          </Link>
        </Button>
      </div>
    </header>
  );
}
