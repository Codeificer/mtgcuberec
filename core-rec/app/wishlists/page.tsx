'use client';

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Plus, List, Gift } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export default function WishlistsPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [isGift, setIsGift] = useState(false);

  const { data: wishlists, isLoading, refetch } = trpc.wishlists.myWishlists.useQuery(undefined, { enabled: !!session });
  const create = trpc.wishlists.create.useMutation({
    onSuccess: (wl) => { toast({ title: 'Wishlist created!' }); setOpen(false); setName(''); refetch(); router.push(`/wishlists/${wl.id}`); },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  if (!session) return <div className="container py-12 text-center text-muted-foreground">Sign in to manage wishlists.</div>;

  return (
    <div className="container max-w-4xl py-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Wishlists</h1>
          <p className="text-muted-foreground mt-1">Track cards you want to acquire for your cubes.</p>
        </div>
        <Button onClick={() => setOpen(true)}><Plus className="mr-2 h-4 w-4" />New Wishlist</Button>
      </div>

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div>
      ) : wishlists?.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <List className="h-10 w-10 mx-auto mb-3 opacity-40" />
          <p>No wishlists yet. Create one to start tracking cards you want.</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {wishlists?.map((wl: any) => (
            <Card key={wl.id} className="hover:bg-muted/50 transition-colors">
              <CardContent className="p-4">
                <Link href={`/wishlists/${wl.id}`} className="font-medium hover:underline flex items-center gap-2">
                  {wl.isGiftList ? <Gift className="h-4 w-4 text-pink-500" /> : <List className="h-4 w-4" />}
                  {wl.name}
                </Link>
                <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
                  <span>{wl._count.items} cards</span>
                  {wl.isPublic && <Badge variant="outline" className="text-xs">Public</Badge>}
                  {wl.isGiftList && <Badge variant="outline" className="text-xs text-pink-600">Gift List</Badge>}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>New Wishlist</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Power Upgrades" />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={isGift} onChange={(e) => setIsGift(e.target.checked)} />
              This is a gift list (shareable with others)
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={() => create.mutate({ name, isGiftList: isGift, isPublic: isGift })} disabled={!name.trim() || create.isLoading}>
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
