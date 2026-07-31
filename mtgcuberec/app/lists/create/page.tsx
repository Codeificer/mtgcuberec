'use client';

import { useState, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { MTGCard } from '@/components/mtg-card';
import { CardSearch } from '@/components/card-search';
import {
  ArrowLeft,
  AlertTriangle,
  Plus,
  ShieldAlert,
  List,
  Package,
  Sparkles,
  X,
} from 'lucide-react';

// ── Type picker tiles ─────────────────────────────────────────────────────────

type ListType = 'list' | 'package' | 'interaction';

const LIST_TYPES: {
  type: ListType;
  icon: React.ReactNode;
  label: string;
  description: string;
  defaultFolder: string;
  namePlaceholder: string;
}[] = [
  {
    type: 'list',
    icon: <List className="h-6 w-6" />,
    label: 'List',
    description: 'A general-purpose curated card list — staples, watchlists, budget picks, etc.',
    defaultFolder: 'shared',
    namePlaceholder: 'e.g. Budget White Weenie Staples',
  },
  {
    type: 'package',
    icon: <Package className="h-6 w-6" />,
    label: 'Package',
    description:
      'A themed bundle of cards (e.g. Shocklands) that can be added to a cube in one click.',
    defaultFolder: 'packages',
    namePlaceholder: 'e.g. Shocklands, Signets…',
  },
  {
    type: 'interaction',
    icon: <Sparkles className="h-6 w-6" />,
    label: 'Interaction',
    description:
      'A named combo or synergy between two or more cards — combos, infinite loops, locks.',
    defaultFolder: 'interactions',
    namePlaceholder: 'e.g. Splinter Twin + Deceiver Exarch',
  },
];

const INTERACTION_CATEGORIES = ['combo', 'synergy', 'infinite', 'lock', 'other'] as const;

// ── Auto-name helpers ─────────────────────────────────────────────────────────

/**
 * Derive a suggested list name from the staged cards + list type.
 * For interactions: "Card A + Card B (+ N more)"
 * For lists/packages: first card name, or first card name + "Package"
 */
function deriveName(cards: any[], listType: ListType): string {
  if (cards.length === 0) return '';
  if (listType === 'interaction') {
    const first = cards
      .slice(0, 2)
      .map((c) => c.name)
      .join(' + ');
    const extra = cards.length > 2 ? ` (+ ${cards.length - 2} more)` : '';
    return first + extra;
  }
  if (listType === 'package') {
    // If all cards share a subtype, use that (e.g. "Island" → "Basic Islands Package")
    // Otherwise just use first card name
    return cards[0].name;
  }
  return cards[0].name;
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function CreateListPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const isAdmin = (session?.user as any)?.role === 'ADMIN';

  const [listType, setListType] = useState<ListType>('list');
  const [name, setName] = useState('');
  const [nameTouched, setNameTouched] = useState(false);
  const [description, setDesc] = useState('');
  const [folder, setFolder] = useState('shared');
  const [folderTouched, setFolderTouched] = useState(false);
  const [visibility, setVis] = useState('PUBLIC');
  // interaction-only
  const [category, setCategory] = useState<(typeof INTERACTION_CATEGORIES)[number]>('synergy');
  const [tags, setTagsRaw] = useState('');
  const [error, setError] = useState('');

  // Staged cards (pre-create)
  const [stagedCards, setStagedCards] = useState<Map<string, any>>(new Map());

  // Keep folder in sync with type default when user hasn't touched it
  function pickType(t: ListType) {
    setListType(t);
    if (!folderTouched) {
      setFolder(LIST_TYPES.find((x) => x.type === t)!.defaultFolder);
    }
  }

  // Auto-update name when cards change (only when name hasn't been manually set)
  const stagedArray = Array.from(stagedCards.values());
  useEffect(() => {
    if (!nameTouched && stagedArray.length > 0) {
      setName(deriveName(stagedArray, listType));
    }
    // Also re-derive when listType changes (still only if untouched)
    if (!nameTouched && stagedArray.length === 0) {
      setName('');
    }
  }, [stagedArray.length, listType, nameTouched]);

  // ── Staged card management ────────────────────────────────────────────────

  const handleCardSelect = useCallback((card: any) => {
    setStagedCards((prev) => {
      const m = new Map(prev);
      if (m.has(card.scryfallId)) m.delete(card.scryfallId);
      else m.set(card.scryfallId, card);
      return m;
    });
  }, []);

  /** In-place swap: replace the old printing with the new one, preserving insertion order. */
  const handleVersionSwap = useCallback((oldScryfallId: string, newCard: any) => {
    setStagedCards((prev) => {
      const entries = Array.from(prev.entries());
      const idx = entries.findIndex(([k]) => k === oldScryfallId);
      if (idx === -1) return prev;
      entries[idx] = [newCard.scryfallId, newCard];
      return new Map(entries);
    });
  }, []);

  const removeStaged = useCallback((scryfallId: string) => {
    setStagedCards((prev) => {
      const m = new Map(prev);
      m.delete(scryfallId);
      return m;
    });
  }, []);

  // ── Submit: create list then bulk-add staged cards ────────────────────────

  const addCards = trpc.lists.addCards.useMutation();

  const createList = trpc.lists.create.useMutation({
    onSuccess: async (data) => {
      if (stagedCards.size > 0) {
        try {
          await addCards.mutateAsync({
            listId: data.id,
            cards: Array.from(stagedCards.values()).map((c) => ({
              scryfallId: c.scryfallId,
              name: c.name,
              meta: {},
            })),
          });
        } catch {
          // Even if add fails, navigate — user can add cards from the detail page
        }
      }
      router.push(`/lists/${data.id}`);
    },
    onError: (err) => setError(err.message),
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    createList.mutate({
      name,
      description: description || undefined,
      folder,
      visibility: visibility as any,
      listType,
      ...(listType === 'interaction'
        ? {
            category,
            tags: tags
              .split(',')
              .map((t) => t.trim())
              .filter(Boolean),
          }
        : {}),
    });
  }

  const isSaving = createList.isLoading || addCards.isLoading;
  const isValid = name.trim().length > 0;

  if (!isAdmin) {
    return (
      <div className="container flex flex-col items-center gap-4 py-24 text-center">
        <ShieldAlert className="h-12 w-12 text-muted-foreground" />
        <h1 className="text-2xl font-bold">Admin only</h1>
        <p className="text-muted-foreground">Card Lists are only accessible to administrators.</p>
      </div>
    );
  }

  const activeType = LIST_TYPES.find((x) => x.type === listType)!;

  return (
    <div className="container max-w-3xl py-10">
      <div className="mb-8">
        <Button
          variant="ghost"
          className="-ml-2 mb-4"
          onClick={() => router.push('/admin?tab=lists')}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Lists
        </Button>
        <h1 className="flex items-center gap-3 text-3xl font-bold">
          {activeType.icon}
          New {activeType.label}
        </h1>
      </div>

      {/* ── Type selector ─────────────────────────────────────────────── */}
      <div className="mb-6 grid grid-cols-3 gap-3">
        {LIST_TYPES.map(({ type, icon, label }) => (
          <button
            key={type}
            type="button"
            onClick={() => pickType(type)}
            className={[
              'flex flex-col items-center gap-2 rounded-lg border-2 px-3 py-4 text-center transition-all',
              listType === type
                ? 'border-primary bg-primary/5 text-primary'
                : 'border-border text-muted-foreground hover:border-muted-foreground/60 hover:text-foreground',
            ].join(' ')}
          >
            {icon}
            <span className="text-sm font-medium">{label}</span>
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* ── Metadata card ─────────────────────────────────────────────── */}
        <Card>
          <CardHeader>
            <CardTitle>{activeType.label} Details</CardTitle>
            <CardDescription>{activeType.description}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Name */}
            <div className="space-y-2">
              <Label htmlFor="name">
                Name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setNameTouched(true);
                }}
                onBlur={(e) => {
                  // If user cleared the field, allow auto-derive to kick back in
                  if (!e.target.value.trim()) setNameTouched(false);
                }}
                placeholder={activeType.namePlaceholder}
                maxLength={200}
                required
              />
              {!nameTouched && stagedCards.size > 0 && (
                <p className="text-xs text-muted-foreground">
                  Name auto-filled from cards — edit above to override.
                </p>
              )}
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label htmlFor="description">
                Description <span className="text-xs text-muted-foreground">(optional)</span>
              </Label>
              <textarea
                id="description"
                className="min-h-[64px] w-full rounded-md border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={description}
                onChange={(e) => setDesc(e.target.value)}
                placeholder={
                  listType === 'interaction'
                    ? 'Explain how these cards interact…'
                    : 'What is this list for?'
                }
                maxLength={4000}
              />
            </div>

            {/* Interaction-only: category + tags */}
            {listType === 'interaction' && (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Category</Label>
                  <Select value={category} onValueChange={(v) => setCategory(v as any)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {INTERACTION_CATEGORIES.map((c) => (
                        <SelectItem key={c} value={c} className="capitalize">
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="tags">
                    Tags{' '}
                    <span className="text-xs text-muted-foreground">
                      (optional, comma-separated)
                    </span>
                  </Label>
                  <Input
                    id="tags"
                    value={tags}
                    onChange={(e) => setTagsRaw(e.target.value)}
                    placeholder="token, aristocrats"
                  />
                </div>
              </div>
            )}

            {/* Folder + Visibility row */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="folder">Folder</Label>
                <Input
                  id="folder"
                  value={folder}
                  onChange={(e) => {
                    setFolder(e.target.value);
                    setFolderTouched(true);
                  }}
                  placeholder="e.g. shared, packages/lands"
                  maxLength={80}
                />
              </div>
              <div className="space-y-2">
                <Label>Visibility</Label>
                <Select value={visibility} onValueChange={setVis}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PUBLIC">Public</SelectItem>
                    <SelectItem value="UNLISTED">Unlisted</SelectItem>
                    <SelectItem value="PRIVATE">Private</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* ── Card search ───────────────────────────────────────────────── */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Cards</span>
              {stagedCards.size > 0 && (
                <Badge variant="secondary">{stagedCards.size} selected</Badge>
              )}
            </CardTitle>
            <CardDescription>
              {listType === 'interaction'
                ? 'Search and add the cards involved in this interaction.'
                : listType === 'package'
                  ? 'Search and add all cards in this package.'
                  : 'Search and add cards to this list. You can also add more after saving.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Staged card grid */}
            {stagedCards.size > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-muted-foreground">
                    {stagedCards.size} card{stagedCards.size !== 1 ? 's' : ''} staged
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 text-xs text-muted-foreground"
                    onClick={() => {
                      setStagedCards(new Map());
                      if (!nameTouched) setName('');
                    }}
                  >
                    Clear all
                  </Button>
                </div>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
                  {Array.from(stagedCards.values()).map((card: any) => (
                    <div key={card.scryfallId} className="group relative">
                      <MTGCard
                        name={card.name}
                        imageUrl={card.imageUrl ?? undefined}
                        manaCost={card.manaCost ?? undefined}
                        type={card.type ?? undefined}
                        colors={card.colors ?? []}
                        rarity={card.rarity ?? undefined}
                        showDetails
                      />
                      <button
                        type="button"
                        className="absolute right-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-destructive-foreground opacity-0 transition-opacity group-hover:opacity-100"
                        onClick={() => removeStaged(card.scryfallId)}
                        title="Remove"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Card search component */}
            <CardSearch
              onCardSelect={handleCardSelect}
              onVersionSwap={handleVersionSwap}
              onAddAll={(cards) => {
                setStagedCards((prev) => {
                  const m = new Map(prev);
                  cards.forEach((c) => m.set(c.scryfallId, c));
                  return m;
                });
              }}
              selectedCards={new Set(stagedCards.keys())}
            />
          </CardContent>
        </Card>

        {/* ── Error + submit ─────────────────────────────────────────────── */}
        {error && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="flex items-center justify-between pb-10">
          <p className="text-sm text-muted-foreground">
            {stagedCards.size > 0
              ? `${stagedCards.size} card${stagedCards.size !== 1 ? 's' : ''} will be added on save.`
              : 'You can also add cards after creating.'}
          </p>
          <Button type="submit" disabled={!isValid || isSaving} size="lg">
            <Plus className="mr-2 h-4 w-4" />
            {isSaving
              ? addCards.isLoading
                ? 'Adding cards…'
                : 'Creating…'
              : `Create ${activeType.label}`}
          </Button>
        </div>
      </form>
    </div>
  );
}
