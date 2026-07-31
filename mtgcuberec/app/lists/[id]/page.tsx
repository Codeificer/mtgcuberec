'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { MTGCard } from '@/components/mtg-card';
import { CardSearch, ChipTypeahead } from '@/components/card-search';
import { ListCardVersionPicker } from '@/components/list-card-version-picker';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import {
  ArrowLeft,
  Plus,
  Pencil,
  Trash2,
  RefreshCw,
  Search,
  FolderOpen,
  Globe,
  Lock,
  Eye,
  Sparkles,
  X,
  Layers,
  ShieldAlert,
  Package,
  Zap,
  Repeat2,
  Link2,
  HelpCircle,
  ArrowDownToLine,
} from 'lucide-react';

// ── Visibility badge ──────────────────────────────────────────────────────────

function VisibilityBadge({ v }: { v: string }) {
  if (v === 'PRIVATE')
    return (
      <Badge variant="outline" className="gap-1">
        <Lock className="h-3 w-3" />
        Private
      </Badge>
    );
  if (v === 'UNLISTED')
    return (
      <Badge variant="outline" className="gap-1">
        <Eye className="h-3 w-3" />
        Unlisted
      </Badge>
    );
  return (
    <Badge variant="outline" className="gap-1">
      <Globe className="h-3 w-3" />
      Public
    </Badge>
  );
}

// ── Interaction category badge ────────────────────────────────────────────────

const CATEGORY_META: Record<string, { label: string; icon: React.ReactNode; color: string }> = {
  combo: {
    label: 'Combo',
    icon: <Zap className="h-3.5 w-3.5" />,
    color: 'bg-yellow-100 text-yellow-800 border-yellow-300',
  },
  synergy: {
    label: 'Synergy',
    icon: <Link2 className="h-3.5 w-3.5" />,
    color: 'bg-blue-100 text-blue-800 border-blue-300',
  },
  infinite: {
    label: 'Infinite',
    icon: <Repeat2 className="h-3.5 w-3.5" />,
    color: 'bg-purple-100 text-purple-800 border-purple-300',
  },
  lock: {
    label: 'Lock',
    icon: <Lock className="h-3.5 w-3.5" />,
    color: 'bg-red-100 text-red-800 border-red-300',
  },
  other: {
    label: 'Other',
    icon: <HelpCircle className="h-3.5 w-3.5" />,
    color: 'bg-gray-100 text-gray-700 border-gray-300',
  },
};

function CategoryBadge({ category }: { category: string }) {
  const meta = CATEGORY_META[category] ?? CATEGORY_META.other!;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium ${meta.color}`}
    >
      {meta.icon}
      {meta.label}
    </span>
  );
}

// ── Inline role editor (interaction cards only) ───────────────────────────────

function RoleEditor({
  listId,
  scryfallId,
  currentRole,
}: {
  listId: string;
  scryfallId: string;
  currentRole: string | null;
}) {
  const { toast } = useToast();
  const utils = trpc.useUtils();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(currentRole ?? '');

  const updateRole = trpc.lists.updateCardRole.useMutation({
    onSuccess: () => {
      utils.lists.getCards.invalidate({ id: listId });
      setEditing(false);
    },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="mt-1 flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        title="Set role"
      >
        {currentRole ? (
          <Badge variant="outline" className="h-4 cursor-pointer px-1.5 py-0 text-[10px]">
            {currentRole}
          </Badge>
        ) : (
          <span className="italic">+ role</span>
        )}
      </button>
    );
  }

  return (
    <div className="mt-1 flex items-center gap-1">
      <Input
        autoFocus
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="enabler, payoff…"
        className="h-6 w-28 px-2 py-0 text-xs"
        maxLength={80}
        onKeyDown={(e) => {
          if (e.key === 'Enter')
            updateRole.mutate({ listId, scryfallId, role: value || undefined });
          if (e.key === 'Escape') setEditing(false);
        }}
      />
      <Button
        size="icon"
        variant="ghost"
        className="h-6 w-6"
        disabled={updateRole.isLoading}
        onClick={() => updateRole.mutate({ listId, scryfallId, role: value || undefined })}
      >
        ✓
      </Button>
    </div>
  );
}

// ── Card item with version-swap + remove overlay ──────────────────────────────

function CardItem({
  item,
  listId,
  listType,
  canEdit,
  onRemove,
}: {
  item: any;
  listId: string;
  listType: string;
  canEdit: boolean;
  onRemove: (scryfallId: string) => void;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const utils = trpc.useUtils();

  return (
    <div className="group relative">
      <MTGCard
        name={item.name}
        imageUrl={item.card?.imageUrl ?? undefined}
        manaCost={item.card?.manaCost ?? undefined}
        type={item.card?.type ?? undefined}
        colors={item.card?.colors ?? []}
        rarity={item.card?.rarity ?? undefined}
        oracleText={item.card?.oracleText ?? undefined}
        showDetails
      />

      {/* Rank / cube count overlay */}
      {item.meta && (
        <div className="pointer-events-none absolute left-1.5 top-1.5 flex flex-col gap-1">
          {(item.meta as any).rank && (
            <Badge className="h-5 bg-primary/90 px-1.5 py-0 text-[10px]">
              #{(item.meta as any).rank}
            </Badge>
          )}
          {(item.meta as any).cubeCount && (
            <Badge variant="secondary" className="h-5 px-1.5 py-0 text-[10px]">
              {(item.meta as any).cubeCount} cubes
            </Badge>
          )}
        </div>
      )}

      {/* Hover overlay — version swap + remove (owner, non-generated only) */}
      {canEdit && (
        <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/60 opacity-0 transition-opacity group-hover:opacity-100">
          <Button
            size="icon"
            variant="secondary"
            className="h-8 w-8"
            title="Change version"
            onClick={() => setPickerOpen(true)}
          >
            <Layers className="h-4 w-4" />
          </Button>
          <Button
            size="icon"
            variant="destructive"
            className="h-8 w-8"
            title="Remove card"
            onClick={() => onRemove(item.scryfallId)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}

      {canEdit && (
        <ListCardVersionPicker
          listItemId={item.id}
          cardName={item.name}
          currentScryfallId={item.scryfallId}
          open={pickerOpen}
          onOpenChange={setPickerOpen}
          onSwapped={() => utils.lists.getCards.invalidate({ id: listId })}
        />
      )}

      {/* Role label for interaction cards */}
      {listType === 'interaction' && canEdit && (
        <div className="mt-1 px-0.5">
          <RoleEditor
            listId={listId}
            scryfallId={item.scryfallId}
            currentRole={item.role ?? null}
          />
        </div>
      )}
      {listType === 'interaction' && !canEdit && item.role && (
        <div className="mt-1 px-0.5">
          <Badge variant="outline" className="h-4 px-1.5 py-0 text-[10px]">
            {item.role}
          </Badge>
        </div>
      )}
    </div>
  );
}

// ── Add to Cube dialog (packages only) ───────────────────────────────────────

function AddToCubeDialog({
  packageId,
  packageName,
  cardCount,
  open,
  onClose,
}: {
  packageId: string;
  packageName: string;
  cardCount: number;
  open: boolean;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const [cubeId, setCubeId] = useState('');

  const { data: myCubes = [], isLoading: cubesLoading } = trpc.cubes.getMyCubes.useQuery(
    undefined,
    { enabled: open }
  );

  const addPkg = trpc.lists.addPackageToCube.useMutation({
    onSuccess: (res) => {
      toast({ title: `Added ${res.added} card${res.added !== 1 ? 's' : ''} to cube` });
      onClose();
    },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) onClose();
      }}
    >
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowDownToLine className="h-5 w-5" />
            Add to Cube
          </DialogTitle>
          <DialogDescription>
            "{packageName}" ({cardCount} cards) will be added to the selected cube. Cards already in
            the cube will be skipped.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <div className="space-y-2">
            <Label>Select cube</Label>
            {cubesLoading ? (
              <Skeleton className="h-9 w-full" />
            ) : myCubes.length === 0 ? (
              <p className="text-sm text-muted-foreground">You have no cubes yet.</p>
            ) : (
              <Select value={cubeId} onValueChange={setCubeId}>
                <SelectTrigger>
                  <SelectValue placeholder="Pick a cube…" />
                </SelectTrigger>
                <SelectContent>
                  {myCubes.map((cube: any) => (
                    <SelectItem key={cube.id} value={cube.id}>
                      {cube.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              disabled={!cubeId || addPkg.isLoading}
              onClick={() => addPkg.mutate({ packageId, cubeId })}
            >
              {addPkg.isLoading ? 'Adding…' : 'Add to Cube'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function ListDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { toast } = useToast();
  const { data: session } = useSession();
  const listId = params.id as string;
  const isAdmin = (session?.user as any)?.role === 'ADMIN';

  const [search, setSearch] = useState('');
  const [addDialogOpen, setAddDialog] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editFolder, setEditFolder] = useState('');
  const [editGroup, setEditGroup] = useState('');
  const [editTags, setEditTags] = useState<string[]>([]);
  const [editVis, setEditVis] = useState('PUBLIC');
  const [addToCubeOpen, setAddToCubeOpen] = useState(false);

  const utils = trpc.useUtils();

  const { data: availableTags = [] } = trpc.lists.listPackageTags.useQuery(undefined, {
    enabled: isAdmin,
    staleTime: Infinity,
  });

  const { data: list, isLoading: listLoading } = trpc.lists.getById.useQuery(
    { id: listId },
    { enabled: isAdmin }
  );
  const {
    data: cardsData,
    isLoading: cardsLoading,
    fetchNextPage,
    hasNextPage,
  } = trpc.lists.getCards.useInfiniteQuery(
    { id: listId, limit: 100 },
    { enabled: isAdmin, getNextPageParam: (last: any) => last.nextCursor }
  );

  const allItems = cardsData?.pages.flatMap((p: any) => p.items) ?? [];

  const removeCard = trpc.lists.removeCard.useMutation({
    onSuccess: () => {
      utils.lists.getCards.invalidate({ id: listId });
      toast({ title: 'Card removed' });
    },
  });

  const addCards = trpc.lists.addCards.useMutation({
    onSuccess: () => {
      utils.lists.getCards.invalidate({ id: listId });
      utils.lists.getById.invalidate({ id: listId });
      setAddDialog(false);
      toast({ title: 'Cards added' });
    },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const updateList = trpc.lists.update.useMutation({
    onSuccess: () => {
      utils.lists.getById.invalidate({ id: listId });
      setEditOpen(false);
      toast({ title: 'Saved' });
    },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const regenerate = trpc.lists.generate.useMutation({
    onSuccess: () => {
      utils.lists.getCards.invalidate({ id: listId });
      utils.lists.getById.invalidate({ id: listId });
      toast({ title: 'List regenerated' });
    },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const deleteList = trpc.lists.delete.useMutation({
    onSuccess: () => router.push('/lists'),
  });

  const isOwner = !!(list && session?.user?.id && (list as any).ownerId === session.user.id);
  const isGenerated = list?.source === 'generated';
  const listType: string = (list as any)?.listType ?? 'list';
  const isPackage = listType === 'package';
  const isInteraction = listType === 'interaction';

  // Filter displayed cards by search
  const displayed = search.trim()
    ? allItems.filter(
        (item: any) =>
          item.name.toLowerCase().includes(search.toLowerCase()) ||
          item.card?.type?.toLowerCase().includes(search.toLowerCase())
      )
    : allItems;

  // ── Add cards handler ──────────────────────────────────────────────────────
  const [pendingCards, setPendingCards] = useState<Map<string, any>>(new Map());

  function handleCardSelect(card: any) {
    setPendingCards((prev) => {
      const m = new Map(prev);
      if (m.has(card.scryfallId)) m.delete(card.scryfallId);
      else m.set(card.scryfallId, card);
      return m;
    });
  }

  function handleVersionSwap(oldScryfallId: string, newCard: any) {
    setPendingCards((prev) => {
      const entries = Array.from(prev.entries());
      const idx = entries.findIndex(([k]) => k === oldScryfallId);
      if (idx === -1) return prev;
      entries[idx] = [newCard.scryfallId, newCard];
      return new Map(entries);
    });
  }

  function handleAddConfirm() {
    addCards.mutate({
      listId,
      cards: Array.from(pendingCards.values()).map((c) => ({
        scryfallId: c.scryfallId,
        name: c.name,
        meta: {},
      })),
    });
    setPendingCards(new Map());
  }

  // ── Edit dialog open ───────────────────────────────────────────────────────

  function openEdit() {
    if (!list) return;
    setEditName((list as any).name ?? '');
    setEditDesc((list as any).description ?? '');
    setEditFolder((list as any).folder ?? 'shared');
    setEditGroup((list as any).group ?? '');
    setEditTags(((list as any).tags as string[]) ?? []);
    setEditVis((list as any).visibility ?? 'PUBLIC');
    setEditOpen(true);
  }

  if (!isAdmin) {
    return (
      <div className="container flex flex-col items-center gap-4 py-24 text-center">
        <ShieldAlert className="h-12 w-12 text-muted-foreground" />
        <h1 className="text-2xl font-bold">Admin only</h1>
        <p className="text-muted-foreground">Card Lists are only accessible to administrators.</p>
      </div>
    );
  }

  if (listLoading) {
    return (
      <div className="container py-8">
        <Skeleton className="mb-4 h-10 w-64" />
        <Skeleton className="mb-8 h-5 w-96" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {[...Array(12)].map((_, i) => (
            <Skeleton key={i} className="aspect-[5/7]" />
          ))}
        </div>
      </div>
    );
  }

  if (!list)
    return <div className="container py-16 text-center text-muted-foreground">List not found.</div>;

  return (
    <div className="container py-8">
      {/* Header */}
      <div className="mb-6">
        <Button variant="ghost" className="-ml-2 mb-4" onClick={() => router.push('/lists')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          All Lists
        </Button>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex flex-wrap items-center gap-3">
              <h1 className="truncate text-3xl font-bold">{(list as any).name}</h1>

              {/* Type badge */}
              {isPackage && (
                <Badge variant="secondary" className="gap-1">
                  <Package className="h-3 w-3" />
                  Package
                </Badge>
              )}
              {isInteraction && (list as any).category && (
                <CategoryBadge category={(list as any).category} />
              )}

              <VisibilityBadge v={(list as any).visibility} />
              {isGenerated && (
                <Badge variant="secondary" className="gap-1">
                  <Sparkles className="h-3 w-3" />
                  Generated
                </Badge>
              )}
            </div>

            {(list as any).description && (
              <p className="text-muted-foreground">{(list as any).description}</p>
            )}

            {/* Package: group + tags */}
            {isPackage && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(list as any).group && (
                  <Badge className="gap-1 border-0 bg-primary/10 text-primary hover:bg-primary/20">
                    {(list as any).group}
                  </Badge>
                )}
                {Array.isArray((list as any).tags) &&
                  ((list as any).tags as string[]).map((t: string) => (
                    <Badge key={t} variant="outline" className="text-xs">
                      {t}
                    </Badge>
                  ))}
              </div>
            )}

            {/* Interaction tags */}
            {isInteraction &&
              Array.isArray((list as any).tags) &&
              (list as any).tags.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {((list as any).tags as string[]).map((t: string) => (
                    <Badge key={t} variant="secondary" className="text-xs">
                      {t}
                    </Badge>
                  ))}
                </div>
              )}

            <div className="mt-2 flex items-center gap-3 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <FolderOpen className="h-3.5 w-3.5" />
                {(list as any).folder}
              </span>
              <span>{(list as any)._count?.items ?? allItems.length} cards</span>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2">
            {/* Package: Add to Cube button (any logged-in user) */}
            {isPackage && session && (
              <Button variant="default" size="sm" onClick={() => setAddToCubeOpen(true)}>
                <ArrowDownToLine className="mr-2 h-4 w-4" />
                Add to Cube
              </Button>
            )}

            {(isOwner || isAdmin) && (
              <>
                {isGenerated && (list as any).generatorKey && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={regenerate.isLoading}
                    onClick={() =>
                      regenerate.mutate({
                        generatorKey: (list as any).generatorKey!,
                        existingListId: listId,
                      })
                    }
                  >
                    <RefreshCw
                      className={`mr-2 h-4 w-4 ${regenerate.isLoading ? 'animate-spin' : ''}`}
                    />
                    {regenerate.isLoading ? 'Refreshing…' : 'Refresh'}
                  </Button>
                )}
                {!isGenerated && (
                  <Button variant="outline" size="sm" onClick={() => setAddDialog(true)}>
                    <Plus className="mr-2 h-4 w-4" />
                    Add Cards
                  </Button>
                )}
                {(isOwner || isAdmin) && (
                  <>
                    <Button variant="outline" size="sm" onClick={openEdit}>
                      <Pencil className="mr-2 h-4 w-4" />
                      Edit
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => deleteList.mutate({ id: listId })}
                      disabled={deleteList.isLoading}
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete
                    </Button>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Search bar */}
      <div className="relative mb-6 max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Filter cards…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Cards grid */}
      {cardsLoading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {[...Array(12)].map((_, i) => (
            <Skeleton key={i} className="aspect-[5/7]" />
          ))}
        </div>
      ) : displayed.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <p className="mb-4 text-muted-foreground">
              {search ? 'No cards match your filter.' : 'This list has no cards yet.'}
            </p>
            {isOwner && !isGenerated && !search && (
              <Button onClick={() => setAddDialog(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Add Cards
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          <div
            className={`grid gap-3 ${
              isInteraction
                ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6'
                : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8'
            }`}
          >
            {displayed.map((item: any) => (
              <CardItem
                key={item.id}
                item={item}
                listId={listId}
                listType={listType}
                canEdit={isOwner && !isGenerated}
                onRemove={(scryfallId) => removeCard.mutate({ listId, scryfallId })}
              />
            ))}
          </div>

          {hasNextPage && (
            <div className="mt-6 text-center">
              <Button variant="outline" onClick={() => fetchNextPage()}>
                Load more
              </Button>
            </div>
          )}
        </>
      )}

      {/* ── Add Package to Cube dialog ───────────────────────────────── */}
      {isPackage && session && (
        <AddToCubeDialog
          packageId={listId}
          packageName={(list as any).name}
          cardCount={(list as any)._count?.items ?? allItems.length}
          open={addToCubeOpen}
          onClose={() => setAddToCubeOpen(false)}
        />
      )}

      {/* ── Add Cards Dialog (manual lists only) ───────────────────── */}
      <Dialog
        open={addDialogOpen}
        onOpenChange={(open) => {
          setAddDialog(open);
          if (!open) setPendingCards(new Map());
        }}
      >
        <DialogContent className="max-h-[85vh] max-w-4xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {isInteraction
                ? 'Add Cards to Interaction'
                : isPackage
                  ? 'Add Cards to Package'
                  : 'Add Cards to List'}
            </DialogTitle>
            <DialogDescription>Search and select cards to add.</DialogDescription>
          </DialogHeader>

          {pendingCards.size > 0 && (
            <div className="mb-3 flex items-center justify-between rounded-lg border bg-muted/30 p-3">
              <span className="text-sm font-medium">
                {pendingCards.size} card{pendingCards.size !== 1 ? 's' : ''} selected
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => setPendingCards(new Map())}>
                  Clear
                </Button>
                <Button size="sm" onClick={handleAddConfirm} disabled={addCards.isLoading}>
                  {addCards.isLoading ? 'Adding…' : `Add ${pendingCards.size}`}
                </Button>
              </div>
            </div>
          )}

          <CardSearch
            onCardSelect={handleCardSelect}
            onVersionSwap={handleVersionSwap}
            onAddAll={(cards: any[]) => {
              setPendingCards((prev) => {
                const m = new Map(prev);
                cards.forEach((c) => m.set(c.scryfallId, c));
                return m;
              });
            }}
            selectedCards={new Set(pendingCards.keys())}
          />
        </DialogContent>
      </Dialog>

      {/* ── Edit Dialog ─────────────────────────────────────────────── */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {isInteraction ? 'Edit Interaction' : isPackage ? 'Edit Package' : 'Edit List'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            {/* Name */}
            <div className="space-y-2">
              <Label>Name</Label>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                maxLength={200}
              />
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label>Description</Label>
              <textarea
                className="min-h-[72px] w-full rounded-md border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                maxLength={4000}
              />
            </div>

            {/* Package-specific: Group + Tags */}
            {isPackage && (
              <>
                <div className="space-y-2">
                  <Label>Group</Label>
                  <Input
                    value={editGroup}
                    onChange={(e) => setEditGroup(e.target.value)}
                    placeholder="e.g. Lands, Strategies, Artifacts"
                    maxLength={80}
                  />
                  <p className="text-xs text-muted-foreground">
                    The browse-page section this package appears in.
                  </p>
                </div>
                <div className="space-y-2">
                  <Label>Tags</Label>
                  <ChipTypeahead
                    label=""
                    value={editTags}
                    options={availableTags}
                    onChange={setEditTags}
                    allowCustom
                  />
                  <p className="text-xs text-muted-foreground">
                    Filter tags shown on the package card (colors, types, archetypes, etc.).
                  </p>
                </div>
              </>
            )}

            {/* Folder */}
            {!isGenerated && (
              <div className="space-y-2">
                <Label>Folder</Label>
                <Input
                  value={editFolder}
                  onChange={(e) => setEditFolder(e.target.value)}
                  maxLength={80}
                />
              </div>
            )}

            {/* Visibility */}
            <div className="space-y-2">
              <Label>Visibility</Label>
              <select
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                value={editVis}
                onChange={(e) => setEditVis(e.target.value)}
              >
                <option value="PUBLIC">Public</option>
                <option value="UNLISTED">Unlisted</option>
                <option value="PRIVATE">Private</option>
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setEditOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={() =>
                  updateList.mutate({
                    id: listId,
                    name: editName,
                    description: editDesc || undefined,
                    folder: editFolder,
                    ...(isPackage
                      ? {
                          group: editGroup || undefined,
                          tags: editTags,
                        }
                      : {}),
                    visibility: editVis as any,
                  })
                }
                disabled={updateList.isLoading || !editName.trim()}
              >
                {updateList.isLoading ? 'Saving…' : 'Save'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
