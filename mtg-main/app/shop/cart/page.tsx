'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Trash2, ShoppingBag, Loader2, Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { useCart } from '@/lib/medusa-cart-context';
import { formatPrice } from '@/lib/medusa-client';

export default function CartPage() {
  const { cart, isLoading, itemCount, removeItem, updateItem, formattedTotal } = useCart();

  if (!cart || cart.items.length === 0) {
    return (
      <div className="container max-w-2xl py-20 text-center space-y-4">
        <ShoppingBag className="h-14 w-14 mx-auto text-muted-foreground opacity-40" />
        <h1 className="text-2xl font-semibold">Your cart is empty</h1>
        <p className="text-muted-foreground text-sm">
          Browse our products and add something you love.
        </p>
        <Button asChild>
          <Link href="/shop">Continue Shopping</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="container max-w-cr-content py-10">
      <h1 className="text-3xl font-bold mb-8">Your Cart</h1>

      <div className="grid gap-8 lg:grid-cols-3">
        {/* Line items */}
        <div className="lg:col-span-2 space-y-4">
          {cart.items.map((item) => {
            const thumbnail = item.thumbnail;
            const productHandle = item.variant?.product?.handle;
            const priceEach = formatPrice(item.unit_price, cart.currency_code);
            const priceTotal = formatPrice(item.unit_price * item.quantity, cart.currency_code);

            return (
              <div key={item.id} className="flex gap-4 py-4 border-b last:border-b-0">
                {/* Thumbnail */}
                <div className="relative h-20 w-20 shrink-0 rounded-md overflow-hidden bg-muted">
                  {thumbnail ? (
                    <Image src={thumbnail} alt={item.title} fill sizes="80px" className="object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <ShoppingBag className="h-6 w-6 text-muted-foreground opacity-40" />
                    </div>
                  )}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <Link
                    href={productHandle ? `/shop/${productHandle}` : '/shop'}
                    className="font-medium hover:underline line-clamp-1"
                  >
                    {item.title}
                  </Link>
                  {item.variant?.title && item.variant.title !== item.title && (
                    <p className="text-xs text-muted-foreground mt-0.5">{item.variant.title}</p>
                  )}
                  <p className="text-sm text-muted-foreground mt-1">{priceEach} each</p>

                  {/* Quantity controls */}
                  <div className="flex items-center gap-2 mt-3">
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-7 w-7"
                      disabled={isLoading || item.quantity <= 1}
                      onClick={() => updateItem(item.id, item.quantity - 1)}
                    >
                      <Minus className="h-3 w-3" />
                    </Button>
                    <span className="w-8 text-center text-sm font-medium">{item.quantity}</span>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-7 w-7"
                      disabled={isLoading}
                      onClick={() => updateItem(item.id, item.quantity + 1)}
                    >
                      <Plus className="h-3 w-3" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 ml-2 text-muted-foreground hover:text-destructive"
                      disabled={isLoading}
                      onClick={() => removeItem(item.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                {/* Line total */}
                <div className="text-sm font-semibold shrink-0">{priceTotal}</div>
              </div>
            );
          })}
        </div>

        {/* Order summary */}
        <div className="lg:col-span-1">
          <div className="rounded-xl border bg-cr-surface p-6 sticky top-20 space-y-4">
            <h2 className="text-lg font-semibold">Order Summary</h2>
            <Separator />

            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  Subtotal ({itemCount} item{itemCount !== 1 ? 's' : ''})
                </span>
                <span>{formatPrice(cart.subtotal, cart.currency_code)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Shipping</span>
                <span className="text-muted-foreground italic">calculated at checkout</span>
              </div>
              {cart.tax_total > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tax</span>
                  <span>{formatPrice(cart.tax_total, cart.currency_code)}</span>
                </div>
              )}
            </div>

            <Separator />

            <div className="flex justify-between font-semibold">
              <span>Total</span>
              <span>{formattedTotal}</span>
            </div>

            <Button asChild size="lg" className="w-full">
              <Link href="/shop/checkout">
                {isLoading ? (
                  <><Loader2 className="h-4 w-4 animate-spin mr-2" />Processing…</>
                ) : (
                  'Proceed to Checkout'
                )}
              </Link>
            </Button>

            <Button asChild variant="ghost" className="w-full text-muted-foreground" size="sm">
              <Link href="/shop">Continue Shopping</Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
