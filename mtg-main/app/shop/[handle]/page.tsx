import { notFound } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { getProduct, formatPrice } from '@/lib/medusa-client';
import { AddToCartSection } from '@/components/shop/add-to-cart-section';
import { Badge } from '@/components/ui/badge';
import type { Metadata } from 'next';

// ── Metadata (dynamic per-product) ───────────────────────────────────────────

export async function generateMetadata({
  params,
}: {
  params: { handle: string };
}): Promise<Metadata> {
  const product = await getProduct(params.handle);
  if (!product) return {};
  return {
    title: `${product.title} — MTGCubeRec Shop`,
    description: (product as any).description ?? undefined,
  };
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default async function ProductPage({ params }: { params: { handle: string } }) {
  const product = await getProduct(params.handle);

  if (!product) {
    notFound();
  }

  const variants = (product.variants ?? []) as any[];
  const thumbnail = (product as any).thumbnail as string | null | undefined;
  const images = ((product as any).images ?? []) as { url: string }[];
  const description = (product as any).description as string | null | undefined;
  const subtitle = (product as any).subtitle as string | null | undefined;

  // Lowest variant price
  const firstVariant = variants[0];
  const priceAmount: number = firstVariant?.prices?.[0]?.amount ?? 0;
  const priceCurrency: string = firstVariant?.prices?.[0]?.currency_code ?? 'usd';

  return (
    <div className="container max-w-cr-content py-10">
      {/* Breadcrumb */}
      <nav className="mb-6">
        <Link
          href="/shop"
          className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ChevronLeft className="h-4 w-4" />
          Back to shop
        </Link>
      </nav>

      <div className="grid gap-12 lg:grid-cols-2">
        {/* Images */}
        <div className="space-y-4">
          <div className="aspect-square relative rounded-xl overflow-hidden bg-muted">
            {thumbnail ? (
              <Image
                src={thumbnail}
                alt={product.title ?? ''}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-muted-foreground text-sm">
                No image
              </div>
            )}
          </div>
          {/* Additional images row */}
          {images.length > 1 && (
            <div className="grid grid-cols-4 gap-2">
              {images.slice(0, 4).map((img, idx) => (
                <div
                  key={idx}
                  className="aspect-square relative rounded-md overflow-hidden bg-muted"
                >
                  <Image
                    src={img.url}
                    alt={`${product.title} image ${idx + 1}`}
                    fill
                    sizes="10vw"
                    className="object-cover"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Details */}
        <div className="space-y-6">
          {subtitle && (
            <Badge variant="secondary" className="text-xs">
              {subtitle}
            </Badge>
          )}
          <h1 className="text-3xl font-bold leading-tight">{product.title}</h1>

          {/* Price */}
          <div className="text-2xl font-semibold text-primary">
            {variants.length > 1 ? (
              <span>From {formatPrice(priceAmount, priceCurrency)}</span>
            ) : (
              <span>{formatPrice(priceAmount, priceCurrency)}</span>
            )}
          </div>

          {/* Description */}
          {description && (
            <p className="text-muted-foreground leading-relaxed">{description}</p>
          )}

          {/* Add to cart — client component with variant selector */}
          <AddToCartSection variants={variants} currencyCode={priceCurrency} />

          {/* Meta badges */}
          <div className="flex flex-wrap gap-2 text-xs text-muted-foreground pt-2 border-t">
            <span>Handle: <code>{product.handle}</code></span>
            <span>•</span>
            <span>{variants.length} variant{variants.length !== 1 ? 's' : ''}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
