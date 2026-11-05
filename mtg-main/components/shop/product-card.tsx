'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { ShoppingCart, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useCart } from '@/lib/medusa-cart-context';
import { formatPrice } from '@/lib/medusa-client';
import { useToast } from '@/hooks/use-toast';

interface ProductCardProps {
  handle: string;
  title: string;
  thumbnail?: string | null;
  priceAmount: number;
  currencyCode?: string;
  /** If set, shown as a badge (e.g. "New", "Sale") */
  badge?: string;
  /** Preselected variant ID to add to cart. If the product has multiple variants
   *  the user is directed to the product page instead. */
  defaultVariantId?: string;
  multipleVariants?: boolean;
}

/**
 * ProductCard — reusable grid/listing card for a Medusa product.
 * Shows thumbnail, title, price, and an "Add to Cart" or "View Options" CTA.
 */
export function ProductCard({
  handle,
  title,
  thumbnail,
  priceAmount,
  currencyCode = 'usd',
  badge,
  defaultVariantId,
  multipleVariants = false,
}: ProductCardProps) {
  const { addItem } = useCart();
  const { toast } = useToast();
  const [adding, setAdding] = useState(false);

  const handleAddToCart = async () => {
    if (!defaultVariantId) return;
    setAdding(true);
    try {
      await addItem(defaultVariantId, 1);
      toast({ title: 'Added to cart', description: title });
    } catch {
      toast({ title: 'Error', description: 'Could not add to cart. Try again.', variant: 'destructive' });
    } finally {
      setAdding(false);
    }
  };

  return (
    <Card className="group flex flex-col overflow-hidden hover:shadow-cr-card-hover transition-shadow">
      {/* Thumbnail */}
      <Link href={`/shop/${handle}`} tabIndex={-1} aria-hidden="true">
        <div className="aspect-square bg-muted overflow-hidden relative">
          {thumbnail ? (
            <Image
              src={thumbnail}
              alt={title}
              fill
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
              className="object-cover group-hover:scale-105 transition-transform duration-300"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-muted-foreground">
              <ShoppingCart className="h-12 w-12 opacity-20" />
            </div>
          )}
          {badge && (
            <Badge className="absolute top-2 left-2 text-xs" variant="secondary">
              {badge}
            </Badge>
          )}
        </div>
      </Link>

      <CardContent className="flex-1 pt-4 pb-2 px-4">
        <Link href={`/shop/${handle}`} className="font-medium leading-snug hover:underline line-clamp-2">
          {title}
        </Link>
        <p className="text-primary font-semibold mt-1">
          {formatPrice(priceAmount, currencyCode)}
        </p>
      </CardContent>

      <CardFooter className="px-4 pb-4">
        {multipleVariants ? (
          <Button asChild variant="outline" size="sm" className="w-full">
            <Link href={`/shop/${handle}`}>View Options</Link>
          </Button>
        ) : (
          <Button
            size="sm"
            className="w-full gap-2"
            onClick={handleAddToCart}
            disabled={adding || !defaultVariantId}
          >
            {adding ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShoppingCart className="h-3.5 w-3.5" />}
            {adding ? 'Adding…' : 'Add to Cart'}
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
