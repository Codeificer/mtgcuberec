'use client';

import { useState, useMemo, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import { MTGCard, CardTextView, type ViewMode } from '@/components/mtg-card';
import { CardDisplayControls, DRAFT_DECK_GRID_CLASSES, type CardSize, SortSelect, sortCards, type SortBy, type SortDir } from '@/components/card-display-controls';
import {
  ArrowLeft,
  Save,
  LayoutGrid,
  List,
  Shuffle,
  ArrowDownUp,
  Palette,
  Swords,
  Hash,
  Plus,
  Minus,
  Sprout,
  Wand2,
  Download,
  FileSpreadsheet,
  FileText,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { CardSearch } from '@/components/card-search';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { formatDeckExport, ExportFormat } from '@/lib/deck-export';

// ---------------------------------------------------------------------------
// Basic lands — canonical Scryfall IDs (Unstable full-art basics, widely used)
// Using the most-recognisable standard art from M21.
// ---------------------------------------------------------------------------
type BasicLand = {
  name: string;
  scryfallId: string;
  imageUrl: string;
  colors: string[];
  symbol: string;
};

// IDs sourced directly from this app's CardCache — real printings, real images.
const BASIC_LANDS: BasicLand[] = [
  {
    name: 'Plains',
    scryfallId: '0095225d-ba7d-4ccc-b730-1bed46c840eb',
    imageUrl: 'https://cards.scryfall.io/normal/front/0/0/0095225d-ba7d-4ccc-b730-1bed46c840eb.jpg',
    colors: ['W'],
    symbol: 'W',
  },
  {
    name: 'Island',
    scryfallId: '001eb913-2afe-4d7d-89a1-7c35de92d702',
    imageUrl: 'https://cards.scryfall.io/normal/front/0/0/001eb913-2afe-4d7d-89a1-7c35de92d702.jpg',
    colors: ['U'],
    symbol: 'U',
  },
  {
    name: 'Swamp',
    scryfallId: '004e232c-ea3d-4a8c-bf16-234ac09e4567',
    imageUrl: 'https://cards.scryfall.io/normal/front/0/0/004e232c-ea3d-4a8c-bf16-234ac09e4567.jpg',
    colors: ['B'],
    symbol: 'B',
  },
  {
    name: 'Mountain',
    scryfallId: '013d50da-98c2-4f33-b478-7c6230f0267e',
    imageUrl: 'https://cards.scryfall.io/normal/front/0/1/013d50da-98c2-4f33-b478-7c6230f0267e.jpg',
    colors: ['R'],
    symbol: 'R',
  },
  {
    name: 'Forest',
    scryfallId: '0000419b-0bba-4488-8f7a-6194544ce91e',
    imageUrl: 'https://pub-86dbd0272267486fa60a37544a68986a.r2.dev/card-images/0000419b-0bba-4488-8f7a-6194544ce91e.jpg',
    colors: ['G'],
    symbol: 'G',
  },
];

// Stepper row colours — vivid enough to be unambiguous at a glance
const LAND_BG: Record<string, { row: string; count: string; btn: string }> = {
  W: { row: 'bg-amber-100  border-amber-400',  count: 'text-amber-900  font-black', btn: 'text-amber-800  hover:bg-amber-200' },
  U: { row: 'bg-blue-600   border-blue-700',   count: 'text-white      font-black', btn: 'text-blue-100   hover:bg-blue-500' },
  B: { row: 'bg-gray-900   border-gray-600',   count: 'text-white      font-black', btn: 'text-gray-200   hover:bg-gray-700' },
  R: { row: 'bg-red-500    border-red-600',    count: 'text-white      font-black', btn: 'text-red-100    hover:bg-red-400' },
  G: { row: 'bg-green-600  border-green-700',  count: 'text-white      font-black', btn: 'text-green-100  hover:bg-green-500' },
};

// ---------------------------------------------------------------------------
// Land suggestion — pip-proportional distribution using largest-remainder method
// ---------------------------------------------------------------------------
const COLOUR_SYMBOLS = new Set(['W', 'U', 'B', 'R', 'G']);
const LAND_FOR_COLOUR: Record<string, string> = {
  W: 'Plains', U: 'Island', B: 'Swamp', R: 'Mountain', G: 'Forest',
};

/**
 * Parse mana cost pips from a Scryfall mana cost string like "{2}{W}{W}{U}".
 * Hybrid pips like "{W/U}" contribute 0.5 to each colour.
 * Generic mana ({N}), colourless ({C}), and X are ignored.
 * Returns a map of colour → pip count (float).
 */
function countPips(manaCost: string | null): Map<string, number> {
  const tally = new Map<string, number>();
  if (!manaCost) return tally;
  const tokens = manaCost.match(/\{[^}]+\}/g) ?? [];
  for (const token of tokens) {
    const inner = token.slice(1, -1); // strip { }
    const parts = inner.split('/');
    const coloured = parts.filter(p => COLOUR_SYMBOLS.has(p));
    if (coloured.length === 0) continue;
    const share = 1 / coloured.length;
    for (const c of coloured) {
      tally.set(c, (tally.get(c) ?? 0) + share);
    }
  }
  return tally;
}

/**
 * Given the mainboard cards and the number of land slots available,
 * return a suggested land distribution keyed by land name.
 * Uses the largest-remainder method so the counts always sum exactly to `slots`.
 */
function suggestLands(cards: DraftCard[], slots: number): Record<string, number> {
  if (slots <= 0) return { Plains: 0, Island: 0, Swamp: 0, Mountain: 0, Forest: 0 };

  // Aggregate pips across all mainboard cards
  const totals = new Map<string, number>();
  for (const card of cards) {
    for (const [colour, count] of countPips(card.manaCost)) {
      totals.set(colour, (totals.get(colour) ?? 0) + count);
    }
  }

  // Only distribute lands for colours that actually appear in the pip pool
  const activeColours = [...totals.entries()].filter(([, v]) => v > 0);
  if (activeColours.length === 0) {
    // No coloured pips — can't suggest; return zeros
    return { Plains: 0, Island: 0, Swamp: 0, Mountain: 0, Forest: 0 };
  }

  const pipTotal = activeColours.reduce((s, [, v]) => s + v, 0);

  // Compute raw (fractional) allocations
  const raw = activeColours.map(([colour, pips]) => ({
    colour,
    landName: LAND_FOR_COLOUR[colour]!,
    exact: (pips / pipTotal) * slots,
  }));

  // Floor everything, collect remainders
  let distributed = 0;
  const floored = raw.map(r => {
    const f = Math.floor(r.exact);
    distributed += f;
    return { ...r, floored: f, remainder: r.exact - f };
  });

  // Distribute leftover slots by largest remainder
  const leftover = slots - distributed;
  floored.sort((a, b) => b.remainder - a.remainder);
  for (let i = 0; i < leftover; i++) {
    floored[i]!.floored += 1;
  }

  const result: Record<string, number> = {
    Plains: 0, Island: 0, Swamp: 0, Mountain: 0, Forest: 0,
  };
  for (const { landName, floored: qty } of floored) {
    result[landName] = qty;
  }
  return result;
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
type DraftCard = {
  id: string;
  scryfallId: string;
  name: string;
  imageUrl: string | null;
  manaCost: string | null;
  cmc: number;
  colors: string[];
  colorIdentity: string[];
  type: string;
  oracleText: string | null;
  rarity: string;
  removedFromCube?: boolean;
};

type GroupMode = 'pick-order' | 'color' | 'type' | 'cmc';

// ---------------------------------------------------------------------------
// Grouping helpers
// ---------------------------------------------------------------------------
const COLOR_ORDER = ['W', 'U', 'B', 'R', 'G'];
const COLOR_LABELS: Record<string, string> = {
  W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green',
};

function primaryColor(card: DraftCard): string {
  if (card.colors.length === 0) return 'Colorless';
  if (card.colors.length > 1) return 'Multicolor';
  return COLOR_LABELS[card.colors[0]!] ?? card.colors[0]!;
}

function primaryType(card: DraftCard): string {
  const t = card.type.toLowerCase();
  if (t.includes('creature')) return 'Creature';
  if (t.includes('instant')) return 'Instant';
  if (t.includes('sorcery')) return 'Sorcery';
  if (t.includes('enchantment')) return 'Enchantment';
  if (t.includes('artifact')) return 'Artifact';
  if (t.includes('planeswalker')) return 'Planeswalker';
  if (t.includes('land')) return 'Land';
  return 'Other';
}

const TYPE_ORDER = ['Creature', 'Instant', 'Sorcery', 'Enchantment', 'Artifact', 'Planeswalker', 'Land', 'Other'];

function groupCards(cards: DraftCard[], mode: GroupMode, sort: SortBy, dir: SortDir): { label: string; cards: DraftCard[] }[] {
  const sorted = sortCards(cards, sort, dir);
  if (mode === 'pick-order') {
    return [{ label: `All Cards (${sorted.length})`, cards: sorted }];
  }
  if (mode === 'color') {
    const map = new Map<string, DraftCard[]>();
    const order = [...COLOR_ORDER.map(c => COLOR_LABELS[c]!), 'Multicolor', 'Colorless'];
    for (const card of sorted) {
      const key = primaryColor(card);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(card);
    }
    return order.filter(k => map.has(k)).map(k => ({ label: `${k} (${map.get(k)!.length})`, cards: map.get(k)! }));
  }
  if (mode === 'type') {
    const map = new Map<string, DraftCard[]>();
    for (const card of sorted) {
      const key = primaryType(card);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(card);
    }
    return TYPE_ORDER.filter(k => map.has(k)).map(k => ({ label: `${k} (${map.get(k)!.length})`, cards: map.get(k)! }));
  }
  // cmc
  const map = new Map<number, DraftCard[]>();
  for (const card of sorted) {
    const key = Math.min(card.cmc, 7);
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(card);
  }
  return [...map.keys()].sort((a, b) => a - b).map(k => ({
    label: k === 7 ? `7+ CMC (${map.get(k)!.length})` : `${k} CMC (${map.get(k)!.length})`,
    cards: map.get(k)!,
  }));
}

function deriveColors(cards: DraftCard[]): string[] {
  const set = new Set<string>();
  for (const c of cards) for (const color of c.colors) set.add(color);
  return COLOR_ORDER.filter(c => set.has(c));
}

// ---------------------------------------------------------------------------
// Small card tile used inside groups
// ---------------------------------------------------------------------------

function CardTile({
  card,
  badge,
  actionLabel,
  actionVariant,
  onAction,
  size = 'md',
  viewMode = 'image',
}: {
  card: DraftCard;
  badge?: string;
  actionLabel: string;
  actionVariant: 'default' | 'outline' | 'secondary' | 'destructive';
  onAction: () => void;
  size?: CardSize;
  viewMode?: ViewMode;
}) {
  // xl image mode: show full card with details panel + hover disabled (card is big enough)
  if (size === 'xl' && viewMode === 'image') {
    return (
      <div className="flex flex-col gap-1.5">
        <div className="relative">
          <MTGCard
            name={card.name}
            imageUrl={card.imageUrl ?? undefined}
            manaCost={card.manaCost ?? undefined}
            type={card.type}
            colors={card.colors}
            rarity={card.rarity}
            oracleText={card.oracleText ?? undefined}
            showDetails
            showHoverPreview={false}
          />
          {badge && (
            <Badge className="absolute top-1 left-1 text-[10px] px-1 py-0 h-auto" variant="secondary">
              {badge}
            </Badge>
          )}
          {card.removedFromCube && (
            <div className="absolute bottom-0 inset-x-0 bg-amber-500/90 text-white text-[9px] font-semibold text-center py-0.5 leading-tight">
              Removed from cube
            </div>
          )}
        </div>
        <Button size="sm" variant={actionVariant} className="h-7 text-xs px-2" onClick={onAction}>
          {actionLabel}
        </Button>
      </div>
    );
  }

  // text mode: CardTextView scales the same way image cards do
  if (viewMode === 'text') {
    return (
      <div className="flex flex-col gap-1">
        <div className="relative">
          <CardTextView
            name={card.name}
            manaCost={card.manaCost ?? undefined}
            type={card.type}
            colors={card.colors}
            rarity={card.rarity}
            oracleText={card.oracleText ?? undefined}
          />
          {badge && (
            <Badge className="absolute top-1 left-1 text-[10px] px-1 py-0 h-auto" variant="secondary">
              {badge}
            </Badge>
          )}
          {card.removedFromCube && (
            <div className="absolute bottom-0 inset-x-0 bg-amber-500/90 text-white text-[9px] font-semibold text-center py-0.5 leading-tight">
              Removed from cube
            </div>
          )}
        </div>
        {/* Show name label below on sm (text box is small); always show mana on lg/xl */}
        {size !== 'sm' && (
          <p className="text-[11px] text-center font-medium leading-tight line-clamp-1 px-0.5">{card.name}</p>
        )}
        {(size === 'lg' || size === 'xl') && (
          <p className="text-[10px] text-center text-muted-foreground leading-tight line-clamp-1 px-0.5">{card.manaCost ?? '—'}</p>
        )}
        <Button
          size="sm"
          variant={actionVariant}
          className={size === 'sm' ? 'h-5 text-[9px] px-0.5' : size === 'xl' ? 'h-7 text-xs px-2' : size === 'lg' ? 'h-7 text-xs px-2' : 'h-6 text-[10px] px-1'}
          onClick={onAction}
        >
          {actionLabel}
        </Button>
      </div>
    );
  }

  // image mode (sm / md / lg) — hover preview enabled
  return (
    <div className="flex flex-col gap-1">
      <div className="relative">
        <MTGCard
          name={card.name}
          imageUrl={card.imageUrl ?? undefined}
          manaCost={card.manaCost ?? undefined}
          type={card.type}
          colors={card.colors}
          rarity={card.rarity}
          oracleText={card.oracleText ?? undefined}
          showDetails={false}
        />
        {badge && (
          <Badge className="absolute top-1 left-1 text-[10px] px-1 py-0 h-auto" variant="secondary">
            {badge}
          </Badge>
        )}
        {card.removedFromCube && (
          <div className="absolute bottom-0 inset-x-0 bg-amber-500/90 text-white text-[9px] font-semibold text-center py-0.5 leading-tight">
            Removed from cube
          </div>
        )}
      </div>
      {size !== 'sm' && (
        <p className="text-[11px] text-center font-medium leading-tight line-clamp-1 px-0.5">{card.name}</p>
      )}
      {size === 'lg' && (
        <p className="text-[10px] text-center text-muted-foreground leading-tight line-clamp-1 px-0.5">{card.manaCost ?? '—'}</p>
      )}
      <Button
        size="sm"
        variant={actionVariant}
        className={size === 'sm' ? 'h-5 text-[9px] px-0.5' : size === 'lg' ? 'h-7 text-xs px-2' : 'h-6 text-[10px] px-1'}
        onClick={onAction}
      >
        {actionLabel}
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------
export default function DeckBuilderPage() {
  const params = useParams();
  const router = useRouter();
  const { data: authSession } = useSession();
  const sessionId = params.id as string;
  const { toast } = useToast();

  const [deckName, setDeckName] = useState('');
  const [deckNotes, setDeckNotes] = useState('');
  const [mainboard, setMainboard] = useState<DraftCard[]>([]);
  const [sideboard, setSideboard] = useState<DraftCard[]>([]);
  const [initialized, setInitialized] = useState(false);
  const [groupMode, setGroupMode] = useState<GroupMode>('color');
  const [cardSize, setCardSize] = useState<CardSize>('lg');
  const [viewMode, setViewMode] = useState<ViewMode>('image');
  const [sortBy, setSortBy] = useState<SortBy>('cmc');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  // Basic land quantities keyed by land name
  const [lands, setLands] = useState<Record<string, number>>({
    Plains: 0, Island: 0, Swamp: 0, Mountain: 0, Forest: 0,
  });
  const [addCardModalOpen, setAddCardModalOpen] = useState(false);
  const [addCardTargetBoard, setAddCardTargetBoard] = useState<'main' | 'side'>('main');

  const { data: session, isLoading } = trpc.drafts.getById.useQuery({ id: sessionId });

  // ── Initialize mainboard from this user's draft picks ──────────────────
  useEffect(() => {
    if (!session || initialized) return;
    const s = session as any;
    const userId = authSession?.user?.id;
    const myParticipant = s.participants?.find((p: any) =>
      !p.isAI && (userId ? p.userId === userId : true),
    );
    if (!myParticipant) return;

    const picked: DraftCard[] = [];
    for (const action of (s.turnActions ?? [])) {
      if (action.participantId !== myParticipant.id) continue;
      const pack = (s.packs ?? []).find((p: any) => p.id === action.packId);
      if (!pack) continue;
      for (const cardId of action.pickedCardIds) {
        const card = (pack.cards ?? []).find((c: any) => c.id === cardId);
        if (card) picked.push(card as DraftCard);
      }
    }
    setMainboard(picked);
    setInitialized(true);
  }, [session, initialized, authSession]);

  const saveDeck = trpc.users.saveDeck.useMutation({
    onSuccess: () => {
      toast({ title: 'Deck saved!' });
      router.push(`/drafts/${sessionId}/results`);
    },
    onError: (err) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });

  // ── All hooks must be above every early return ───────────────────────────
  const mainGroups = useMemo(() => groupCards(mainboard, groupMode, sortBy, sortDir), [mainboard, groupMode, sortBy, sortDir]);
  const sideGroups = useMemo(() => groupCards(sideboard, 'color', sortBy, sortDir), [sideboard, sortBy, sortDir]);

  const landCount = BASIC_LANDS.reduce((sum, l) => sum + (lands[l.name] ?? 0), 0);

  const adjustLand = (name: string, delta: number) =>
    setLands(prev => ({ ...prev, [name]: Math.max(0, (prev[name] ?? 0) + delta) }));

  const handleSave = () => {
    if (!deckName.trim()) {
      toast({ title: 'Enter a deck name', variant: 'destructive' });
      return;
    }
    // Drafted cards each as quantity 1, then append lands with their quantities
    const landEntries = BASIC_LANDS
      .filter(l => (lands[l.name] ?? 0) > 0)
      .map(l => ({ scryfallId: l.scryfallId, quantity: lands[l.name]! }));
    saveDeck.mutate({
      name: deckName.trim(),
      description: deckNotes || undefined,
      mainboard: [
        ...mainboard.map(c => ({ scryfallId: c.scryfallId, quantity: 1 })),
        ...landEntries,
      ],
      sideboard: sideboard.map(c => ({ scryfallId: c.scryfallId, quantity: 1 })),
      colors: deriveColors(mainboard),
    });
  };

  const moveToSideboard = (card: DraftCard) => {
    setMainboard(prev => prev.filter(c => c.id !== card.id));
    setSideboard(prev => [...prev, card]);
  };

  const moveToMainboard = (card: DraftCard) => {
    setSideboard(prev => prev.filter(c => c.id !== card.id));
    setMainboard(prev => [...prev, card]);
  };

  const handleSuggestLands = () => {
    const s = session as any;
    const size: number | null = s?.deckSize ?? null;
    if (!size) {
      toast({ title: 'No deck size set', description: 'Set a deck size to use land suggestion.', variant: 'destructive' });
      return;
    }
    const landSlots = size - mainboard.length;
    if (landSlots <= 0) {
      toast({ title: 'No room for lands', description: 'Your mainboard is already at or above the deck size.', variant: 'destructive' });
      return;
    }
    setLands(suggestLands(mainboard, landSlots));
  };

  const handleAddArbitraryCard = (card: any) => {
    const newCard: any = {
      id: `custom-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      name: card.name,
      scryfallId: card.scryfallId,
      manaCost: card.manaCost ?? null,
      cmc: typeof card.cmc === 'number' ? card.cmc : 0,
      colors: Array.isArray(card.colors) ? card.colors : [],
      type: card.type ?? '',
      rarity: card.rarity ?? 'common',
      imageUrl: card.imageUrl ?? null,
      set: card.set ?? '',
      collectorNumber: card.collectorNumber ?? '',
    };

    if (addCardTargetBoard === 'main') {
      setMainboard(prev => [...prev, newCard]);
      toast({ title: `Added ${card.name} to mainboard` });
    } else {
      setSideboard(prev => [...prev, newCard]);
      toast({ title: `Added ${card.name} to sideboard` });
    }
    setAddCardModalOpen(false);
  };

  const handleExportDeck = (format: ExportFormat) => {
    const landEntries = BASIC_LANDS
      .filter(l => (lands[l.name] ?? 0) > 0)
      .map(l => ({ name: l.name, quantity: lands[l.name]!, set: 'M21', collectorNumber: '1' }));

    const mainCards = [
      ...mainboard.map((c: any) => ({ name: c.name, quantity: 1, set: c.set, collectorNumber: c.collectorNumber })),
      ...landEntries,
    ];

    const sideCards = sideboard.map((c: any) => ({
      name: c.name,
      quantity: 1,
      set: c.set,
      collectorNumber: c.collectorNumber,
    }));

    const result = formatDeckExport(
      {
        name: deckName.trim() || `${s?.cube?.name ?? 'Draft'} Deck`,
        mainboard: mainCards,
        sideboard: sideCards,
      },
      format
    );

    const blob = new Blob([result.content], { type: result.mimeType });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = result.filename;
    a.click();
  };

  // ── Loading / error ─────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="container py-8 max-w-7xl">
        <Skeleton className="h-10 w-48 mb-6" />
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {[...Array(12)].map((_, i) => <Skeleton key={i} className="aspect-[5/7]" />)}
        </div>
      </div>
    );
  }
  if (!session) {
    return (
      <div className="container py-8">
        <Card><CardContent className="py-12 text-center text-muted-foreground">Draft not found</CardContent></Card>
      </div>
    );
  }

  const s = session as any;
  const deckSize: number | null = s.deckSize ?? null;
  const mainCount = mainboard.length + landCount;
  const sideCount = sideboard.length;
  const total = mainCount + sideCount;
  const deckProgress = deckSize ? Math.min(100, (mainCount / deckSize) * 100) : null;
  const deckMet = deckSize ? mainCount >= deckSize : true;

  const GROUPS: { mode: GroupMode; label: string; icon: React.ReactNode }[] = [
    { mode: 'pick-order', label: 'Pick Order', icon: <Hash className="h-3.5 w-3.5" /> },
    { mode: 'color',      label: 'Color',      icon: <Palette className="h-3.5 w-3.5" /> },
    { mode: 'type',       label: 'Type',       icon: <Swords className="h-3.5 w-3.5" /> },
    { mode: 'cmc',        label: 'Mana Value', icon: <ArrowDownUp className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="container py-8 max-w-7xl">
      {/* ── Header ───────────────────────────────────────────────────────── */}
      <div className="mb-6">
        <Button variant="ghost" asChild className="mb-4 -ml-2">
          <Link href={`/drafts/${sessionId}/results`}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Results
          </Link>
        </Button>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">{s.cube?.name} — Deck Builder</h1>
            <p className="text-muted-foreground text-sm mt-1">
              {total} card{total !== 1 ? 's' : ''} drafted · mainboard {mainCount} · sideboard {sideCount}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {/* Export Deck */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="lg" className="gap-1.5">
                  <Download className="h-4 w-4" />
                  Export Deck
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => handleExportDeck('arena')}>
                  MTG Arena Format (.txt)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExportDeck('forge')}>
                  Forge Deck (.dck)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExportDeck('xmage')}>
                  XMage Deck (.dck)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExportDeck('mtgo')}>
                  MTGO Format (.txt)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExportDeck('cockatrice')}>
                  Cockatrice Format (.txt)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExportDeck('text')}>
                  Card Names Only
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <Button onClick={handleSave} disabled={saveDeck.isLoading || !deckMet} size="lg">
              <Save className="h-4 w-4 mr-2" />
              {saveDeck.isLoading ? 'Saving…' : 'Save Deck'}
            </Button>
          </div>
        </div>
      </div>

      {/* ── Deck info + progress ──────────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <Card>
          <CardContent className="pt-4 space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="deckName">Deck Name *</Label>
              <Input
                id="deckName"
                placeholder="Name your deck…"
                value={deckName}
                onChange={e => setDeckName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="deckNotes">Notes (optional)</Label>
              <Textarea
                id="deckNotes"
                placeholder="Strategy, archetype, notes…"
                value={deckNotes}
                onChange={e => setDeckNotes(e.target.value)}
                rows={2}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4 space-y-4">
            {/* Stat row */}
            <div className="grid grid-cols-3 divide-x text-center">
              <div className="pr-4">
                <div className="text-2xl font-bold tabular-nums">{mainCount}</div>
                <p className="text-xs text-muted-foreground">Mainboard</p>
              </div>
              <div className="px-4">
                <div className="text-2xl font-bold tabular-nums">{sideCount}</div>
                <p className="text-xs text-muted-foreground">Sideboard</p>
              </div>
              <div className="pl-4">
                <div className="text-2xl font-bold tabular-nums">{total}</div>
                <p className="text-xs text-muted-foreground">Total picked</p>
              </div>
            </div>

            {/* Deck-size progress */}
            {deckSize && (
              <>
                <Separator />
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Deck size requirement</span>
                    <span className={`font-semibold tabular-nums ${deckMet ? 'text-green-600' : 'text-destructive'}`}>
                      {mainCount} / {deckSize}
                    </span>
                  </div>
                  <Progress value={deckProgress!} className="h-2" />
                  {!deckMet && (
                    <p className="text-xs text-destructive">
                      Move {deckSize - mainCount} more card{deckSize - mainCount !== 1 ? 's' : ''} from sideboard to mainboard.
                    </p>
                  )}
                  {deckMet && (
                    <p className="text-xs text-green-600">Deck size requirement met.</p>
                  )}
                </div>
              </>
            )}

            {/* Color pips */}
            <div className="flex flex-wrap gap-1 pt-1">
              {deriveColors(mainboard).map(c => (
                <Badge key={c} variant="outline" className="text-xs px-2">
                  {COLOR_LABELS[c] ?? c}
                </Badge>
              ))}
              {deriveColors(mainboard).length === 0 && (
                <span className="text-xs text-muted-foreground">No colors yet</span>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ── Toolbar ──────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <CardDisplayControls
          cardSize={cardSize}
          onCardSizeChange={setCardSize}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
        >
          <SortSelect sortBy={sortBy} onSortChange={setSortBy} sortDir={sortDir} onSortDirChange={setSortDir} />
          <Separator orientation="vertical" className="h-5 mx-1" />
          <span className="text-sm text-muted-foreground mr-1 flex items-center gap-1">
            <LayoutGrid className="h-4 w-4" /> Group by:
          </span>
          {GROUPS.map(g => (
            <Button
              key={g.mode}
              size="sm"
              variant={groupMode === g.mode ? 'default' : 'outline'}
              className="h-7 gap-1.5 text-xs"
              onClick={() => setGroupMode(g.mode)}
            >
              {g.icon}{g.label}
            </Button>
          ))}
        </CardDisplayControls>

        <Button
          size="sm"
          variant="ghost"
          className="h-7 gap-1.5 text-xs ml-auto text-muted-foreground"
          onClick={() => {
            setMainboard([...mainboard, ...sideboard]);
            setSideboard([]);
          }}
        >
          <Shuffle className="h-3.5 w-3.5" />
          Move all to mainboard
        </Button>
      </div>

      {/* ── Basic Lands ──────────────────────────────────────────────────── */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Sprout className="h-4 w-4 text-green-600" />
            Basic Lands
            {landCount > 0 && <Badge variant="secondary" className="ml-1">{landCount}</Badge>}
          </h2>
          <Button
            size="sm"
            variant="outline"
            className="h-7 gap-1.5 text-xs"
            onClick={handleSuggestLands}
            title="Suggest lands based on mana pip distribution"
          >
            <Wand2 className="h-3.5 w-3.5" />
            Suggest Lands
          </Button>
        </div>
        <div className="grid grid-cols-5 gap-3">
          {BASIC_LANDS.map(land => {
            const qty = lands[land.name] ?? 0;
            return (
              <div key={land.name} className="flex flex-col gap-1.5">
                {/* Card face — image or text depending on viewMode */}
                <div className="relative">
                  {viewMode === 'text' ? (
                    <CardTextView
                      name={land.name}
                      type="Basic Land"
                      colors={land.colors}
                      rarity="common"
                    />
                  ) : (
                    <div className="aspect-[5/7] rounded-lg overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={land.imageUrl}
                        alt={land.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  {qty > 0 && (
                    <div className="absolute inset-0 rounded-lg bg-black/40 flex items-center justify-center pointer-events-none">
                      <span className="text-white text-2xl font-bold tabular-nums drop-shadow">{qty}</span>
                    </div>
                  )}
                </div>
                {/* Name + stepper */}
                <p className="text-[11px] text-center font-semibold leading-tight">{land.name}</p>
                {(() => {
                  const theme = LAND_BG[land.symbol] ?? LAND_BG['W']!;
                  return (
                    <div className={`flex items-center justify-between rounded-md border-2 px-1 py-1 ${theme.row}`}>
                      <button
                        type="button"
                        className={`w-6 h-6 flex items-center justify-center rounded transition-colors ${theme.btn}`}
                        onClick={() => adjustLand(land.name, -1)}
                        disabled={qty === 0}
                        aria-label={`Remove ${land.name}`}
                      >
                        <Minus className="h-3.5 w-3.5" strokeWidth={3} />
                      </button>
                      <span className={`text-sm tabular-nums w-6 text-center ${theme.count}`}>{qty}</span>
                      <button
                        type="button"
                        className={`w-6 h-6 flex items-center justify-center rounded transition-colors ${theme.btn}`}
                        onClick={() => adjustLand(land.name, 1)}
                        aria-label={`Add ${land.name}`}
                      >
                        <Plus className="h-3.5 w-3.5" strokeWidth={3} />
                      </button>
                    </div>
                  );
                })()}
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Mainboard ────────────────────────────────────────────────────── */}
      <div className="mb-10">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <List className="h-4 w-4" />
            Mainboard
            <Badge variant="secondary" className="ml-1">{mainboard.length}</Badge>
            {deckSize && (
              <span className="text-sm text-muted-foreground font-normal">
                (requires {deckSize})
              </span>
            )}
          </h2>
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-xs gap-1"
            onClick={() => {
              setAddCardTargetBoard('main');
              setAddCardModalOpen(true);
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            Add Arbitrary Card
          </Button>
        </div>

        {mainboard.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-muted-foreground text-sm">
              No cards in mainboard. Move cards from the sideboard.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {mainGroups.map(group => (
              <div key={group.label}>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                  {group.label}
                </p>
                <div className={`grid ${DRAFT_DECK_GRID_CLASSES[cardSize]}`}>
                  {group.cards.map((card, idx) => (
                    <CardTile
                      key={`${card.id}-${idx}`}
                      card={card}
                      size={cardSize}
                      viewMode={viewMode}
                      badge={groupMode === 'pick-order'
                        ? String(mainboard.indexOf(card) + 1)
                        : undefined}
                      actionLabel="→ Side"
                      actionVariant="outline"
                      onAction={() => moveToSideboard(card)}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Sideboard ────────────────────────────────────────────────────── */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <List className="h-4 w-4 opacity-40" />
            Sideboard
            <Badge variant="outline" className="ml-1">{sideCount}</Badge>
          </h2>
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-xs gap-1"
            onClick={() => {
              setAddCardTargetBoard('side');
              setAddCardModalOpen(true);
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            Add Arbitrary Card
          </Button>
        </div>

        {sideboard.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground text-sm">
              No cards in sideboard. Move cards here from the mainboard.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {sideGroups.map(group => (
              <div key={group.label}>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                  {group.label}
                </p>
                <div className={`grid ${DRAFT_DECK_GRID_CLASSES[cardSize]}`}>
                  {group.cards.map((card, idx) => (
                    <CardTile
                      key={`${card.id}-${idx}`}
                      card={card}
                      size={cardSize}
                      viewMode={viewMode}
                      actionLabel="← Main"
                      actionVariant="secondary"
                      onAction={() => moveToMainboard(card)}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Add Arbitrary Card Modal ── */}
      <Dialog open={addCardModalOpen} onOpenChange={setAddCardModalOpen}>
        <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add Non-Drafted Card to {addCardTargetBoard === 'main' ? 'Mainboard' : 'Sideboard'}</DialogTitle>
            <DialogDescription>
              Search any card in Magic: The Gathering to add it to your draft deck (e.g. Lore Seeker cards, Conspiracy cards, tokens, custom test additions).
            </DialogDescription>
          </DialogHeader>

          <div className="py-2">
            <CardSearch onCardSelect={handleAddArbitraryCard} />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
