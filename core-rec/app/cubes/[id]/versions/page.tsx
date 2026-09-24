'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import { formatDistanceToNow, format } from 'date-fns';
import {
  ArrowLeft,
  Camera,
  History,
  RotateCcw,
  Download,
  Layers,
  FileText,
  FileSpreadsheet,
  AlertTriangle,
  Trash2,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { exportToArena, exportToForge, exportToXMage, exportToMTGO } from '@/lib/deck-export';

export default function CubeVersionsPage() {
  const params = useParams();
  const router = useRouter();
  const cubeId = params.id as string;
  const { data: session } = useSession();
  const { toast } = useToast();

  const [createOpen, setCreateOpen] = useState(false);
  const [snapshotName, setSnapshotName] = useState('');
  const [snapshotDesc, setSnapshotDesc] = useState('');

  const [selectedSnapshotId, setSelectedSnapshotId] = useState<string | null>(null);
  const [restoreConfirmOpen, setRestoreConfirmOpen] = useState(false);
  const [snapshotToRestore, setSnapshotToRestore] = useState<any | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [snapshotToDelete, setSnapshotToDelete] = useState<any | null>(null);

  // Queries
  const { data: cube } = trpc.cubes.getById.useQuery({ id: cubeId });
  const { data: snapshots, isLoading: snapshotsLoading, refetch: refetchSnapshots } = trpc.snapshots.list.useQuery({ cubeId });
  const { data: activeSnapshot, isLoading: activeLoading } = trpc.snapshots.get.useQuery(
    { id: selectedSnapshotId! },
    { enabled: Boolean(selectedSnapshotId) }
  );

  const utils = trpc.useContext();

  const createSnapshot = trpc.snapshots.create.useMutation({
    onSuccess: (data) => {
      toast({ title: `Snapshot v${data.version} created!`, description: data.name ?? undefined });
      setCreateOpen(false);
      setSnapshotName('');
      setSnapshotDesc('');
      refetchSnapshots();
      setSelectedSnapshotId(data.id);
    },
    onError: (err) => {
      toast({ title: 'Failed to create snapshot', description: err.message, variant: 'destructive' });
    },
  });

  const restoreSnapshot = trpc.snapshots.restore.useMutation({
    onSuccess: (data) => {
      toast({
        title: `Cube rolled back to v${data.restoredVersion}!`,
        description: `Restored ${data.cardCount} cards.`,
      });
      setRestoreConfirmOpen(false);
      setSnapshotToRestore(null);
      utils.cubes.getCards.invalidate({ id: cubeId });
      utils.cubes.getById.invalidate({ id: cubeId });
      router.push(`/cubes/${cubeId}`);
    },
    onError: (err) => {
      toast({ title: 'Rollback failed', description: err.message, variant: 'destructive' });
    },
  });

  const deleteSnapshot = trpc.snapshots.delete.useMutation({
    onSuccess: () => {
      toast({ title: 'Snapshot deleted.' });
      setDeleteConfirmOpen(false);
      setSnapshotToDelete(null);
      if (selectedSnapshotId === snapshotToDelete?.id) setSelectedSnapshotId(null);
      refetchSnapshots();
    },
    onError: (err) => {
      toast({ title: 'Delete failed', description: err.message, variant: 'destructive' });
    },
  });

  const isOwner = session?.user?.id && (cube as any)?.ownerId === session.user.id;

  const handleDownload = (snapshot: any, formatType: 'csv' | 'txt' | 'arena' | 'forge' | 'xmage' | 'mtgo') => {
    const cards = (snapshot.cardsJson as any[]) || [];
    const baseName = `${(cube as any)?.name ?? 'cube'}-v${snapshot.version}`;

    let content = '';
    let ext = 'txt';
    let mime = 'text/plain';

    if (formatType === 'csv') {
      const rows = [['Name', 'Mana Cost', 'Type', 'Colors', 'Rarity', 'Set', 'Collector #']];
      for (const c of cards) {
        rows.push([
          c.name ?? '',
          c.manaCost ?? '',
          c.type ?? '',
          (c.colors ?? []).join('/'),
          c.rarity ?? '',
          c.set ?? '',
          c.collectorNumber ?? '',
        ]);
      }
      content = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
      ext = 'csv';
      mime = 'text/csv';
    } else if (formatType === 'arena') {
      content = exportToArena({
        name: baseName,
        mainboard: cards.map((c) => ({ name: c.name, quantity: 1, set: c.set, collectorNumber: c.collectorNumber })),
      });
    } else if (formatType === 'forge') {
      content = exportToForge({
        name: baseName,
        mainboard: cards.map((c) => ({ name: c.name, quantity: 1, set: c.set, collectorNumber: c.collectorNumber })),
      });
      ext = 'dck';
    } else if (formatType === 'xmage') {
      content = exportToXMage({
        name: baseName,
        mainboard: cards.map((c) => ({ name: c.name, quantity: 1, set: c.set, collectorNumber: c.collectorNumber })),
      });
      ext = 'dck';
    } else if (formatType === 'mtgo') {
      content = exportToMTGO({
        name: baseName,
        mainboard: cards.map((c) => ({ name: c.name, quantity: 1 })),
      });
    } else {
      content = cards.map((c) => c.name).join('\n');
    }

    const blob = new Blob([content], { type: mime });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${baseName}.${ext}`;
    a.click();
  };

  return (
    <div className="container max-w-7xl py-8 space-y-6">
      {/* ── Header ── */}
      <div>
        <Button variant="ghost" asChild className="mb-4 -ml-2">
          <Link href={`/cubes/${cubeId}`}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to {(cube as any)?.name ?? 'Cube'}
          </Link>
        </Button>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Version History & Snapshots</h1>
            <p className="text-muted-foreground text-sm mt-1">
              Capture point-in-time versions of your cube, inspect past card lists, download archives, and roll back when needed.
            </p>
          </div>
          {isOwner && (
            <Button onClick={() => setCreateOpen(true)} className="gap-1.5">
              <Camera className="h-4 w-4" />
              Capture New Snapshot
            </Button>
          )}
        </div>
      </div>

      <Separator />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* ── Snapshots list column (left) ── */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <History className="h-4 w-4" />
              Saved Versions ({snapshots?.length ?? 0})
            </h2>
          </div>

          {snapshotsLoading ? (
            <div className="space-y-2">
              {[...Array(4)].map((_, i) => (
                <Skeleton key={i} className="h-20 w-full" />
              ))}
            </div>
          ) : !snapshots || snapshots.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-sm text-muted-foreground">
                No snapshots captured yet.
                {isOwner && (
                  <div className="mt-3">
                    <Button size="sm" variant="outline" onClick={() => setCreateOpen(true)}>
                      Take first snapshot
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              {snapshots.map((snap) => {
                const isSelected = selectedSnapshotId === snap.id;
                return (
                  <Card
                    key={snap.id}
                    className={`cursor-pointer transition hover:border-primary/50 ${
                      isSelected ? 'border-primary ring-1 ring-primary/40 bg-accent/20' : ''
                    }`}
                    onClick={() => setSelectedSnapshotId(snap.id)}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <Badge variant={isSelected ? 'default' : 'secondary'}>v{snap.version}</Badge>
                            <span className="font-semibold text-sm truncate">{snap.name}</span>
                          </div>
                          <p className="text-xs text-muted-foreground mt-1">
                            {format(new Date(snap.createdAt), 'MMM d, yyyy · HH:mm')} ({formatDistanceToNow(new Date(snap.createdAt), { addSuffix: true })})
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <Badge variant="outline" className="text-xs">
                            {snap.cardCount} cards
                          </Badge>
                          {isOwner && (
                            <button
                              className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSnapshotToDelete(snap);
                                setDeleteConfirmOpen(true);
                              }}
                              aria-label={`Delete snapshot v${snap.version}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      {snap.description && (
                        <p className="text-xs text-muted-foreground mt-2 line-clamp-2">
                          {snap.description}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* ── Snapshot detail view (right) ── */}
        <div className="lg:col-span-8 space-y-4">
          {!selectedSnapshotId ? (
            <Card className="h-full min-h-[350px] flex items-center justify-center border-dashed">
              <div className="text-center p-8 text-muted-foreground">
                <Layers className="h-10 w-10 mx-auto mb-3 opacity-40" />
                <h3 className="font-medium text-foreground">Select a snapshot</h3>
                <p className="text-sm mt-1">Click a version on the left to inspect its cards, download exports, or roll back.</p>
              </div>
            </Card>
          ) : activeLoading ? (
            <Card>
              <CardContent className="p-6 space-y-4">
                <Skeleton className="h-8 w-48" />
                <Skeleton className="h-4 w-72" />
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6">
                  {[...Array(12)].map((_, i) => (
                    <Skeleton key={i} className="aspect-[5/7]" />
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : activeSnapshot ? (
            <div className="space-y-4">
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge className="text-sm">v{activeSnapshot.version}</Badge>
                        <CardTitle className="text-2xl">{activeSnapshot.name}</CardTitle>
                      </div>
                      <CardDescription className="mt-1">
                        Captured {format(new Date(activeSnapshot.createdAt), 'PPP p')} · {activeSnapshot.cardCount} cards stored
                      </CardDescription>
                      {activeSnapshot.description && (
                        <p className="text-sm text-foreground/80 mt-2">{activeSnapshot.description}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {/* Export Dropdown */}
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="outline" size="sm" className="gap-1.5">
                            <Download className="h-4 w-4" />
                            Download
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleDownload(activeSnapshot, 'csv')}>
                            <FileSpreadsheet className="h-4 w-4 mr-2" />
                            CSV SpreadSheet
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleDownload(activeSnapshot, 'txt')}>
                            <FileText className="h-4 w-4 mr-2" />
                            Card Names (.txt)
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleDownload(activeSnapshot, 'arena')}>
                            MTG Arena Format
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleDownload(activeSnapshot, 'forge')}>
                            Forge Deck (.dck)
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleDownload(activeSnapshot, 'xmage')}>
                            XMage Deck (.dck)
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleDownload(activeSnapshot, 'mtgo')}>
                            MTGO Text Format
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>

                      {/* Restore Button */}
                      {isOwner && (
                        <Button
                          variant="destructive"
                          size="sm"
                          className="gap-1.5"
                          onClick={() => {
                            setSnapshotToRestore(activeSnapshot);
                            setRestoreConfirmOpen(true);
                          }}
                        >
                          <RotateCcw className="h-4 w-4" />
                          Roll Back to v{activeSnapshot.version}
                        </Button>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-2">
                  <Separator className="mb-4" />

                  {/* Stored cards grid / list */}
                  <div className="space-y-2">
                    <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                      Stored Cards ({((activeSnapshot.cardsJson as any[]) || []).length})
                    </h4>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 max-h-[600px] overflow-y-auto p-1 rounded-md border bg-muted/20">
                      {((activeSnapshot.cardsJson as any[]) || []).map((card: any, idx: number) => (
                        <div
                          key={`${card.scryfallId}-${idx}`}
                          className="rounded border bg-card p-2 text-xs flex flex-col justify-between hover:shadow-sm"
                        >
                          {card.imageUrl ? (
                            <img
                              src={card.imageUrl}
                              alt={card.name}
                              className="aspect-[5/7] w-full rounded object-cover mb-1.5"
                              loading="lazy"
                            />
                          ) : (
                            <div className="aspect-[5/7] w-full bg-muted rounded flex items-center justify-center text-center p-2 mb-1.5 text-muted-foreground">
                              {card.name}
                            </div>
                          )}
                          <div className="font-medium truncate" title={card.name}>
                            {card.name}
                          </div>
                          <div className="text-[11px] text-muted-foreground truncate">
                            {card.type}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          ) : null}
        </div>
      </div>

      {/* ── Create Snapshot Dialog ── */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Capture Point-in-Time Snapshot</DialogTitle>
            <DialogDescription>
              Create a permanent archive of the cube's current cards. You can inspect, export, or roll back to this version at any time.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="snapName">Version Title (optional)</Label>
              <Input
                id="snapName"
                placeholder="e.g. Modern Horizons 3 Update, Post-PT Tuning…"
                value={snapshotName}
                onChange={(e) => setSnapshotName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="snapDesc">Description & Notes (optional)</Label>
              <Textarea
                id="snapDesc"
                placeholder="Key goals, philosophy changes, or tournament context for this version…"
                value={snapshotDesc}
                onChange={(e) => setSnapshotDesc(e.target.value)}
                rows={3}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() =>
                createSnapshot.mutate({
                  cubeId,
                  name: snapshotName || undefined,
                  description: snapshotDesc || undefined,
                })
              }
              disabled={createSnapshot.isLoading}
            >
              {createSnapshot.isLoading ? 'Capturing…' : 'Save Snapshot'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Delete Confirmation Dialog ── */}
      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <Trash2 className="h-5 w-5" />
              Delete Snapshot v{snapshotToDelete?.version}?
            </DialogTitle>
            <DialogDescription>
              This will permanently delete snapshot{' '}
              <strong>v{snapshotToDelete?.version} ({snapshotToDelete?.name})</strong>.
              This cannot be undone. Your current cube list is not affected.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirmOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() =>
                deleteSnapshot.mutate({
                  cubeId,
                  snapshotId: snapshotToDelete.id,
                })
              }
              disabled={deleteSnapshot.isLoading}
            >
              {deleteSnapshot.isLoading ? 'Deleting…' : 'Delete Snapshot'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Restore Confirmation Dialog ── */}
      <Dialog open={restoreConfirmOpen} onOpenChange={setRestoreConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              Confirm Rollback to v{snapshotToRestore?.version}
            </DialogTitle>
            <DialogDescription>
              This will replace all cards currently in the cube with the cards stored in snapshot{' '}
              <strong>v{snapshotToRestore?.version} ({snapshotToRestore?.name})</strong> ({snapshotToRestore?.cardCount} cards).
              An automatic changelog entry will be logged for any added or cut cards.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-md border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive">
            Warning: Any changes made to your active cube list since this snapshot was taken will be overwritten. We recommend taking a snapshot of your current state first if you want to keep it.
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setRestoreConfirmOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() =>
                restoreSnapshot.mutate({
                  cubeId,
                  snapshotId: snapshotToRestore.id,
                })
              }
              disabled={restoreSnapshot.isLoading}
            >
              {restoreSnapshot.isLoading ? 'Rolling back…' : 'Yes, Roll Back Cube'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
