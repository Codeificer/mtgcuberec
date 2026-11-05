import { Suspense } from 'react';
import { Package, ShoppingCart, Truck, Shield } from 'lucide-react';
import { listProducts, formatPrice } from '@/lib/medusa-client';
import { ProductCard } from '@/components/shop/product-card';
import { Skeleton } from '@/components/ui/skeleton';

// ── Server Component — data fetched at request time ───────────────────────────

async function ProductGrid() {
  let products: Awaited<ReturnType<typeof listProducts>>['products'] = [];
  let count = 0;

  try {
    const result = await listProducts({ limit: 24 });
    products = result.products;
    count = result.count;
  } catch {
    // Medusa backend unreachable — show empty state gracefully
  }

  if (products.length === 0) {
    return (
      <div className="text-center py-20 text-muted-foreground">
        <ShoppingCart className="h-12 w-12 mx-auto mb-4 opacity-30" />
        <p className="text-lg font-medium">No products yet</p>
        <p className="text-sm mt-1">Check back soon or make sure the Medusa backend is running.</p>
      </div>
    );
  }

  return (
    <>
      <p className="text-sm text-muted-foreground mb-6">{count} product{count !== 1 ? 's' : ''}</p>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {products.map((product) => {
          // Find the lowest price across all variants
          const prices = product.variants
            ?.flatMap((v: any) => v.calculated_price?.calculated_amount ?? v.prices ?? [])
            ?? [];
          const lowestPriceObj = prices.reduce(
            (min: any, p: any) => {
              const amt = typeof p === 'number' ? p : p.amount ?? p.calculated_amount ?? 0;
              return amt < (min.amount ?? Infinity) ? { amount: amt, currency: p.currency_code ?? 'usd' } : min;
            },
            { amount: null as number | null, currency: 'usd' }
          );

          const variants = product.variants ?? [];
          const firstVariant = variants[0] as any;
          const defaultVariantId =
            variants.length === 1 && firstVariant?.id ? firstVariant.id : undefined;

          // Price: try calculated_price first (v2 API), fallback to first variant prices array
          let priceAmount = 0;
          let priceCurrency = 'usd';
          if (lowestPriceObj.amount !== null) {
            priceAmount = lowestPriceObj.amount;
            priceCurrency = lowestPriceObj.currency;
          } else if (firstVariant?.prices?.[0]?.amount != null) {
            priceAmount = firstVariant.prices[0].amount;
            priceCurrency = firstVariant.prices[0].currency_code ?? 'usd';
          }

          return (
            <ProductCard
              key={product.id}
              handle={product.handle ?? product.id}
              title={product.title ?? ''}
              thumbnail={(product as any).thumbnail ?? null}
              priceAmount={priceAmount}
              currencyCode={priceCurrency}
              defaultVariantId={defaultVariantId}
              multipleVariants={variants.length > 1}
            />
          );
        })}
      </div>
    </>
  );
}

function ProductGridSkeleton() {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="space-y-3">
          <Skeleton className="aspect-square w-full rounded-lg" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-9 w-full" />
        </div>
      ))}
    </div>
  );
}

// ── Perks bar ─────────────────────────────────────────────────────────────────

const perks = [
  { icon: Truck, label: 'Free shipping', sub: 'on orders over $50' },
  { icon: Shield, label: 'Secure checkout', sub: 'powered by Stripe' },
  { icon: Package, label: 'Quality goods', sub: 'cube-specific accessories' },
];

// ── Page ──────────────────────────────────────────────────────────────────────

export default function ShopPage() {
  return (
    <div className="container max-w-cr-content py-10 space-y-12">
      {/* Hero */}
      <section className="space-y-3">
        <h1 className="text-4xl font-bold tracking-tight">MTGCubeRec Shop</h1>
        <p className="text-muted-foreground max-w-xl">
          Official accessories, merchandise, and cube essentials — handpicked for cube enthusiasts.
        </p>
      </section>

      {/* Perks */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {perks.map(({ icon: Icon, label, sub }) => (
          <div
            key={label}
            className="flex items-center gap-3 p-4 rounded-lg border bg-cr-surface"
          >
            <Icon className="h-5 w-5 text-primary shrink-0" />
            <div>
              <p className="text-sm font-medium">{label}</p>
              <p className="text-xs text-muted-foreground">{sub}</p>
            </div>
          </div>
        ))}
      </section>

      {/* Product grid */}
      <section>
        <h2 className="text-2xl font-semibold mb-6">All Products</h2>
        <Suspense fallback={<ProductGridSkeleton />}>
          <ProductGrid />
        </Suspense>
      </section>
    </div>
  );
}
