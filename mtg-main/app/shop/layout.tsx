import type { Metadata } from 'next';
import { CartProvider } from '@/lib/medusa-cart-context';
import { ShopHeader } from '@/components/shop/shop-header';

export const metadata: Metadata = {
  title: 'MTGCubeRec Shop — Cube Accessories & Merchandise',
  description:
    'Official MTGCubeRec store for cube deck boxes, sleeves, draft accessories, and merchandise.',
};

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <CartProvider>
      <div className="min-h-screen flex flex-col">
        <ShopHeader />
        <main className="flex-1">{children}</main>
        <footer className="border-t py-8 mt-16">
          <div className="container max-w-cr-content text-center text-sm text-muted-foreground space-y-1">
            <p>Powered by <strong>Medusa</strong> — open-source commerce infrastructure.</p>
            <p>Prices in USD. Shipping calculated at checkout.</p>
          </div>
        </footer>
      </div>
    </CartProvider>
  );
}
