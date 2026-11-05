'use client';

import { useState } from 'react';
import { ShoppingCart, Loader2, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useCart } from '@/lib/medusa-cart-context';
import { formatPrice } from '@/lib/medusa-client';
import { useToast } from '@/hooks/use-toast';

interface Variant {
  id: string;
  title: string;
  prices?: { amount: number; currency_code: string }[];
}

interface AddToCartSectionProps {
  variants: Variant[];
  currencyCode?: string;
}

/**
 * AddToCartSection — client component that renders the variant selector,
 * quantity picker, and "Add to Cart" button for a product detail page.
 */
export function AddToCartSection({ variants, currencyCode = 'usd' }: AddToCartSectionProps) {
  const { addItem, isLoading } = useCart();
  const { toast } = useToast();
  const [selectedVariantId, setSelectedVariantId] = useState<string>(variants[0]?.id ?? '');
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);

  const selectedVariant = variants.find((v) => v.id === selectedVariantId) ?? variants[0];
  const variantPrice = selectedVariant?.prices?.[0];

  const handleAddToCart = async () => {
    if (!selectedVariantId) return;
    try {
      await addItem(selectedVariantId, quantity);
      toast({ title: 'Added to cart!', description: selectedVariant?.title });
      setJustAdded(true);
      setTimeout(() => setJustAdded(false), 2000);
    } catch {
      toast({ title: 'Error', description: 'Could not add to cart.', variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-5">
      {/* Variant selector — only shown when >1 variant */}
      {variants.length > 1 && (
        <div className="space-y-2">
          <Label htmlFor="variant-select">Option</Label>
          <Select
            value={selectedVariantId}
            onValueChange={setSelectedVariantId}
          >
            <SelectTrigger id="variant-select" className="w-full max-w-xs">
              <SelectValue placeholder="Select an option" />
            </SelectTrigger>
            <SelectContent>
              {variants.map((v) => (
                <SelectItem key={v.id} value={v.id}>
                  {v.title}
                  {v.prices?.[0]?.amount != null && (
                    <span className="ml-2 text-muted-foreground">
                      — {formatPrice(v.prices[0].amount, v.prices[0].currency_code ?? currencyCode)}
                    </span>
                  )}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Quantity selector */}
      <div className="space-y-2">
        <Label htmlFor="quantity-select">Quantity</Label>
        <Select
          value={String(quantity)}
          onValueChange={(v) => setQuantity(Number(v))}
        >
          <SelectTrigger id="quantity-select" className="w-24">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
              <SelectItem key={n} value={String(n)}>
                {n}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Price display for selected variant */}
      {variantPrice && (
        <p className="text-xl font-semibold text-primary">
          {formatPrice(variantPrice.amount * quantity, variantPrice.currency_code ?? currencyCode)}
        </p>
      )}

      {/* Add to cart button */}
      <Button
        size="lg"
        className="w-full max-w-xs gap-2"
        onClick={handleAddToCart}
        disabled={isLoading || !selectedVariantId || justAdded}
      >
        {isLoading ? (
          <><Loader2 className="h-4 w-4 animate-spin" />Adding…</>
        ) : justAdded ? (
          <><Check className="h-4 w-4" />Added!</>
        ) : (
          <><ShoppingCart className="h-4 w-4" />Add to Cart</>
        )}
      </Button>
    </div>
  );
}
