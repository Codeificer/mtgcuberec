'use client';

import { useState, useMemo, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import { Card, CardContent } from '@/components/ui/card';
import { MTGCard } from '@/components/mtg-card';
import { ArrowLeft, Hand, RefreshCw, ChevronDown, ChevronUp, Swords, Leaf } from 'lucide-react';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function shuffleDeck<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

function expandCards(cards: any[]): any[] {
  const out: any[] = [];
  for (const c of cards) {
    const qty = c.quantity ?? 1;
    for (let i = 0; i < qty; i++) out.push({ ...c, _key: `${c.scryfallId}-${i}` });
  }
  return out;
}

function isLand(card: any): boolean {
  return (card.type ?? '').toLowerCase().includes('land');
}

// ---------------------------------------------------------------------------
// Mana curve bar chart (hand scope)
// ---------------------------------------------------------------------------
function CurveChart({ cards }: { cards: any[] }) {
  const spells = cards.filter((c) => !isLand(c));
  if (spells.length === 0) return null;

  const byCmc: Record<number, number> = {};
  for (const c of spells) {
    const k = Math.min(c.cmc ?? 0, 6);
    byCmc[k] = (byCmc[k] ?? 0) + 1;
  }
  const max = Math.max(...Object.values(byCmc));

  return (
    <div>
      <p className="mb-1.5 text-[11px] text-muted-foreground">Spell curve</p>
      <div className="flex h-12 items-end gap-1">
        {[0, 1, 2, 3, 4, 5, 6].map((cmc) => {
          const count = byCmc[cmc] ?? 0;
          const pct = max > 0 ? (count / max) * 100 : 0;
          return (
            <div key={cmc} className="flex flex-1 flex-col items-center gap-0.5">
              {count > 0 && <span className="text-[9px] font-medium text-foreground">{count}</span>}
              <div
                className="w-full rounded-sm bg-primary/70 transition-all duration-200"
                style={{ height: `${pct}%`, minHeight: count > 0 ? '4px' : 0 }}
              />
              <span className="text-[9px] text-muted-foreground">{cmc === 6 ? '6+' : cmc}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Single card tile in the hand
// ---------------------------------------------------------------------------
function HandCard({ card }: { card: any }) {
  const land = isLand(card);
  return (
    <div className="flex flex-col gap-1">
      <div
        className={`overflow-hidden rounded-lg ring-2 transition-all ${land ? 'ring-green-400' : 'ring-transparent'}`}
      >
        <MTGCard
          name={card.name ?? 'Unknown'}
          imageUrl={card.imageUrl ?? undefined}
          manaCost={card.manaCost ?? undefined}
          type={card.type ?? ''}
          colors={card.colors ?? []}
          rarity={card.rarity ?? 'common'}
          oracleText={card.oracleText ?? undefined}
          showDetails={false}
          showHoverPreview
          viewMode="image"
        />
      </div>
      <p className="line-clamp-2 px-0.5 text-center text-[10px] leading-tight text-muted-foreground">
        {card.name}
        {land && <span className="ml-1 text-green-600">◆</span>}
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// History entry
// ---------------------------------------------------------------------------
type HandRecord = {
  handNumber: number;
  size: number;
  cards: any[];
  lands: number;
  spells: number;
};

function HistoryRow({ record, defaultOpen }: { record: HandRecord; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen ?? false);
  return (
    <div className="overflow-hidden rounded-lg border">
      <button
        type="button"
        className="flex w-full items-center gap-3 px-4 py-2.5 text-sm transition-colors hover:bg-muted/40"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="w-16 shrink-0 font-semibold text-muted-foreground">
          Hand #{record.handNumber}
        </span>
        <span className="flex items-center gap-1 text-xs text-green-600">
          <Leaf className="h-3 w-3" />
          {record.lands}L
        </span>
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <Swords className="h-3 w-3" />
          {record.spells}S
        </span>
        <span className="ml-1 text-xs text-muted-foreground">{record.size} cards</span>
        <span className="ml-auto text-muted-foreground">
          {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </span>
      </button>
      {open && (
        <div className="border-t bg-muted/20 px-4 pb-4 pt-2">
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
            {record.cards.map((card, idx) => (
              <HandCard key={`${card._key}-hist-${idx}`} card={card} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------
export default function PlayTesterPage() {
  const params = useParams();
  const deckId = params.id as string;

  const { data: deck, isLoading } = trpc.users.getDeckById.useQuery({ id: deckId });

  const fullDeck = useMemo(() => expandCards(deck?.mainboardCards ?? []), [deck]);

  const [handSize, setHandSize] = useState(7);
  const [hand, setHand] = useState<any[]>([]);
  const [history, setHistory] = useState<HandRecord[]>([]);
  const [handCount, setHandCount] = useState(0);
  const [started, setStarted] = useState(false);

  const drawHand = useCallback(
    (size: number) => {
      if (fullDeck.length === 0) return;
      const drawn = shuffleDeck(fullDeck).slice(0, size);
      setHand(drawn);
      const newCount = handCount + 1;
      setHandCount(newCount);
      setStarted(true);
      setHistory((prev) => [
        {
          handNumber: newCount,
          size,
          cards: drawn,
          lands: drawn.filter(isLand).length,
          spells: drawn.filter((c) => !isLand(c)).length,
        },
        ...prev,
      ]);
    },
    [fullDeck, handCount]
  );

  const mulligan = useCallback(() => {
    const newSize = Math.max(4, hand.length - 1);
    drawHand(newSize);
  }, [hand.length, drawHand]);

  // Loading
  if (isLoading) {
    return (
      <div className="container max-w-5xl py-8">
        <Skeleton className="mb-8 h-8 w-48" />
        <div className="grid grid-cols-7 gap-3">
          {[...Array(7)].map((_, i) => (
            <Skeleton key={i} className="aspect-[5/7]" />
          ))}
        </div>
      </div>
    );
  }

  if (!deck) {
    return (
      <div className="container max-w-5xl py-8">
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            Deck not found.
          </CardContent>
        </Card>
      </div>
    );
  }

  const lands = hand.filter(isLand);
  const spells = hand.filter((c) => !isLand(c));

  return (
    <div className="container max-w-5xl py-8">
      {/* ── Header ───────────────────────────────────────────────────── */}
      <div className="mb-8">
        <Button variant="ghost" asChild className="-ml-2 mb-4">
          <Link href={`/decks/${deckId}`}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Deck
          </Link>
        </Button>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="mb-1 text-3xl font-bold">Play Tester</h1>
            <p className="text-sm text-muted-foreground">
              {deck.name} · {fullDeck.length}-card deck
            </p>
          </div>
          {/* Hand size + draw controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-muted-foreground">Hand size:</span>
              {[5, 6, 7].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setHandSize(n)}
                  className={`rounded border px-2.5 py-1 text-xs transition-colors ${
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
              size="default"
              onClick={() => drawHand(handSize)}
              className="gap-2"
              disabled={fullDeck.length === 0}
            >
              <Hand className="h-4 w-4" />
              {started ? 'New Hand' : 'Draw Opening Hand'}
            </Button>
            {started && (
              <Button
                size="default"
                variant="outline"
                onClick={mulligan}
                className="gap-2"
                disabled={hand.length <= 4}
                title={
                  hand.length <= 4
                    ? 'Minimum hand size reached'
                    : `Mulligan to ${Math.max(4, hand.length - 1)}`
                }
              >
                <RefreshCw className="h-4 w-4" />
                Mulligan ({Math.max(4, hand.length - 1)})
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* ── Current hand ─────────────────────────────────────────────── */}
      {!started ? (
        <Card className="mb-8">
          <CardContent className="flex flex-col items-center gap-4 py-20 text-center">
            <Hand className="h-12 w-12 text-muted-foreground" />
            <p className="text-muted-foreground">
              Click <strong>Draw Opening Hand</strong> to begin.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="mb-8">
          <CardContent className="space-y-5 pb-6 pt-5">
            {/* Stats bar */}
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="gap-1">
                  <Hand className="h-3 w-3" />
                  Hand #{handCount}
                </Badge>
                <Badge
                  variant="outline"
                  className="gap-1 border-green-300 bg-green-50 text-green-700"
                >
                  <Leaf className="h-3 w-3" />
                  {lands.length} land{lands.length !== 1 ? 's' : ''}
                </Badge>
                <Badge variant="outline" className="gap-1">
                  <Swords className="h-3 w-3" />
                  {spells.length} spell{spells.length !== 1 ? 's' : ''}
                </Badge>
              </div>
            </div>

            {/* Card grid */}
            <div className="grid grid-cols-4 gap-3 sm:grid-cols-5 md:grid-cols-7">
              {hand.map((card, idx) => (
                <HandCard key={`${card._key}-${idx}`} card={card} />
              ))}
            </div>

            <Separator />

            {/* Mana curve */}
            <CurveChart cards={hand} />
          </CardContent>
        </Card>
      )}

      {/* ── Hand history ─────────────────────────────────────────────── */}
      {history.length > 1 && (
        <div>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Previous Hands
          </h2>
          <div className="space-y-2">
            {history.slice(1).map((record) => (
              <HistoryRow key={record.handNumber} record={record} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
