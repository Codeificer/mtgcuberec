'use client';

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { trpc } from '@/lib/trpc/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Library, Upload, Search, Plus, Trash2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

// ─── Bulk-import parser ────────────────────────────────────────────────────────
// Parses MTGO / Moxfield style: "4 Lightning Bolt" or just "Lightning Bolt"
function parseBulkText(raw: string): Array<{ cardName: string; quantity: number; scryfallId: string }> {
  return raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const m = line.match(/^(\d+)\s+(.+)$/);
      if (m && m[1] && m[2]) {
        const name = m[2].trim();
        return { quantity: parseInt(m[1], 10), cardName: name, scryfallId: name };
      }
      return { quantity: 1, cardName: line, scryfallId: line };
    });
}

export default function CollectionPage() {
  const { status } = useSession();
  const router = useRouter();
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);

  const utils = trpc.useContext();

  const { data: summary } = trpc.collection.mySummary.useQuery(undefined, { enabled: status === 'authenticated' });
  const { data: cards, isLoading, fetchNextPage, hasNextPage } = trpc.collection.myCards.useInfiniteQuery(
    { search: search || undefined, limit: 50 },
    { getNextPageParam: (p) => p.nextCursor, enabled: status === 'authenticated' },
  );

  const removeCard = trpc.collection.removeCard.useMutation({
    onSuccess: () => { utils.collection.myCards.invalidate(); utils.collection.mySummary.invalidate(); },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  if (status === 'unauthenticated') {
    router.push('/auth/signin');
    return null;
  }

  const allCards = cards?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div className="container max-w-4xl py-8 space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Library className="h-6 w-6" />My Collection
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            {summary ? `${summary._count?.cards ?? 0} cards tracked` : 'Track the cards you own to generate shopping lists.'}
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          <Button variant="outline" onClick={() => setBulkOpen(true)}>
            <Upload className="mr-2 h-4 w-4" />Import
          </Button>
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />Add Card
          </Button>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          className="pl-9"
          placeholder="Search your collection…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {isLoading ? (
        <div className="space-y-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</div>
      ) : allCards.length === 0 ? (
        <div className="text-center py-16 space-y-3">
          <Library className="mx-auto h-10 w-10 text-muted-foreground" />
          <p className="text-muted-foreground">
            {search ? 'No cards match your search.' : 'Your collection is empty. Add cards or import from a list.'}
          </p>
        </div>
      ) : (
        <>
          <Card>
            <CardContent className="p-0">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="p-3">Card</th>
                    <th className="p-3 text-right">Qty</th>
                    <th className="p-3 text-right">Set</th>
                    <th className="p-3 text-right">Finish</th>
                    <th className="p-3 w-10" />
                  </tr>
                </thead>
                <tbody>
                  {allCards.map((c: any) => (
                    <tr key={c.id} className="border-b last:border-0 hover:bg-muted/40">
                      <td className="p-3 font-medium">{c.cardName}</td>
                      <td className="p-3 text-right">{c.quantity}</td>
                      <td className="p-3 text-right text-muted-foreground text-xs">{c.setCode?.toUpperCase() ?? '—'}</td>
                      <td className="p-3 text-right">
                        {c.finish ? <Badge variant="outline" className="text-xs">{c.finish}</Badge> : null}
                      </td>
                      <td className="p-3 text-right">
                        <Button
                          variant="ghost" size="icon" className="h-7 w-7 text-destructive"
                          onClick={() => removeCard.mutate({ scryfallId: c.scryfallId })}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
          {hasNextPage && (
            <div className="flex justify-center">
              <Button variant="outline" onClick={() => fetchNextPage()}>Load more</Button>
            </div>
          )}
        </>
      )}

      <AddCardDialog open={addOpen} onClose={() => setAddOpen(false)} />
      <BulkImportDialog open={bulkOpen} onClose={() => setBulkOpen(false)} />
    </div>
  );
}

// ─── Add single card dialog ────────────────────────────────────────────────────
function AddCardDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { toast } = useToast();
  const utils = trpc.useContext();
  const [name, setName] = useState('');
  const [qty, setQty] = useState(1);
  const upsert = trpc.collection.upsertCard.useMutation({
    onSuccess: () => {
      toast({ title: 'Card added' });
      utils.collection.myCards.invalidate();
      utils.collection.mySummary.invalidate();
      setName(''); setQty(1); onClose();
    },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader><DialogTitle>Add Card to Collection</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Card Name</Label>
            <Input placeholder="e.g. Lightning Bolt" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Quantity</Label>
            <Input type="number" min={1} max={99} value={qty} onChange={(e) => setQty(parseInt(e.target.value) || 1)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            disabled={!name.trim() || upsert.isLoading}
            onClick={() => upsert.mutate({ cardName: name.trim(), scryfallId: name.trim(), quantity: qty })}
          >
            {upsert.isLoading ? 'Adding…' : 'Add Card'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Bulk import dialog ────────────────────────────────────────────────────────
function BulkImportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { toast } = useToast();
  const utils = trpc.useContext();
  const [raw, setRaw] = useState('');

  const bulkImport = trpc.collection.bulkImport.useMutation({
    onSuccess: (d) => {
      toast({ title: `Imported: ${d.added} added, ${d.updated} updated` });
      utils.collection.myCards.invalidate();
      utils.collection.mySummary.invalidate();
      setRaw(''); onClose();
    },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const preview = parseBulkText(raw).slice(0, 5);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>Bulk Import Collection</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Paste a card list — one card per line, optionally prefixed with a quantity.
          </p>
          <Textarea
            rows={10}
            placeholder={"4 Lightning Bolt\n1 Black Lotus\nCounterspell"}
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            className="font-mono text-xs"
          />
          {preview.length > 0 && (
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Preview (first {preview.length}):</p>
              {preview.map((c, i) => (
                <div key={i} className="text-xs flex gap-2">
                  <span className="text-muted-foreground">×{c.quantity}</span>
                  <span>{c.cardName}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            disabled={!raw.trim() || bulkImport.isLoading}
            onClick={() => {
              const cards = parseBulkText(raw);
              if (!cards.length) return;
              bulkImport.mutate({ cards });
            }}
          >
            {bulkImport.isLoading ? 'Importing…' : `Import ${parseBulkText(raw).length} cards`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
