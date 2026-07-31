'use client';

import { useState, Suspense, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { trpc } from '@/lib/trpc/client';
import { calcDraft, validateDraftConfig } from '@/lib/strategies/engine';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { ArrowLeft, Play, AlertCircle, CheckCircle2, Bot } from 'lucide-react';
import Link from 'next/link';

// ---------------------------------------------------------------------------
// Stats row helper
// ---------------------------------------------------------------------------
function StatRow({
  label,
  value,
  muted,
  warn,
}: {
  label: string;
  value: string | number;
  muted?: boolean;
  warn?: boolean;
}) {
  return (
    <div className="flex justify-between text-sm">
      <span className={`text-muted-foreground ${warn ? 'font-medium text-destructive' : ''}`}>
        {label}
      </span>
      <span
        className={`font-medium tabular-nums ${warn ? 'text-destructive' : muted ? 'text-muted-foreground' : ''}`}
      >
        {value}
      </span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Form
// ---------------------------------------------------------------------------
function NewDraftForm() {
  const router = useRouter();
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const cubeId = searchParams.get('cubeId') ?? '';

  // Config state
  const [totalPlayers, setTotalPlayers] = useState(8);
  const [humanPlayerCount, setHumanPlayerCount] = useState(0);
  const [cardsPerPack, setCardsPerPack] = useState(15);
  const [roundCount, setRoundCount] = useState(3);
  const [cardsSelectedPerTurn, setCardsSelectedPerTurn] = useState(1);
  const [cardsBurnedPerTurn, setCardsBurnedPerTurn] = useState(0);
  const [passingDirection, setPassingDirection] = useState<'left' | 'right' | 'alternating'>(
    'alternating'
  );
  const [randomSeed, setRandomSeed] = useState('');
  const [deckSize, setDeckSize] = useState('');
  // Per-AI-seat strategy selection: '' means "auto / random"
  const [aiSeatStrategies, setAiSeatStrategies] = useState<string[]>([]);

  // Cube data
  const {
    data: cube,
    isLoading,
    error: cubeError,
  } = trpc.cubes.getById.useQuery({ id: cubeId }, { enabled: !!cubeId, retry: false });
  const { data: strategies } = trpc.drafts.listStrategies.useQuery();

  const cubeCardCount = (cube as any)?._count?.cards ?? (cube as any)?.size ?? 0;

  // Live calculations
  const cfg = useMemo(
    () => ({
      totalPlayers,
      humanPlayerCount,
      cardsPerPack,
      roundCount,
      cardsSelectedPerTurn,
      cardsBurnedPerTurn,
      passingDirection,
      randomSeed: randomSeed || undefined,
    }),
    [
      totalPlayers,
      humanPlayerCount,
      cardsPerPack,
      roundCount,
      cardsSelectedPerTurn,
      cardsBurnedPerTurn,
      passingDirection,
      randomSeed,
    ]
  );

  const calc = useMemo(() => calcDraft(cfg, cubeCardCount), [cfg, cubeCardCount]);
  const validationErrors = useMemo(
    () => validateDraftConfig(cfg, cubeCardCount),
    [cfg, cubeCardCount]
  );

  const createDraft = trpc.drafts.create.useMutation({
    onSuccess: (data) => {
      toast({ title: 'Draft Created', description: 'Starting your draft…' });
      router.push(`/drafts/${data.id}`);
    },
    onError: (err) => {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    },
  });

  const aiPlayerCount = totalPlayers - humanPlayerCount;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (validationErrors.length > 0) return;
    createDraft.mutate({
      cubeId: (cube as any)?.id ?? cubeId,
      totalPlayers,
      humanPlayerCount,
      cardsPerPack,
      roundCount,
      cardsSelectedPerTurn,
      cardsBurnedPerTurn,
      passingDirection,
      randomSeed: randomSeed || undefined,
      deckSize: deckSize ? parseInt(deckSize, 10) : undefined,
      aiSeatStrategies: aiSeatStrategies.slice(0, aiPlayerCount),
    });
  };

  if (!cubeId) {
    return (
      <div className="container max-w-2xl py-8">
        <Card>
          <CardContent className="py-12 text-center">
            <p className="mb-4 text-muted-foreground">
              No cube selected. Start a draft from a cube page.
            </p>
            <Button asChild>
              <Link href="/cubes">Browse Cubes</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="container max-w-2xl py-8">
        <Skeleton className="mb-6 h-10 w-64" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  if (cubeError || (!isLoading && !cube)) {
    return (
      <div className="container max-w-2xl py-8">
        <Card>
          <CardContent className="py-12 text-center">
            <p className="mb-2 text-muted-foreground">Could not load cube.</p>
            <p className="mb-4 text-sm text-muted-foreground">
              {(cubeError as any)?.message ?? 'The cube may be private or may not exist.'}
            </p>
            <Button asChild>
              <Link href="/cubes">Browse Cubes</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const canStart = validationErrors.length === 0 && cubeCardCount > 0;

  return (
    <div className="container max-w-2xl py-8">
      <div className="mb-8">
        <Button variant="ghost" asChild className="mb-4">
          <Link href={`/cubes/${cubeId}`}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Cube
          </Link>
        </Button>
        <h1 className="mb-2 text-4xl font-bold">Start New Draft</h1>
        <p className="text-muted-foreground">Configure your draft session</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* ── Cube summary ─────────────────────────────────────────────── */}
        <Card>
          <CardHeader>
            <CardTitle>Cube</CardTitle>
            <CardDescription>Drafting from this cube</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="font-semibold">{(cube as any)?.name}</p>
            <p className="text-sm text-muted-foreground">
              {(cube as any)?.format} · {cubeCardCount} cards · {(cube as any)?.powerLevel}
            </p>
          </CardContent>
        </Card>

        {/* ── Players ──────────────────────────────────────────────────── */}
        <Card>
          <CardHeader>
            <CardTitle>Players</CardTitle>
            <CardDescription>
              Set to 0 human players for a fully automated AI-only draft
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="totalPlayers">Total Players</Label>
                <Input
                  id="totalPlayers"
                  type="number"
                  min={2}
                  max={16}
                  value={totalPlayers}
                  onChange={(e) => {
                    const v = Math.max(2, parseInt(e.target.value) || 2);
                    setTotalPlayers(v);
                    if (humanPlayerCount > v) setHumanPlayerCount(v);
                  }}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="humanPlayerCount">Human Players</Label>
                <Input
                  id="humanPlayerCount"
                  type="number"
                  min={0}
                  max={totalPlayers}
                  value={humanPlayerCount}
                  onChange={(e) => {
                    const v = Math.max(0, Math.min(totalPlayers, parseInt(e.target.value) || 0));
                    setHumanPlayerCount(v);
                  }}
                />
                <p className="text-xs text-muted-foreground">0 = fully automated AI draft</p>
              </div>
            </div>
            <div className="space-y-1 border-t pt-2 text-sm">
              <StatRow label="Human players" value={humanPlayerCount} />
              <StatRow label="AI players" value={calc.aiPlayerCount} />
            </div>

            {/* Per-AI-seat strategy selection */}
            {calc.aiPlayerCount > 0 && (
              <div className="space-y-3 pt-1">
                <Separator />
                <div>
                  <p className="mb-1 text-sm font-medium">AI Strategies</p>
                  <p className="mb-3 text-xs text-muted-foreground">
                    Choose how each AI drafts its cards. The AI will automatically build a deck that
                    matches its drafting style.
                  </p>
                  <div className="space-y-2">
                    {Array.from({ length: calc.aiPlayerCount }, (_, i) => (
                      <div key={i} className="flex items-center gap-3">
                        <div className="flex w-24 shrink-0 items-center gap-1.5">
                          <Bot className="h-3.5 w-3.5 text-muted-foreground" />
                          <span className="text-sm text-muted-foreground">AI {i + 1}</span>
                        </div>
                        <Select
                          value={aiSeatStrategies[i] || '__auto__'}
                          onValueChange={(v) => {
                            setAiSeatStrategies((prev) => {
                              const next = [...prev];
                              next[i] = v === '__auto__' ? '' : v;
                              return next;
                            });
                          }}
                        >
                          <SelectTrigger className="h-8 flex-1 text-sm">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__auto__">
                              <span className="flex items-center gap-2">
                                Auto{' '}
                                <Badge variant="secondary" className="h-4 px-1 py-0 text-[10px]">
                                  random
                                </Badge>
                              </span>
                            </SelectItem>
                            {(strategies ?? []).map((s) => (
                              <SelectItem key={s.name} value={s.name}>
                                <span className="flex flex-col">
                                  <span>{s.name}</span>
                                  <span className="text-[10px] text-muted-foreground">
                                    {s.description}
                                  </span>
                                </span>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* ── Pack format ───────────────────────────────────────────────── */}
        <Card>
          <CardHeader>
            <CardTitle>Pack Format</CardTitle>
            <CardDescription>
              Configure how packs are built and how picks work each turn
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="cardsPerPack">Cards per Pack</Label>
                <Input
                  id="cardsPerPack"
                  type="number"
                  min={1}
                  max={60}
                  value={cardsPerPack}
                  onChange={(e) => setCardsPerPack(Math.max(1, parseInt(e.target.value) || 1))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="roundCount">Rounds</Label>
                <Input
                  id="roundCount"
                  type="number"
                  min={1}
                  max={10}
                  value={roundCount}
                  onChange={(e) => setRoundCount(Math.max(1, parseInt(e.target.value) || 1))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cardsSelectedPerTurn">Selected per Turn</Label>
                <Input
                  id="cardsSelectedPerTurn"
                  type="number"
                  min={1}
                  max={10}
                  value={cardsSelectedPerTurn}
                  onChange={(e) =>
                    setCardsSelectedPerTurn(Math.max(1, parseInt(e.target.value) || 1))
                  }
                />
                <p className="text-xs text-muted-foreground">Cards added to your pool each turn</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="cardsBurnedPerTurn">Burned per Turn</Label>
                <Input
                  id="cardsBurnedPerTurn"
                  type="number"
                  min={0}
                  max={10}
                  value={cardsBurnedPerTurn}
                  onChange={(e) =>
                    setCardsBurnedPerTurn(Math.max(0, parseInt(e.target.value) || 0))
                  }
                />
                <p className="text-xs text-muted-foreground">Removed from the game each turn</p>
              </div>
            </div>

            <Separator />

            <div className="space-y-2">
              <Label>Pack Passing Direction</Label>
              <Select value={passingDirection} onValueChange={(v) => setPassingDirection(v as any)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="alternating">Alternating (left → right → left…)</SelectItem>
                  <SelectItem value="left">Always left</SelectItem>
                  <SelectItem value="right">Always right</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="randomSeed">Random Seed (optional)</Label>
              <Input
                id="randomSeed"
                placeholder="Leave blank for a random draft"
                value={randomSeed}
                onChange={(e) => setRandomSeed(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Same seed + same cube + same config = reproducible pack generation
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="deckSize">Deck Size Requirement (optional)</Label>
              <Input
                id="deckSize"
                type="number"
                min={1}
                max={100}
                placeholder="e.g. 40"
                value={deckSize}
                onChange={(e) => setDeckSize(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Minimum number of cards in the mainboard when building a deck from this draft. Leave
                blank for no requirement.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* ── Live calculations ──────────────────────────────────────────── */}
        <Card>
          <CardHeader>
            <CardTitle>Draft Summary</CardTitle>
            <CardDescription>Calculated values update as you change settings</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-1.5 text-sm">
              <StatRow label="Cards processed per turn" value={calc.cardsProcessedPerTurn} />
              <StatRow label="Turns per pack" value={calc.turnsPerPack} />
              <Separator className="my-2" />
              <StatRow label="Selected cards per pack" value={calc.selectedCardsPerPack} />
              <StatRow label="Burned cards per pack" value={calc.burnedCardsPerPack} />
              <Separator className="my-2" />
              <StatRow label="Total packs" value={calc.totalPacks} />
              <StatRow
                label="Total cards required"
                value={`${calc.totalCardsRequired} / ${cubeCardCount} available`}
                warn={calc.totalCardsRequired > cubeCardCount}
              />
              <StatRow label="Total drafted cards" value={calc.totalDraftedCards} />
              <StatRow label="Total burned cards" value={calc.totalBurnedCards} />
              <StatRow
                label="Unused cube cards"
                value={calc.unusedCubeCards >= 0 ? calc.unusedCubeCards : '—'}
                muted
              />

              {/* Per-round passing direction preview */}
              <Separator className="my-2" />
              <div className="space-y-0.5 text-xs text-muted-foreground">
                {Array.from({ length: roundCount }, (_, r) => {
                  const dir =
                    passingDirection === 'alternating'
                      ? r % 2 === 0
                        ? '← left'
                        : 'right →'
                      : passingDirection === 'left'
                        ? '← left'
                        : 'right →';
                  return (
                    <div key={r} className="flex justify-between">
                      <span>Round {r + 1}</span>
                      <span>{dir}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* ── Validation errors ──────────────────────────────────────────── */}
        {validationErrors.length > 0 && (
          <div className="space-y-2">
            {validationErrors.map((err, i) => (
              <div
                key={i}
                className="flex items-start gap-2 rounded-md bg-destructive/10 p-3 text-sm text-destructive"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{err.message}</span>
              </div>
            ))}
          </div>
        )}
        {canStart && validationErrors.length === 0 && (
          <div className="flex items-center gap-2 rounded-md bg-green-500/10 p-3 text-sm text-green-700 dark:text-green-400">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>Configuration is valid. Ready to draft.</span>
          </div>
        )}

        <div className="flex gap-4">
          <Button
            type="submit"
            size="lg"
            className="flex-1"
            disabled={!canStart || createDraft.isLoading}
          >
            <Play className="mr-2 h-5 w-5" />
            {createDraft.isLoading ? 'Creating…' : 'Start Draft'}
          </Button>
          <Button type="button" variant="outline" size="lg" asChild>
            <Link href={`/cubes/${cubeId}`}>Cancel</Link>
          </Button>
        </div>
      </form>
    </div>
  );
}

export default function NewDraftPage() {
  return (
    <Suspense
      fallback={
        <div className="container py-8">
          <Skeleton className="h-96" />
        </div>
      }
    >
      <NewDraftForm />
    </Suspense>
  );
}
