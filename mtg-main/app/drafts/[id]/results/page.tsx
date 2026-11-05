'use client';

import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { trpc } from '@/lib/trpc/client';
import { calcDraft } from '@/lib/strategies/engine';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MTGCard, type ViewMode } from '@/components/mtg-card';
import {
  CardDisplayControls,
  type CardSize,
  GRID_CLASSES,
  TIMELINE_CARD_SIZES,
  SortSelect,
  sortCards,
  type SortBy,
  type SortDir,
} from '@/components/card-display-controls';
import {
  ArrowLeft,
  Trophy,
  Bot,
  User,
  Flame,
  Globe,
  Lock,
  Layers,
  Hash,
  Palette,
  Swords,
  ArrowDownUp,
  RefreshCw,
  Star,
  Shuffle,
  Hand,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Grid3X3,
  Grid2X2,
  StretchHorizontal,
  LayoutGrid,
  CheckCircle2,
  Circle,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

// ---------------------------------------------------------------------------
// Card grouping (reused from deck builder)
// ---------------------------------------------------------------------------
type GroupMode = 'pick-order' | 'color' | 'type' | 'cmc';

const COLOR_ORDER = ['W', 'U', 'B', 'R', 'G'];
const COLOR_LABELS: Record<string, string> = {
  W: 'White',
  U: 'Blue',
  B: 'Black',
  R: 'Red',
  G: 'Green',
};

function primaryColor(c: any) {
  if (!c.colors?.length) return 'Colorless';
  if (c.colors.length > 1) return 'Multicolor';
  return COLOR_LABELS[c.colors[0]] ?? c.colors[0];
}
function primaryType(c: any) {
  const t = (c.type ?? '').toLowerCase();
  if (t.includes('creature')) return 'Creature';
  if (t.includes('instant')) return 'Instant';
  if (t.includes('sorcery')) return 'Sorcery';
  if (t.includes('enchantment')) return 'Enchantment';
  if (t.includes('artifact')) return 'Artifact';
  if (t.includes('planeswalker')) return 'Planeswalker';
  if (t.includes('land')) return 'Land';
  return 'Other';
}
const TYPE_ORDER = [
  'Creature',
  'Instant',
  'Sorcery',
  'Enchantment',
  'Artifact',
  'Planeswalker',
  'Land',
  'Other',
];

function groupCards(
  cards: any[],
  mode: GroupMode,
  sort: SortBy,
  dir: SortDir
): { label: string; cards: any[] }[] {
  const sorted = sortCards(cards, sort, dir);
  if (mode === 'pick-order') return [{ label: `All (${sorted.length})`, cards: sorted }];
  if (mode === 'color') {
    const map = new Map<string, any[]>();
    const order = [...COLOR_ORDER.map((c) => COLOR_LABELS[c]!), 'Multicolor', 'Colorless'];
    for (const card of sorted) {
      const k = primaryColor(card);
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(card);
    }
    return order
      .filter((k) => map.has(k))
      .map((k) => ({ label: `${k} (${map.get(k)!.length})`, cards: map.get(k)! }));
  }
  if (mode === 'type') {
    const map = new Map<string, any[]>();
    for (const card of sorted) {
      const k = primaryType(card);
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(card);
    }
    return TYPE_ORDER.filter((k) => map.has(k)).map((k) => ({
      label: `${k} (${map.get(k)!.length})`,
      cards: map.get(k)!,
    }));
  }
  const map = new Map<number, any[]>();
  for (const card of sorted) {
    const k = Math.min(card.cmc ?? 0, 7);
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push(card);
  }
  return [...map.keys()]
    .sort((a, b) => a - b)
    .map((k) => ({
      label: k === 7 ? `7+ CMC (${map.get(k)!.length})` : `${k} CMC (${map.get(k)!.length})`,
      cards: map.get(k)!,
    }));
}

// ---------------------------------------------------------------------------
// Opening hand simulator
// ---------------------------------------------------------------------------

/** Fisher-Yates shuffle on a copy of the array */
function shuffleDeck<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Expand [{scryfallId, quantity, ...cardData}] into individual card instances */
function expandDeck(cards: any[]): any[] {
  const out: any[] = [];
  for (const c of cards) {
    const qty = c.quantity ?? 1;
    for (let i = 0; i < qty; i++) out.push({ ...c, _instance: `${c.scryfallId}-${i}` });
  }
  return out;
}

function isLand(card: any): boolean {
  return (card.type ?? '').toLowerCase().includes('land');
}

function OpeningHandSimulator({ deckId }: { deckId: string }) {
  const [open, setOpen] = useState(false);
  const [handSize, setHandSize] = useState(7);
  const [hand, setHand] = useState<any[]>([]);
  const [drawCount, setDrawCount] = useState(0);

  const { data: deck, isLoading } = trpc.users.getDeckById.useQuery(
    { id: deckId },
    { enabled: open }
  );

  const fullDeck = useMemo(() => {
    if (!deck) return [];
    return expandDeck(deck.mainboardCards ?? []);
  }, [deck]);

  const draw = useCallback(
    (size: number) => {
      const shuffled = shuffleDeck(fullDeck);
      setHand(shuffled.slice(0, size));
      setDrawCount((n) => n + 1);
    },
    [fullDeck]
  );

  // Auto-draw when deck loads
  const [autoDrawn, setAutoDrawn] = useState(false);
  if (open && fullDeck.length > 0 && !autoDrawn) {
    setAutoDrawn(true);
    draw(handSize);
  }
  // Reset auto-draw flag when closed so re-opening draws a fresh hand
  if (!open && autoDrawn) setAutoDrawn(false);

  const lands = hand.filter(isLand);
  const spells = hand.filter((c) => !isLand(c));

  return (
    <div className="mt-3 border-t pt-3">
      <button
        type="button"
        className="flex w-full items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        onClick={() => setOpen((v) => !v)}
      >
        <Hand className="h-4 w-4" />
        Opening Hand Simulator
        {open ? (
          <ChevronUp className="ml-auto h-3.5 w-3.5" />
        ) : (
          <ChevronDown className="ml-auto h-3.5 w-3.5" />
        )}
      </button>

      {open && (
        <div className="mt-3 space-y-3">
          {/* Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-muted-foreground">Hand size:</span>
              {[5, 6, 7].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    setHandSize(n);
                    draw(n);
                  }}
                  className={`rounded border px-2 py-0.5 text-xs transition-colors ${
                    handSize === n
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border text-muted-foreground hover:bg-muted'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
            <Button
              size="sm"
              variant="outline"
              className="ml-auto h-7 gap-1.5 text-xs"
              disabled={isLoading || fullDeck.length === 0}
              onClick={() => draw(handSize)}
            >
              <Shuffle className="h-3 w-3" />
              {drawCount === 0 ? 'Draw Hand' : 'New Hand'}
            </Button>
            {drawCount > 0 && (
              <Button
                size="sm"
                variant="ghost"
                className="h-7 gap-1.5 text-xs"
                onClick={() => {
                  setHand([]);
                  setDrawCount(0);
                  setAutoDrawn(false);
                }}
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </Button>
            )}
          </div>

          {isLoading && <p className="text-xs text-muted-foreground">Loading deck…</p>}

          {!isLoading && fullDeck.length === 0 && (
            <p className="text-xs italic text-muted-foreground">
              Build a deck first to simulate opening hands.
            </p>
          )}

          {hand.length > 0 && (
            <>
              {/* Stats row */}
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span>{hand.length} cards</span>
                <span className="font-medium text-green-600">
                  {lands.length} land{lands.length !== 1 ? 's' : ''}
                </span>
                <span>
                  {spells.length} spell{spells.length !== 1 ? 's' : ''}
                </span>
                <span className="ml-auto text-muted-foreground/60">
                  Hand #{drawCount} · {fullDeck.length}-card deck
                </span>
              </div>

              {/* Hand grid */}
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
                {hand.map((card, idx) => (
                  <div key={`${card._instance}-${idx}`} className="space-y-1">
                    <div
                      className={`rounded-md ring-1 ${isLand(card) ? 'ring-green-400' : 'ring-transparent'}`}
                    >
                      <MTGCard
                        name={card.name || 'Unknown'}
                        imageUrl={card.imageUrl ?? undefined}
                        manaCost={card.manaCost ?? undefined}
                        type={card.type}
                        rarity={card.rarity}
                        oracleText={card.oracleText ?? undefined}
                        showDetails={false}
                        showHoverPreview
                        viewMode="image"
                        colors={card.colors ?? []}
                      />
                    </div>
                    <p className="line-clamp-2 px-0.5 text-center text-[9px] leading-tight text-muted-foreground">
                      {card.name}
                    </p>
                  </div>
                ))}
              </div>

              {/* Mana curve of hand */}
              {spells.length > 0 &&
                (() => {
                  const byCmc: Record<number, number> = {};
                  for (const c of spells) {
                    const k = Math.min(c.cmc ?? 0, 6);
                    byCmc[k] = (byCmc[k] ?? 0) + 1;
                  }
                  const max = Math.max(...Object.values(byCmc));
                  return (
                    <div className="pt-1">
                      <p className="mb-1 text-[10px] text-muted-foreground">
                        Spell curve (this hand)
                      </p>
                      <div className="flex h-8 items-end gap-1">
                        {[0, 1, 2, 3, 4, 5, 6].map((cmc) => {
                          const count = byCmc[cmc] ?? 0;
                          const pct = max > 0 ? (count / max) * 100 : 0;
                          return (
                            <div key={cmc} className="flex flex-1 flex-col items-center gap-0.5">
                              <div
                                className="w-full rounded-sm bg-primary/70 transition-all"
                                style={{ height: `${pct}%`, minHeight: count > 0 ? '4px' : 0 }}
                              />
                              <span className="text-[8px] text-muted-foreground">
                                {cmc === 6 ? '6+' : cmc}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Per-AI participant deck panel (needs hooks so must be a component)
// ---------------------------------------------------------------------------
function AIDeckPanel({
  sessionId,
  participant,
  deckStrategies,
  canRebuild,
}: {
  sessionId: string;
  participant: any;
  deckStrategies: { name: string; description: string }[];
  canRebuild: boolean;
}) {
  const { toast } = useToast();
  const utils = trpc.useUtils();
  const [selectedStrategy, setSelectedStrategy] = useState<string>(
    participant.deckStrategy ?? 'goodstuff-v1'
  );

  const { data: deck, isLoading: deckLoading } = trpc.drafts.getDeckForParticipant.useQuery({
    participantId: participant.id,
  });

  const buildDeck = trpc.drafts.buildAIDeck.useMutation({
    onSuccess: (res) => {
      utils.drafts.getDeckForParticipant.invalidate({ participantId: participant.id });
      toast({ title: `Deck rebuilt · Score ${res.score}/100` });
    },
    onError: (err) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });

  const score: number | null = deck?.notes
    ? (() => {
        // Score is not stored separately — re-derive from notes which contain the breakdown
        // The breakdown format is "Colour consistency: X/30 · ..."
        // Instead we just show what's in archetype+notes; score is in the notes field
        // Actually notes = scoreBreakdown string; score is not persisted — show N/A for old decks
        return null;
      })()
    : null;

  const mainboardCount = Array.isArray(deck?.mainboard)
    ? (deck.mainboard as any[]).reduce((s: number, c: any) => s + (c.quantity ?? 1), 0)
    : 0;

  // Parse score from notes — format: "Colour consistency: N/30 · ..."
  // Total score = sum of the N values
  function parseScore(notes: string | null | undefined): number | null {
    if (!notes) return null;
    const matches = [...notes.matchAll(/:\s*(\d+)\/\d+/g)];
    if (!matches.length) return null;
    return matches.reduce((sum, m) => sum + parseInt(m[1]!), 0);
  }

  const parsedScore = parseScore(deck?.notes as string | null | undefined);

  return (
    <div className="mt-3 space-y-3 border-t pt-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">AI Deck</span>
          {deck?.archetype && (
            <Badge variant="outline" className="text-xs">
              {deck.archetype}
            </Badge>
          )}
          {parsedScore !== null && (
            <Badge variant="secondary" className="gap-1 text-xs">
              <Star className="h-3 w-3" />
              {parsedScore}/100
            </Badge>
          )}
          {mainboardCount > 0 && (
            <span className="text-xs text-muted-foreground">{mainboardCount} cards</span>
          )}
        </div>
        {canRebuild && (
          <div className="flex items-center gap-2">
            <Select
              value={selectedStrategy || '__auto__'}
              onValueChange={(v) => setSelectedStrategy(v === '__auto__' ? '' : v)}
            >
              <SelectTrigger className="h-7 w-44 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {deckStrategies.map((s) => (
                  <SelectItem key={s.name} value={s.name}>
                    <span className="flex flex-col">
                      <span>{s.name}</span>
                      <span className="text-[10px] text-muted-foreground">{s.description}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              size="sm"
              variant="outline"
              className="h-7 gap-1 text-xs"
              disabled={buildDeck.isLoading}
              onClick={() =>
                buildDeck.mutate({
                  sessionId,
                  participantId: participant.id,
                  deckStrategy: selectedStrategy || undefined,
                })
              }
            >
              <RefreshCw className={`h-3 w-3 ${buildDeck.isLoading ? 'animate-spin' : ''}`} />
              {deck ? 'Rebuild' : 'Build'}
            </Button>
          </div>
        )}
      </div>

      {deck?.notes && (
        <p className="text-[11px] leading-relaxed text-muted-foreground">{deck.notes as string}</p>
      )}

      {deckLoading && <p className="text-xs text-muted-foreground">Loading deck…</p>}
      {!deckLoading && !deck && (
        <p className="text-xs italic text-muted-foreground">
          No deck built yet.{canRebuild ? ' Select a strategy and click Build.' : ''}
        </p>
      )}
      {!deckLoading && deck && (
        <div className="space-y-2">
          <Button asChild variant="outline" size="sm" className="h-7 w-full gap-1.5 text-xs">
            <Link href={`/decks/${deck.id}`}>
              <Layers className="h-3.5 w-3.5" />
              View Full Deck
            </Link>
          </Button>
          <OpeningHandSimulator deckId={deck.id} />
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Human deck simulator — thin wrapper that resolves deck ID from participant
// ---------------------------------------------------------------------------
function HumanDeckSimulator({ participantId }: { participantId: string }) {
  const { data: deck } = trpc.drafts.getDeckForParticipant.useQuery({ participantId });
  if (!deck) return null;
  return <OpeningHandSimulator deckId={deck.id} />;
}

const GROUP_OPTS: { mode: GroupMode; label: string; icon: React.ReactNode }[] = [
  { mode: 'pick-order', label: 'Pick Order', icon: <Hash className="h-3 w-3" /> },
  { mode: 'color', label: 'Color', icon: <Palette className="h-3 w-3" /> },
  { mode: 'type', label: 'Type', icon: <Swords className="h-3 w-3" /> },
  { mode: 'cmc', label: 'Mana Value', icon: <ArrowDownUp className="h-3 w-3" /> },
];

// ── Pick Timeline Grid ─────────────────────────────────────────────────────
// Rows = each distinct turn (Round × Pick-in-pack), columns = participants.
// Each cell shows the card(s) picked (and burned) by that participant on that turn.

// ── Card size config for the timeline ─────────────────────────────────────
// Pixel widths come from the shared TIMELINE_CARD_SIZES constant.
type TimelineCardSize = CardSize;
const TIMELINE_SIZE_OPTS: { size: TimelineCardSize; label: string; icon: React.ReactNode }[] = [
  { size: 'sm', label: 'Small', icon: <Grid3X3 className="h-3.5 w-3.5" /> },
  { size: 'md', label: 'Medium', icon: <Grid2X2 className="h-3.5 w-3.5" /> },
  { size: 'lg', label: 'Large', icon: <StretchHorizontal className="h-3.5 w-3.5" /> },
  { size: 'xl', label: 'Extra Large', icon: <LayoutGrid className="h-3.5 w-3.5" /> },
];

// ── PackPopover ─────────────────────────────────────────────────────────────
// Click a picked card thumbnail to open a popover showing the full pack state
// at that turn: previously taken, this pick, burned, and still available.

function PackPopover({
  action,
  allPackActions,
  pack,
  participants,
  cardWidth,
}: {
  action: any;
  allPackActions: any[];
  pack: any;
  participants: any[];
  cardWidth: number;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const panelWidth = Math.max(400, cardWidth * 6 + 80);

  // Position the portal panel below the trigger, clamped to viewport
  function reposition() {
    if (!triggerRef.current) return;
    const r = triggerRef.current.getBoundingClientRect();
    const vpW = window.innerWidth;
    const vpH = window.innerHeight;
    let left = r.left + window.scrollX;
    // clamp right edge
    if (left + panelWidth > vpW + window.scrollX - 8) {
      left = vpW + window.scrollX - panelWidth - 8;
    }
    if (left < 8) left = 8;
    // prefer below, flip above if not enough room
    const panelH = Math.min(600, vpH * 0.8);
    let top = r.bottom + window.scrollY + 8;
    if (r.bottom + panelH + 8 > vpH && r.top > panelH + 8) {
      top = r.top + window.scrollY - panelH - 8;
    }
    setPos({ top, left });
  }

  const handleOpen = () => {
    if (open) {
      setOpen(false);
      return;
    }
    reposition();
    setOpen(true);
  };

  // Close on outside click, Escape, or scroll
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (
        triggerRef.current?.contains(e.target as Node) ||
        panelRef.current?.contains(e.target as Node)
      )
        return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onScroll = () => reposition();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const allCards: any[] = pack?.cards ?? [];

  const prevPickedIds = new Set<string>();
  const prevBurnedIds = new Set<string>();
  for (const a of allPackActions) {
    if (a.turnInPack >= action.turnInPack) break;
    (a.pickedCardIds ?? []).forEach((id: string) => prevPickedIds.add(id));
    (a.burnedCardIds ?? []).forEach((id: string) => prevBurnedIds.add(id));
  }

  const thisPickedIds = new Set<string>(action.pickedCardIds ?? []);
  const thisBurnedIds = new Set<string>(action.burnedCardIds ?? []);

  const thisPicked = allCards.filter((c: any) => thisPickedIds.has(c.id));
  const thisBurned = allCards.filter((c: any) => thisBurnedIds.has(c.id));
  const prevPicked = allCards.filter((c: any) => prevPickedIds.has(c.id));
  const prevBurned = allCards.filter((c: any) => prevBurnedIds.has(c.id));
  const available = allCards.filter(
    (c: any) =>
      !thisPickedIds.has(c.id) &&
      !thisBurnedIds.has(c.id) &&
      !prevPickedIds.has(c.id) &&
      !prevBurnedIds.has(c.id)
  );

  const sections: {
    label: string;
    cards: any[];
    style: 'picked' | 'burned' | 'prev' | 'available';
  }[] = [];
  if (thisPicked.length)
    sections.push({ label: 'Picked this turn', cards: thisPicked, style: 'picked' });
  if (thisBurned.length)
    sections.push({ label: 'Burned this turn', cards: thisBurned, style: 'burned' });
  if (prevPicked.length)
    sections.push({ label: 'Taken in earlier picks', cards: prevPicked, style: 'prev' });
  if (prevBurned.length)
    sections.push({ label: 'Burned earlier', cards: prevBurned, style: 'prev' });
  if (available.length)
    sections.push({ label: 'Still in pack', cards: available, style: 'available' });

  const picker = participants.find((p: any) => p.id === action.participantId);
  const pickerLabel = picker
    ? picker.isAI
      ? `AI · Seat ${picker.seatPosition + 1}`
      : (picker.user?.name ?? `Seat ${picker.seatPosition + 1}`)
    : 'Unknown';

  const thisPick = thisPicked[0];

  const panel =
    open && pos ? (
      <div
        ref={panelRef}
        className="fixed z-[9999] max-h-[600px] overflow-y-auto rounded-lg border bg-popover text-popover-foreground shadow-2xl"
        style={{ top: pos.top, left: pos.left, width: panelWidth }}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-muted/30 px-4 py-2.5">
          <div>
            <p className="text-xs font-semibold">
              Pack · Round {action.round + 1} · Pick #{action.turnInPack + 1}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {pickerLabel} · {allCards.length} cards in pack
            </p>
          </div>
          <button
            onClick={() => setOpen(false)}
            className="ml-4 text-lg leading-none text-muted-foreground hover:text-foreground"
          >
            ×
          </button>
        </div>

        {/* Sections */}
        <div className="space-y-4 p-3">
          {sections.map((section) => (
            <div key={section.label}>
              <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                {section.style === 'picked' && <CheckCircle2 className="h-3 w-3 text-green-600" />}
                {section.style === 'burned' && <Flame className="h-3 w-3 text-red-500" />}
                {section.style === 'prev' && (
                  <Circle className="h-3 w-3 text-muted-foreground/50" />
                )}
                {section.style === 'available' && <Circle className="h-3 w-3 text-blue-500" />}
                {section.label}
                <span className="font-normal opacity-60">({section.cards.length})</span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {section.cards.map((card: any) => (
                  <div key={card.id} className="group/card relative" title={card.name}>
                    {card.imageUrl ? (
                      <img
                        src={card.imageUrl}
                        alt={card.name}
                        style={{ width: cardWidth }}
                        className={[
                          'rounded border transition-transform group-hover/card:scale-105',
                          section.style === 'picked'
                            ? 'border-green-400 ring-1 ring-green-400/50'
                            : '',
                          section.style === 'burned' ? 'border-red-300 opacity-50 grayscale' : '',
                          section.style === 'prev' ? 'border-border opacity-40 grayscale' : '',
                          section.style === 'available' ? 'border-border' : '',
                        ].join(' ')}
                      />
                    ) : (
                      <div
                        style={{ width: cardWidth, height: Math.round(cardWidth * 1.4) }}
                        className={[
                          'flex items-center justify-center rounded border p-1',
                          section.style === 'picked' ? 'border-green-400 bg-green-50' : '',
                          section.style === 'burned' ? 'border-red-300 bg-red-50 opacity-50' : '',
                          section.style === 'prev' ? 'border-border bg-muted opacity-40' : '',
                          section.style === 'available' ? 'border-border bg-muted' : '',
                        ].join(' ')}
                      >
                        <span className="text-center text-[8px] leading-tight text-muted-foreground">
                          {card.name}
                        </span>
                      </div>
                    )}
                    {section.style === 'burned' && (
                      <Flame className="absolute -right-1 -top-1 h-3 w-3 text-red-500" />
                    )}
                    <div className="pointer-events-none absolute bottom-full left-1/2 z-[10000] mb-1 hidden -translate-x-1/2 group-hover/card:block">
                      <div className="whitespace-nowrap rounded border border-border bg-popover px-2 py-1 text-[11px] shadow-md">
                        {card.name}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    ) : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={handleOpen}
        className="block focus:outline-none"
        title="Click to see pack contents"
      >
        {thisPick?.imageUrl ? (
          <img
            src={thisPick.imageUrl}
            alt={thisPick.name}
            style={{ width: cardWidth }}
            className="cursor-pointer rounded border border-primary/60 shadow-sm transition-all hover:scale-105 hover:border-primary"
          />
        ) : (
          <div
            style={{ width: cardWidth, height: Math.round(cardWidth * 1.4) }}
            className="flex cursor-pointer items-center justify-center rounded border border-primary/40 bg-muted p-1 hover:bg-muted/70"
          >
            <span className="text-center text-[9px] leading-tight text-muted-foreground">
              {thisPick?.name ?? '?'}
            </span>
          </div>
        )}
      </button>
      {typeof document !== 'undefined' && panel ? createPortal(panel, document.body) : null}
    </>
  );
}

function PickTimelineGrid({
  participants,
  turnActions,
  packs,
}: {
  participants: any[];
  turnActions: any[];
  packs: any[];
}) {
  const [cardSize, setCardSize] = useState<TimelineCardSize>('md');
  const sizeOpt = TIMELINE_CARD_SIZES[cardSize];

  // Sort participants: humans first, then AI, within each group by seat
  const sortedParticipants = [...participants].sort((a, b) => {
    if (a.isAI !== b.isAI) return a.isAI ? 1 : -1;
    return a.seatPosition - b.seatPosition;
  });

  // Build a fast lookup: packId → pack
  const packById = Object.fromEntries(packs.map((p: any) => [p.id, p]));

  // Build a fast lookup: packId → turnActions sorted by turnInPack asc
  const packActionsById = useMemo(() => {
    const map = new Map<string, any[]>();
    for (const action of turnActions) {
      const arr = map.get(action.packId) ?? [];
      arr.push(action);
      map.set(action.packId, arr);
    }
    // Sort each list by turnInPack asc
    for (const [k, arr] of map)
      map.set(
        k,
        arr.slice().sort((a, b) => a.turnInPack - b.turnInPack)
      );
    return map;
  }, [turnActions]);

  // Resolve card objects from a pack given a list of DraftPackCard IDs
  function resolveCards(packId: string, cardIds: string[]): any[] {
    const pack = packById[packId];
    if (!pack) return [];
    return cardIds.map((id: string) => pack.cards.find((c: any) => c.id === id)).filter(Boolean);
  }

  // Build a map: "round:turnInPack:participantId" → action
  const actionMap = useMemo(() => {
    const map = new Map<string, any>();
    for (const action of turnActions) {
      map.set(`${action.round}:${action.turnInPack}:${action.participantId}`, action);
    }
    return map;
  }, [turnActions]);

  // Collect all distinct (round, turnInPack) pairs, ordered
  const turnKeys = Array.from(
    new Set(turnActions.map((a: any) => `${a.round}:${a.turnInPack}`))
  ).sort((a, b) => {
    const [as0, as1] = a.split(':');
    const [bs0, bs1] = b.split(':');
    const ar = parseInt(as0 ?? '0', 10),
      at = parseInt(as1 ?? '0', 10);
    const br = parseInt(bs0 ?? '0', 10),
      bt = parseInt(bs1 ?? '0', 10);
    return ar !== br ? ar - br : at - bt;
  });

  // Group turn keys by round for section headers
  const rounds: { round: number; turns: { round: number; turnInPack: number }[] }[] = [];
  for (const key of turnKeys) {
    const [ks0, ks1] = key.split(':');
    const r = parseInt(ks0 ?? '0', 10);
    const t = parseInt(ks1 ?? '0', 10);
    let group = rounds.find((g) => g.round === r);
    if (!group) {
      group = { round: r, turns: [] };
      rounds.push(group);
    }
    group.turns.push({ round: r, turnInPack: t });
  }

  if (turnKeys.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          No actions recorded yet.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex items-center gap-2">
        <span className="text-xs text-muted-foreground">Card size:</span>
        {TIMELINE_SIZE_OPTS.map((opt) => (
          <Button
            key={opt.size}
            size="sm"
            variant={cardSize === opt.size ? 'default' : 'outline'}
            className="h-7 gap-1.5 text-xs"
            onClick={() => setCardSize(opt.size)}
          >
            {opt.icon}
            {opt.label}
          </Button>
        ))}
        <span className="ml-4 text-xs text-muted-foreground">
          Click any card to see the full pack state at that pick.
        </span>
      </div>

      {rounds.map(({ round, turns }) => (
        <div key={round}>
          {/* Round header */}
          <div className="mb-3 flex items-center gap-3">
            <span className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Round {round + 1}
            </span>
            <div className="h-px flex-1 bg-border" />
          </div>

          {/* Scrollable grid for this round */}
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full min-w-max border-collapse text-sm">
              <thead>
                <tr className="border-b bg-muted/40">
                  {/* Pick # column */}
                  <th className="sticky left-0 z-10 w-16 border-r bg-muted/40 px-3 py-2 text-left text-xs font-semibold text-muted-foreground">
                    Pick
                  </th>
                  {/* One column per participant */}
                  {sortedParticipants.map((p: any) => (
                    <th
                      key={p.id}
                      className="whitespace-nowrap border-r px-3 py-2 text-left text-xs font-semibold last:border-r-0"
                    >
                      <div className="flex items-center gap-1.5">
                        {p.isAI ? (
                          <Bot className="h-3 w-3 shrink-0 text-muted-foreground" />
                        ) : (
                          <User className="h-3 w-3 shrink-0" />
                        )}
                        <span className="max-w-[120px] truncate">
                          {p.isAI
                            ? `AI · Seat ${p.seatPosition + 1}`
                            : p.user?.name || `Seat ${p.seatPosition + 1}`}
                        </span>
                        {p.isAI && p.aiStrategy && (
                          <span className="text-[10px] font-normal text-muted-foreground/70">
                            ({p.aiStrategy.replace(/-v\d+$/, '')})
                          </span>
                        )}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {turns.map(({ turnInPack }) => (
                  <tr key={turnInPack} className="border-b last:border-b-0 hover:bg-muted/20">
                    {/* Pick number — sticky */}
                    <td className="sticky left-0 z-10 border-r bg-background px-3 py-2 align-top text-xs font-medium text-muted-foreground">
                      #{turnInPack + 1}
                    </td>
                    {/* Cell per participant */}
                    {sortedParticipants.map((p: any) => {
                      const action = actionMap.get(`${round}:${turnInPack}:${p.id}`);
                      if (!action) {
                        return (
                          <td key={p.id} className="border-r px-3 py-2 align-top last:border-r-0">
                            <span className="text-xs text-muted-foreground/40">—</span>
                          </td>
                        );
                      }
                      const picked = resolveCards(action.packId, action.pickedCardIds ?? []);
                      const burned = resolveCards(action.packId, action.burnedCardIds ?? []);
                      const packActionsForThisPack = packActionsById.get(action.packId) ?? [];
                      const pack = packById[action.packId];

                      return (
                        <td key={p.id} className="border-r px-3 py-2 align-top last:border-r-0">
                          {/* Picked cards — each is a popover trigger */}
                          {picked.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {picked.map((card: any) => {
                                // Build a synthetic single-pick action for this card so PackPopover shows it correctly
                                const singleAction = { ...action, pickedCardIds: [card.id] };
                                return (
                                  <PackPopover
                                    key={card.id}
                                    action={singleAction}
                                    allPackActions={packActionsForThisPack}
                                    pack={pack}
                                    participants={participants}
                                    cardWidth={sizeOpt.pickedW}
                                  />
                                );
                              })}
                            </div>
                          )}
                          {/* Burned cards */}
                          {burned.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap gap-1">
                              {burned.map((card: any) => (
                                <div
                                  key={card.id}
                                  className="group relative"
                                  title={`Burned: ${card.name}`}
                                >
                                  {card.imageUrl ? (
                                    <img
                                      src={card.imageUrl}
                                      alt={card.name}
                                      style={{ width: sizeOpt.burnedW }}
                                      className="rounded border border-red-300 opacity-50 shadow-sm grayscale"
                                    />
                                  ) : (
                                    <div
                                      style={{
                                        width: sizeOpt.burnedW,
                                        height: Math.round(sizeOpt.burnedW * 1.4),
                                      }}
                                      className="flex items-center justify-center rounded border border-red-300 bg-red-50 p-0.5"
                                    >
                                      <span className="text-center text-[8px] leading-tight text-red-600">
                                        {card.name}
                                      </span>
                                    </div>
                                  )}
                                  <Flame className="absolute -right-1 -top-1 h-3 w-3 text-red-500" />
                                  <div className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-1 hidden -translate-x-1/2 group-hover:block">
                                    <div className="whitespace-nowrap rounded border border-red-300 bg-popover px-2 py-1 text-[11px] text-red-600 shadow-md">
                                      Burned: {card.name}
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function DraftResultsPage() {
  const params = useParams();
  const sessionId = params.id as string;
  const { toast } = useToast();
  const { data: authSession } = useSession();
  const [groupMode, setGroupMode] = useState<GroupMode>('color');
  const [viewMode, setViewMode] = useState<ViewMode>('image');
  const [cardSize, setCardSize] = useState<CardSize>('lg');
  const [sortBy, setSortBy] = useState<SortBy>('cmc');
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  const { data: session, isLoading } = trpc.drafts.getById.useQuery({ id: sessionId });
  const { data: strategies } = trpc.drafts.listStrategies.useQuery();
  const { data: deckStrategies } = trpc.drafts.listDeckStrategies.useQuery();
  const strategyDesc = Object.fromEntries((strategies ?? []).map((s) => [s.name, s.description]));

  const setVisibility = trpc.drafts.setVisibility.useMutation({
    onSuccess: (data) => {
      toast({ title: data.isPublic ? 'Draft is now public' : 'Draft is now private' });
    },
  });

  if (isLoading) {
    return (
      <div className="container py-8">
        <Skeleton className="mb-6 h-10 w-64" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="container py-8">
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">Draft session not found</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const s = session as any;
  const participants = s.participants ?? [];
  const packs = s.packs ?? [];
  const turnActions = s.turnActions ?? [];
  const isParticipant =
    participants.some((p: any) => !p.isAI && p.userId === authSession?.user?.id) ||
    s.creatorId === authSession?.user?.id;

  // Derive drafted / burned cards for each participant from turn actions + pack cards
  function getCardsForParticipant(participantId: string, type: 'picked' | 'burned') {
    const result: any[] = [];
    const myActions = turnActions.filter((a: any) => a.participantId === participantId);
    for (const action of myActions) {
      const pack = packs.find((p: any) => p.id === action.packId);
      if (!pack) continue;
      const ids: string[] = type === 'picked' ? action.pickedCardIds : action.burnedCardIds;
      for (const cardId of ids) {
        const card = pack.cards.find((c: any) => c.id === cardId);
        if (card) result.push(card);
      }
    }
    return result;
  }

  // Config calculations
  const cfg = {
    totalPlayers: s.totalPlayers ?? participants.length,
    humanPlayerCount: s.humanPlayerCount ?? 1,
    cardsPerPack: s.cardsPerPack ?? 15,
    roundCount: s.roundCount ?? 3,
    cardsSelectedPerTurn: s.cardsSelectedPerTurn ?? 1,
    cardsBurnedPerTurn: s.cardsBurnedPerTurn ?? 0,
    passingDirection: s.passingDirection ?? 'alternating',
  };
  const calc = calcDraft(cfg, s.cube?.size ?? 0);

  // Total burned across all packs
  const totalBurned = turnActions.reduce(
    (sum: number, a: any) => sum + (a.burnedCardIds?.length ?? 0),
    0
  );

  return (
    <div className="container py-8">
      {/* Header */}
      <div className="mb-8">
        <Button variant="ghost" asChild className="mb-4">
          <Link href="/drafts">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Drafts
          </Link>
        </Button>
        <div className="flex items-start justify-between">
          <div>
            <h1 className="mb-2 text-4xl font-bold">{s.cube?.name}</h1>
            <p className="text-muted-foreground">Draft Results</p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setVisibility.mutate({ id: sessionId, isPublic: !s.isPublic })}
              disabled={setVisibility.isLoading}
            >
              {s.isPublic ? (
                <>
                  <Lock className="mr-2 h-4 w-4" />
                  Make private
                </>
              ) : (
                <>
                  <Globe className="mr-2 h-4 w-4" />
                  Make public
                </>
              )}
            </Button>
          </div>
        </div>
      </div>

      {/* Summary stats */}
      <div className="mb-8 grid grid-cols-2 gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              <Trophy className="h-4 w-4" />
              Status
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Badge variant={s.status === 'COMPLETED' ? 'default' : 'secondary'}>{s.status}</Badge>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Players</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{participants.length}</div>
            <p className="text-xs text-muted-foreground">
              {cfg.humanPlayerCount} human, {calc.aiPlayerCount} AI
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Total Picks</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {turnActions.reduce((s: number, a: any) => s + (a.pickedCardIds?.length ?? 0), 0)}
            </div>
            <p className="text-xs text-muted-foreground">{calc.totalDraftedCards} expected</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              <Flame className="h-4 w-4 text-red-500" />
              Burned
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalBurned}</div>
            <p className="text-xs text-muted-foreground">{calc.totalBurnedCards} expected</p>
          </CardContent>
        </Card>
      </div>

      {/* Draft config summary */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-sm">Draft Configuration</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-x-8 gap-y-1 text-sm md:grid-cols-4">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Cards per pack</span>
              <span>{cfg.cardsPerPack}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Rounds</span>
              <span>{cfg.roundCount}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Selected per turn</span>
              <span>{cfg.cardsSelectedPerTurn}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Burned per turn</span>
              <span>{cfg.cardsBurnedPerTurn}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Turns per pack</span>
              <span>{calc.turnsPerPack}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total packs</span>
              <span>{calc.totalPacks}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Passing direction</span>
              <span>{cfg.passingDirection}</span>
            </div>
            {s.randomSeed && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Seed</span>
                <span className="font-mono text-xs">{s.randomSeed}</span>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Detailed results */}
      <Tabs defaultValue="players" className="space-y-6">
        <TabsList>
          <TabsTrigger value="players">By Player</TabsTrigger>
          <TabsTrigger value="timeline">Pick Timeline</TabsTrigger>
        </TabsList>

        {/* ── By Player ─────────────────────────────────────────────── */}
        <TabsContent value="players">
          {/* Group-by + view-mode toolbar */}
          <div className="mb-4">
            <CardDisplayControls
              cardSize={cardSize}
              onCardSizeChange={setCardSize}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
            >
              <SortSelect
                sortBy={sortBy}
                onSortChange={setSortBy}
                sortDir={sortDir}
                onSortDirChange={setSortDir}
              />
              <Separator orientation="vertical" className="mx-1 h-5" />
              <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Layers className="h-4 w-4" /> Group by:
              </span>
              {GROUP_OPTS.map((g) => (
                <Button
                  key={g.mode}
                  size="sm"
                  variant={groupMode === g.mode ? 'default' : 'outline'}
                  className="h-7 gap-1.5 text-xs"
                  onClick={() => setGroupMode(g.mode)}
                >
                  {g.icon}
                  {g.label}
                </Button>
              ))}
            </CardDisplayControls>
          </div>

          <div className="space-y-8">
            {participants
              .slice()
              .sort((a: any, b: any) => a.seatPosition - b.seatPosition)
              .map((participant: any) => {
                const drafted = getCardsForParticipant(participant.id, 'picked');
                const burned = getCardsForParticipant(participant.id, 'burned');
                const label = participant.isAI
                  ? `AI — Seat ${participant.seatPosition + 1}`
                  : participant.user?.name || `Player — Seat ${participant.seatPosition + 1}`;
                const groups = groupCards(drafted, groupMode, sortBy, sortDir);

                return (
                  <Card key={participant.id}>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        {participant.isAI ? (
                          <Bot className="h-5 w-5 text-muted-foreground" />
                        ) : (
                          <User className="h-5 w-5" />
                        )}
                        {label}
                        <Badge
                          variant={participant.isAI ? 'secondary' : 'default'}
                          className="ml-auto"
                        >
                          {drafted.length} picked
                        </Badge>
                        {burned.length > 0 && (
                          <Badge variant="outline" className="text-red-600">
                            <Flame className="mr-1 h-3 w-3" />
                            {burned.length} burned
                          </Badge>
                        )}
                        {!participant.isAI && (
                          <Button size="sm" variant="outline" asChild className="ml-2">
                            <Link href={`/drafts/${sessionId}/deck`}>Build Deck</Link>
                          </Button>
                        )}
                      </CardTitle>
                      <CardDescription>
                        <span>
                          Seat {participant.seatPosition + 1}
                          {!participant.isAI &&
                            participant.user?.name &&
                            ` · ${participant.user.name}`}
                          {participant.isAI &&
                            participant.aiStrategy &&
                            ` · ${participant.aiStrategy}`}
                        </span>
                        {participant.isAI &&
                          participant.aiStrategy &&
                          strategyDesc[participant.aiStrategy] && (
                            <span className="mt-0.5 block text-xs text-muted-foreground/70">
                              {strategyDesc[participant.aiStrategy]}
                            </span>
                          )}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      {drafted.length > 0 ? (
                        <div className="space-y-4">
                          {groups.map((group) => (
                            <div key={group.label}>
                              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                {group.label}
                              </p>
                              <div className={`grid ${GRID_CLASSES[cardSize]}`}>
                                {group.cards.map((card: any, idx: number) => (
                                  <div key={`${card.id}-${idx}`} className="relative">
                                    <MTGCard
                                      name={card.name || 'Unknown'}
                                      imageUrl={card.imageUrl ?? undefined}
                                      manaCost={card.manaCost ?? undefined}
                                      type={card.type}
                                      rarity={card.rarity}
                                      oracleText={card.oracleText ?? undefined}
                                      showDetails={false}
                                      viewMode={viewMode}
                                    />
                                    {groupMode === 'pick-order' && (
                                      <Badge
                                        className="absolute right-1 top-1 h-auto px-1 py-0 text-[10px]"
                                        variant="secondary"
                                      >
                                        {drafted.indexOf(card) + 1}
                                      </Badge>
                                    )}
                                    {card.removedFromCube && (
                                      <div className="absolute inset-x-0 bottom-0 bg-amber-500/90 py-0.5 text-center text-[9px] font-semibold leading-tight text-white">
                                        Removed from cube
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="py-4 text-center text-sm text-muted-foreground">
                          No picks recorded
                        </p>
                      )}

                      {/* AI deck panel */}
                      {participant.isAI && (
                        <AIDeckPanel
                          sessionId={sessionId}
                          participant={participant}
                          deckStrategies={deckStrategies ?? []}
                          canRebuild={isParticipant}
                        />
                      )}

                      {/* Human deck simulator */}
                      {!participant.isAI && <HumanDeckSimulator participantId={participant.id} />}
                    </CardContent>
                  </Card>
                );
              })}
          </div>
        </TabsContent>

        {/* ── Pick Timeline ─────────────────────────────────────────── */}
        <TabsContent value="timeline">
          <PickTimelineGrid participants={participants} turnActions={turnActions} packs={packs} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
