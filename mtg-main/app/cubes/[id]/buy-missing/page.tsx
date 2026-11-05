'use client';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import { trpc } from '@/lib/trpc/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ExternalLink, ShoppingCart, Package } from 'lucide-react';


function usd(v: number | null) {
  if (v == null) return '—';
  return `$${v.toFixed(2)}`;
}

export default function BuyMissingPage() {
  const { id } = useParams<{ id: string }>();

  const { data, isLoading, error } = trpc.shopping.buyMissing.useQuery({ cubeId: id });
  const { data: cost } = trpc.shopping.buildCost.useQuery({ cubeId: id });

  if (error?.data?.code === 'UNAUTHORIZED') {
    return (
      <div className="container max-w-3xl py-16 text-center space-y-4">
        <ShoppingCart className="mx-auto h-10 w-10 text-muted-foreground" />
        <p className="text-muted-foreground">Sign in to generate your personal shopping list.</p>
        <Button asChild><Link href="/auth/signin">Sign in</Link></Button>
      </div>
    );
  }

  const items = data?.items ?? [];
  const hasItems = items.length > 0;

  return (
    <div className="container max-w-4xl py-8 space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Buy Missing Cards</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            Cards in this cube that aren&apos;t in your collection yet.
          </p>
        </div>
        {hasItems && data?.massEntryUrl && (
          <Button asChild className="shrink-0">
            <a href={data.massEntryUrl} target="_blank" rel="noopener noreferrer">
              <ShoppingCart className="mr-2 h-4 w-4" />
              Buy All on TCGPlayer
            </a>
          </Button>
        )}
      </div>

      {/* Summary stats */}
      {(data || cost) && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Missing Cards', value: data?.missingCount ?? '—' },
            { label: 'Estimated Cost', value: data?.totalCost != null ? `$${data.totalCost.toFixed(2)}` : '—' },
            { label: 'Cube Total', value: cost?.totalCards ?? '—' },
            { label: 'Avg Per Card', value: data && data.missingCount > 0 ? `$${(data.totalCost / data.missingCount).toFixed(2)}` : '—' },
          ].map(({ label, value }) => (
            <Card key={label}>
              <CardContent className="pt-4 pb-4 text-center">
                <p className="text-2xl font-bold">{value}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {isLoading ? (
        <div className="space-y-2">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</div>
      ) : !hasItems ? (
        <div className="text-center py-16 space-y-2">
          <Package className="mx-auto h-10 w-10 text-muted-foreground" />
          <p className="text-muted-foreground">
            {data?.missingCount === 0
              ? 'You own every card in this cube! 🎉'
              : 'Add cards to your collection to see what\'s missing.'}
          </p>
          <Button variant="outline" asChild>
            <Link href="/profile/collection">Manage Collection</Link>
          </Button>
        </div>
      ) : (
        <Card>
          <CardContent className="p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="p-3">Card</th>
                  <th className="p-3 text-right">Price</th>
                  <th className="p-3 text-right">Buy</th>
                </tr>
              </thead>
              <tbody>
                {items.map((c: any) => (
                  <tr key={c.scryfallId} className="border-b last:border-0 hover:bg-muted/40">
                    <td className="p-3 font-medium">{c.name}</td>
                    <td className="p-3 text-right">{usd(c.price)}</td>
                    <td className="p-3 text-right">
                      <a
                        href={c.buyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
                      >
                        TCGPlayer <ExternalLink className="h-3 w-3" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
