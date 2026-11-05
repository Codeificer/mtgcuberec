'use client';

import { useParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useState } from 'react';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { useToast } from '@/hooks/use-toast';
import { Check, Trash2, ShoppingCart, Bell, BellOff, ExternalLink, Library } from 'lucide-react';
import { tcgPlayerCardUrl, tcgPlayerMassEntryUrl } from '@/lib/tcgplayer';

const PRIORITY_LABELS = ['', 'Low', 'Normal-Low', 'Normal', 'High', 'Must-Have'];
const PRIORITY_COLORS = ['', 'text-gray-400', 'text-blue-400', 'text-yellow-500', 'text-orange-500', 'text-red-500'];

export default function WishlistDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: session } = useSession();
  const { toast } = useToast();
  const utils = trpc.useContext();
  const [filter, setFilter] = useState<'all' | 'pending' | 'acquired'>('all');
  const [alertTarget, setAlertTarget] = useState<{ scryfallId: string; cardName: string; imageUrl?: string } | null>(null);
  const [alertPrice, setAlertPrice] = useState('');
  // Add-to-cube state: itemId → open popover
  const [addToCubeOpen, setAddToCubeOpen] = useState<string | null>(null);
  const [addToCubeTarget, setAddToCubeTarget] = useState<{ scryfallId: string; cardName: string; imageUrl?: string } | null>(null);
  const [selectedCubeId, setSelectedCubeId] = useState('');
  const [addDestination, setAddDestination] = useState<'mainboard' | 'maybeboard'>('mainboard');

  const { data: wishlist, isLoading, refetch } = trpc.wishlists.get.useQuery({ id });
  const { data: myAlerts } = trpc.shopping.myAlerts.useQuery(undefined, { enabled: !!session });
  const { data: myCubes = [] } = trpc.wishlists.myCubesForPicker.useQuery(undefined, { enabled: !!session });

  const remove = trpc.wishlists.removeItem.useMutation({ onSuccess: () => { toast({ title: 'Removed' }); refetch(); } });
  const markAcquired = trpc.wishlists.markAcquired.useMutation({ onSuccess: () => refetch() });
  const setAlert = trpc.shopping.setAlert.useMutation({
    onSuccess: () => {
      toast({ title: 'Price alert set!' });
      utils.shopping.myAlerts.invalidate();
      setAlertTarget(null);
      setAlertPrice('');
    },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });
  const removeAlert = trpc.shopping.removeAlert.useMutation({
    onSuccess: () => { toast({ title: 'Alert removed' }); utils.shopping.myAlerts.invalidate(); },
  });
  const addToCube = trpc.wishlists.addToCube.useMutation({
    onSuccess: (data) => {
      toast({ title: data.destination === 'maybeboard' ? 'Added to maybeboard' : 'Added to cube!' });
      setAddToCubeOpen(null);
      setAddToCubeTarget(null);
      setSelectedCubeId('');
    },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  if (isLoading) return <div className="container py-8 space-y-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-16" />)}</div>;
  if (!wishlist) return <div className="container py-8 text-muted-foreground">Wishlist not found.</div>;

  const isOwner = wishlist.userId === session?.user?.id;
  const alertSet = new Set((myAlerts ?? []).map((a: any) => a.scryfallId));

  const items = wishlist.items.filter((item: any) => {
    if (filter === 'pending') return !item.acquired;
    if (filter === 'acquired') return item.acquired;
    return true;
  });

  const pendingItems = wishlist.items.filter((i: any) => !i.acquired);
  const totalEstimate = wishlist.items.reduce((s: number, i: any) => s + (Number(i.priceTarget ?? 0) * i.desiredQty), 0);

  // TCGPlayer mass-entry for all pending items
  const massEntryUrl = pendingItems.length > 0
    ? tcgPlayerMassEntryUrl(pendingItems.map((i: any) => ({ name: i.cardName, quantity: i.desiredQty })))
    : null;

  return (
    <div className="container max-w-4xl py-8 space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold">{wishlist.name}</h1>
          <div className="flex items-center gap-3 mt-1 text-sm text-muted-foreground">
            <span>{wishlist.items.length} cards</span>
            <span>{wishlist.items.filter((i: any) => i.acquired).length} acquired</span>
            {totalEstimate > 0 && <span>~${totalEstimate.toFixed(2)} target</span>}
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          {massEntryUrl && (
            <Button asChild variant="default" size="sm">
              <a href={massEntryUrl} target="_blank" rel="noopener noreferrer">
                <ShoppingCart className="mr-1.5 h-4 w-4" />
                Buy All ({pendingItems.length}) on TCGPlayer
              </a>
            </Button>
          )}
          <Select value={filter} onValueChange={(v) => setFilter(v as any)}>
            <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="acquired">Acquired</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {items.length === 0 ? (
        <p className="text-muted-foreground text-center py-10">No items match this filter.</p>
      ) : (
        <div className="space-y-2">
          {items.map((item: any) => {
            const hasAlert = alertSet.has(item.scryfallId);
            const buyUrl = tcgPlayerCardUrl(item.cardName);
            return (
              <Card key={item.id} className={item.acquired ? 'opacity-60' : ''}>
                <CardContent className="flex items-center gap-3 py-3 px-4">
                  {item.imageUrl && (
                    <img src={item.imageUrl} alt={item.cardName} className="h-10 w-7 object-cover rounded shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`font-medium text-sm ${item.acquired ? 'line-through text-muted-foreground' : ''}`}>
                        {item.cardName}
                      </span>
                      <span className={`text-xs font-medium ${PRIORITY_COLORS[item.priority]}`}>
                        {PRIORITY_LABELS[item.priority]}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5 flex-wrap">
                      {item.desiredQty > 1 && <span>×{item.desiredQty}</span>}
                      {item.preferredSet && <span>{item.preferredSet}</span>}
                      {item.foilPreference !== 'either' && (
                        <Badge variant="outline" className="text-xs py-0">{item.foilPreference}</Badge>
                      )}
                      {item.priceTarget && (
                        <span className="text-blue-600">target ~${Number(item.priceTarget).toFixed(2)}</span>
                      )}
                      {hasAlert && (
                        <Badge variant="outline" className="text-xs py-0 border-yellow-400 text-yellow-600">
                          <Bell className="h-2.5 w-2.5 mr-1" />Alert set
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {/* Buy on TCGPlayer */}
                    <a
                      href={buyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Buy on TCGPlayer"
                      className="inline-flex items-center h-7 w-7 justify-center text-muted-foreground hover:text-primary"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>

                    {/* Add to cube popover */}
                    {session && myCubes.length > 0 && (
                      <Popover open={addToCubeOpen === item.id} onOpenChange={(o) => { setAddToCubeOpen(o ? item.id : null); if (o) { setAddToCubeTarget({ scryfallId: item.scryfallId, cardName: item.cardName, imageUrl: item.imageUrl }); setSelectedCubeId(''); setAddDestination('mainboard'); } }}>
                        <PopoverTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground" title="Add to cube">
                            <Library className="h-3.5 w-3.5" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-64 p-3 space-y-3" align="end">
                          <p className="text-sm font-medium">Add to cube</p>
                          <Select value={selectedCubeId} onValueChange={setSelectedCubeId}>
                            <SelectTrigger className="text-xs h-8"><SelectValue placeholder="Choose a cube…" /></SelectTrigger>
                            <SelectContent>
                              {myCubes.map((c: any) => (
                                <SelectItem key={c.id} value={c.id} className="text-xs">{c.name}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <RadioGroup value={addDestination} onValueChange={(v) => setAddDestination(v as any)} className="flex gap-4">
                            <div className="flex items-center gap-1.5">
                              <RadioGroupItem value="mainboard" id={`mb-${item.id}`} />
                              <Label htmlFor={`mb-${item.id}`} className="text-xs cursor-pointer">Mainboard</Label>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <RadioGroupItem value="maybeboard" id={`maybe-${item.id}`} />
                              <Label htmlFor={`maybe-${item.id}`} className="text-xs cursor-pointer">Maybeboard</Label>
                            </div>
                          </RadioGroup>
                          <Button
                            size="sm" className="w-full"
                            disabled={!selectedCubeId || addToCube.isLoading}
                            onClick={() => {
                              if (!addToCubeTarget || !selectedCubeId) return;
                              addToCube.mutate({ wishlistItemId: item.id, cubeId: selectedCubeId, destination: addDestination });
                            }}
                          >
                            {addToCube.isLoading ? 'Adding…' : `Add to ${addDestination}`}
                          </Button>
                        </PopoverContent>
                      </Popover>
                    )}

                    {/* Price-drop alert toggle */}
                    {session && isOwner && (
                      hasAlert ? (
                        <Button
                          variant="ghost" size="icon" className="h-7 w-7 text-yellow-500"
                          title="Remove price alert"
                          onClick={() => removeAlert.mutate({ scryfallId: item.scryfallId })}
                        >
                          <BellOff className="h-3.5 w-3.5" />
                        </Button>
                      ) : (
                        <Button
                          variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground"
                          title="Set price-drop alert"
                          onClick={() => {
                            setAlertTarget({ scryfallId: item.scryfallId, cardName: item.cardName, imageUrl: item.imageUrl });
                            setAlertPrice(item.priceTarget ? Number(item.priceTarget).toFixed(2) : '');
                          }}
                        >
                          <Bell className="h-3.5 w-3.5" />
                        </Button>
                      )
                    )}

                    {isOwner && (
                      <>
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => markAcquired.mutate({ id: item.id, acquired: !item.acquired })}>
                          <Check className={`h-4 w-4 ${item.acquired ? 'text-green-500' : 'text-muted-foreground'}`} />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => remove.mutate({ id: item.id })}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Price-drop alert dialog */}
      <Dialog open={!!alertTarget} onOpenChange={(o) => { if (!o) { setAlertTarget(null); setAlertPrice(''); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Set Price-Drop Alert</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Get notified when <strong>{alertTarget?.cardName}</strong> drops to or below this price.
          </p>
          <div className="space-y-1.5">
            <Label>Target Price (USD)</Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                placeholder="e.g. 5.00"
                className="pl-6"
                value={alertPrice}
                onChange={(e) => setAlertPrice(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setAlertTarget(null); setAlertPrice(''); }}>Cancel</Button>
            <Button
              disabled={!alertPrice || parseFloat(alertPrice) <= 0 || setAlert.isLoading}
              onClick={() => {
                if (!alertTarget || !alertPrice) return;
                setAlert.mutate({
                  scryfallId: alertTarget.scryfallId,
                  cardName: alertTarget.cardName,
                  imageUrl: alertTarget.imageUrl,
                  targetPrice: parseFloat(alertPrice),
                });
              }}
            >
              {setAlert.isLoading ? 'Setting…' : 'Set Alert'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
