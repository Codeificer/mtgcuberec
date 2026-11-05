'use client';

import { useState, useEffect, useCallback, useId, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { trpc } from '@/lib/trpc/client';
import { calcTurnRequirements, passingDirectionForRound } from '@/lib/strategies/engine';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { MTGCard, type ViewMode } from '@/components/mtg-card';
import { CardDisplayControls, PACK_GRID_CLASSES, POOL_GRID_CLASSES, type CardSize, SortSelect, sortCards, type SortBy, type SortDir } from '@/components/card-display-controls';
import {
  ArrowLeft,
  Package,
  CheckCircle2,
  Bot,
  User,
  Flame,
  Eye,
  EyeOff,
  Loader2,
  Zap,
} from 'lucide-react';
import Link from 'next/link';

// ---------------------------------------------------------------------------
// Derived types from API response
// ---------------------------------------------------------------------------
type PackCard = {
  id: string;
  name: string;
  imageUrl: string | null;
  colors: string[];
  colorIdentity: string[];
  type: string;
  oracleText: string | null;
  rarity: string;
  manaCost: string | null;
  cmc: number;
  status: string; // 'IN_PACK' | 'DRAFTED' | 'BURNED'
  slotKey: string;
  removedFromCube: boolean;
};

type Pack = {
  id: string;
  roundNumber: number;
  originSeat: number;
  currentSeat: number | null;
  status: string; // 'UNOPENED' | 'ACTIVE' | 'COMPLETE'
  version: number;
  cards: PackCard[];
};

type Participant = {
  id: string;
  seatPosition: number;
  isAI: boolean;
  aiStrategy: string | null;
  userId: string | null;
  user: { id: string; name: string | null; image: string | null } | null;
};

type TurnAction = {
  id: string;
  packId: string;
  participantId: string;
  round: number;
  turnInPack: number;
  packVersion: number;
  pickedCardIds: string[];
  burnedCardIds: string[];
  createdAt: string;
};

// ---------------------------------------------------------------------------
// Client-side selection state
// ---------------------------------------------------------------------------
type SelectionState = {
  pickedIds: Set<string>;
  burnedIds: Set<string>;
};

function emptySelection(): SelectionState {
  return { pickedIds: new Set(), burnedIds: new Set() };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** All cards a participant has drafted, derived from turn actions + pack cards. */
function getDraftedCardsForParticipant(
  participantId: string,
  packs: Pack[],
  turnActions: TurnAction[],
): PackCard[] {
  const drafted: PackCard[] = [];
  const myActions = turnActions.filter(a => a.participantId === participantId);
  for (const action of myActions) {
    const pack = packs.find(p => p.id === action.packId);
    if (!pack) continue;
    for (const cardId of action.pickedCardIds) {
      const card = pack.cards.find(c => c.id === cardId);
      if (card) drafted.push(card);
    }
  }
  return drafted;
}

// ---------------------------------------------------------------------------
// Handoff Screen — shown between human players on a shared device (spec §20)
// ---------------------------------------------------------------------------
function HandoffScreen({
  nextPlayerName,
  onReady,
}: {
  nextPlayerName: string;
  onReady: () => void;
}) {
  return (
    <div className="container py-16 max-w-md mx-auto text-center">
      <div className="mb-8 flex items-center justify-center">
        <div className="h-20 w-20 rounded-full bg-primary/10 flex items-center justify-center">
          <EyeOff className="h-10 w-10 text-primary" />
        </div>
      </div>
      <h2 className="text-2xl font-bold mb-2">Pass the device</h2>
      <p className="text-muted-foreground mb-8">
        Hand the device to <span className="font-semibold text-foreground">{nextPlayerName}</span>.<br />
        Their pack is hidden until they are ready.
      </p>
      <Button size="lg" onClick={onReady} className="gap-2">
        <Eye className="h-5 w-5" />
        I'm {nextPlayerName} — Reveal My Pack
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export default function DraftSessionPage() {
  const params = useParams();
  const router = useRouter();
  const { data: authSession } = useSession();
  const sessionId = params.id as string;
  const { toast } = useToast();
  const instanceId = useId();

  // Selection state per pack (by packId)
  const [selections, setSelections] = useState<Record<string, SelectionState>>({});
  const [submitting, setSubmitting] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('image');
  const [cardSize, setCardSize] = useState<CardSize>('lg');
  const [sortBy, setSortBy] = useState<SortBy>('cmc');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [autoConfirm, setAutoConfirm] = useState(false);
  // Track whether we've already redirected on completion so we don't fire every poll
  const redirectedRef = useRef(false);
  // AI processing throttle — avoid calling processAITurns on every poll tick
  const aiProcessingRef = useRef(false);

  // ── Handoff mode state (spec §20) ──────────────────────────────────────
  // When multiple humans share a device, we track which human is "active" locally.
  // null = show the current session user's view. A participant ID = show handoff screen.
  const [handoffToId, setHandoffToId] = useState<string | null>(null);

  const { data: strategies } = trpc.drafts.listStrategies.useQuery();
  const strategyDesc = Object.fromEntries((strategies ?? []).map(s => [s.name, s.description]));

  const { data: session, isLoading, refetch } = trpc.drafts.getState.useQuery(
    { id: sessionId },
    {
      refetchInterval: (data) => {
        if ((data as any)?.status === 'COMPLETED') return false;
        return 3000;
      },
    },
  );

  const submitTurnAction = trpc.drafts.submitTurnAction.useMutation({
    onError: (err) => {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
      setSubmitting(false);
    },
    onSuccess: () => {
      refetch();
      setSubmitting(false);
    },
  });

  // Server-side AI turn processor (spec §21) — replaces client-side loop
  const processAITurns = trpc.drafts.processAITurns.useMutation({
    onError: (err) => console.error('[AI] processAITurns error:', err.message),
    onSuccess: ({ processed }) => {
      if (processed > 0) refetch();
    },
  });

  // ── Creator mutations — must be above the isLoading guard (Rules of Hooks) ──
  const pauseMutation = trpc.drafts.pause.useMutation({
    onSuccess: () => { refetch(); toast({ title: 'Draft paused' }); },
    onError: (err) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });
  const resumeMutation = trpc.drafts.resume.useMutation({
    onSuccess: () => { refetch(); toast({ title: 'Draft resumed' }); },
    onError: (err) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });
  const inviteTokenMutation = trpc.drafts.generateInviteToken.useMutation({
    onSuccess: ({ inviteToken }) => {
      const link = `${window.location.origin}/drafts/join/${inviteToken}`;
      navigator.clipboard.writeText(link).catch(() => {});
      toast({ title: 'Invite link copied!', description: link });
      refetch();
    },
    onError: (err) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });

  // ── Redirect on completion (fire only once) ────────────────────────────
  useEffect(() => {
    if (session?.status === 'COMPLETED' && !redirectedRef.current) {
      redirectedRef.current = true;
      toast({ title: 'Draft Complete!', description: 'Redirecting to results…' });
      router.push(`/drafts/${sessionId}/results`);
    }
  }, [session?.status, router, sessionId, toast]);

  // ── Trigger server-side AI turns (spec §21) ────────────────────────────
  // Called whenever the session state updates and we're IN_PROGRESS.
  // The server handles all AI logic — this is just a trigger.
  useEffect(() => {
    if (!session || session.status !== 'IN_PROGRESS') return;
    if (aiProcessingRef.current) return;

    const s = session as any;
    const aiParticipants: Participant[] = (s.participants ?? []).filter((p: Participant) => p.isAI);
    if (aiParticipants.length === 0) return;

    const packs: Pack[] = s.packs ?? [];
    const currentRound: number = s.currentRound ?? 0;

    // Check if any AI seat has a pack to act on
    const anyAINeedsAction = aiParticipants.some(ai => {
      const pack = packs.find(
        p => p.status === 'ACTIVE' && p.roundNumber === currentRound && p.currentSeat === ai.seatPosition,
      );
      return !!pack && pack.cards.some((c: PackCard) => c.status === 'IN_PACK');
    });

    if (!anyAINeedsAction) return;

    aiProcessingRef.current = true;
    processAITurns.mutate({ sessionId }, {
      onSettled: () => { aiProcessingRef.current = false; },
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  // ── Auto-confirm ───────────────────────────────────────────────────────
  // A ref holds the latest "should I fire?" check so the effect can call it
  // without stale-closure issues. Updated on every render (below the loading
  // guard) with the current activePack + turnRequirements.
  const autoConfirmCheckRef = useRef<() => void>(() => {});

  useEffect(() => {
    if (!autoConfirm || submitting) return;
    autoConfirmCheckRef.current();
  }, [selections, autoConfirm, submitting]);

  // ── Selection handlers ─────────────────────────────────────────────────
  const handleSelectPick = useCallback((packId: string, cardId: string, requiredSelections: number) => {
    setSelections(prev => {
      const cur = prev[packId] ?? emptySelection();
      if (cur.pickedIds.has(cardId)) return prev;
      if (cur.burnedIds.has(cardId)) return prev;
      if (cur.pickedIds.size >= requiredSelections) return prev;
      const next = { pickedIds: new Set(cur.pickedIds), burnedIds: new Set(cur.burnedIds) };
      next.pickedIds.add(cardId);
      return { ...prev, [packId]: next };
    });
  }, []);

  const handleSelectBurn = useCallback((packId: string, cardId: string, requiredBurns: number) => {
    setSelections(prev => {
      const cur = prev[packId] ?? emptySelection();
      if (cur.pickedIds.has(cardId)) return prev;
      if (cur.burnedIds.has(cardId)) return prev;
      if (cur.burnedIds.size >= requiredBurns) return prev;
      const next = { pickedIds: new Set(cur.pickedIds), burnedIds: new Set(cur.burnedIds) };
      next.burnedIds.add(cardId);
      return { ...prev, [packId]: next };
    });
  }, []);

  const handleDequeue = useCallback((packId: string, cardId: string) => {
    setSelections(prev => {
      const cur = prev[packId] ?? emptySelection();
      const next = { pickedIds: new Set(cur.pickedIds), burnedIds: new Set(cur.burnedIds) };
      next.pickedIds.delete(cardId);
      next.burnedIds.delete(cardId);
      return { ...prev, [packId]: next };
    });
  }, []);

  // ── handleConfirmPickWithHandoff — must be defined before ANY early return ──
  // useCallback must be called on every render in the same order. Defining it
  // here (before the isLoading guard) ensures that's always true.
  // It reads isMultiHuman/selections/etc via the closure after the guard fires.
  const handleConfirmPickWithHandoff = useCallback((
    packId: string,
    packVersion: number,
    participantId: string,
  ) => {
    if (submitting) return;
    const sel = selections[packId] ?? emptySelection();
    setSubmitting(true);
    submitTurnAction.mutate(
      {
        sessionId,
        packId,
        participantId,
        packVersion,
        actionId: `${instanceId}-human-${participantId}-${packId}-${packVersion}`,
        pickedCardIds: Array.from(sel.pickedIds),
        burnedCardIds: Array.from(sel.burnedIds),
      },
      {
        onSuccess: () => {
          setSubmitting(false);
          setSelections(prev => ({ ...prev, [packId]: emptySelection() }));
          // handleAfterSubmit is defined below the loading guard where it can
          // access derived state (humanParticipants, etc). We call it via ref.
          handleAfterSubmitRef.current(participantId);
        },
        onError: (err) => {
          toast({ title: 'Error', description: err.message, variant: 'destructive' });
          setSubmitting(false);
        },
      },
    );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submitting, selections, sessionId, instanceId]);

  // Ref that holds the current handleAfterSubmit implementation.
  // Updated after every render so the callback above always calls the latest version.
  const handleAfterSubmitRef = useRef<(id: string) => void>(() => {});

  // ── Loading / error states ─────────────────────────────────────────────
  if (isLoading || !session) {
    return (
      <div className="container py-8">
        <Skeleton className="h-10 w-64 mb-6" />
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {[...Array(15)].map((_, i) => <Skeleton key={i} className="aspect-[5/7]" />)}
        </div>
      </div>
    );
  }

  // ── Derived data ────────────────────────────────────────────────────────
  const s = session as any;
  const packs: Pack[] = s.packs ?? [];
  const participants: Participant[] = s.participants ?? [];
  const turnActions: TurnAction[] = s.turnActions ?? [];
  const currentRound: number = s.currentRound ?? 0;
  const currentTurn: number = s.currentTurn ?? 0;
  const roundCount: number = s.roundCount ?? 3;
  const cardsSelectedPerTurn: number = s.cardsSelectedPerTurn ?? 1;
  const cardsBurnedPerTurn: number = s.cardsBurnedPerTurn ?? 0;

  // ── Find current user's participant seat (spec §20) ────────────────────
  // Must match by userId, not just !isAI, so multi-human works correctly.
  const currentUserId = authSession?.user?.id;
  const myParticipant = currentUserId
    ? participants.find(p => !p.isAI && p.userId === currentUserId)
    : undefined;

  // All human participants, ordered by seat
  const humanParticipants = participants.filter(p => !p.isAI).sort((a, b) => a.seatPosition - b.seatPosition);
  const isMultiHuman = humanParticipants.length > 1;
  // True when this is a fully-automated AI draft (no human seats at all)
  const isAIOnlyDraft = humanParticipants.length === 0;

  // For handoff mode: the "active" participant is whoever's pack we're showing locally.
  // handoffToId=null → show myParticipant's view; otherwise show that participant's view.
  // In an AI-only draft there is no active human participant.
  const activeParticipant: Participant | undefined = isAIOnlyDraft
    ? undefined
    : handoffToId
      ? participants.find(p => p.id === handoffToId)
      : (myParticipant ?? humanParticipants[0]);

  // Direction for current round
  const direction = passingDirectionForRound(currentRound, s.passingDirection ?? 'alternating');
  const directionLabel = direction === 'left' ? '← Pass Left' : 'Pass Right →';

  // Active pack for the active participant
  const activePack = activeParticipant
    ? packs.find(
        p => p.status === 'ACTIVE'
          && p.roundNumber === currentRound
          && p.currentSeat === activeParticipant.seatPosition,
      )
    : undefined;
  const availableCards = sortCards(
    activePack?.cards.filter(c => c.status === 'IN_PACK') ?? [],
    sortBy,
    sortDir,
  );
  const turnRequirements = calcTurnRequirements(
    availableCards.length,
    cardsSelectedPerTurn,
    cardsBurnedPerTurn,
  );
  const isFinalTurn =
    availableCards.length > 0 &&
    availableCards.length < cardsSelectedPerTurn + cardsBurnedPerTurn;

  // Progress for active participant
  const activeDrafted = sortCards(
    activeParticipant
      ? getDraftedCardsForParticipant(activeParticipant.id, packs, turnActions)
      : [],
    sortBy,
    sortDir,
  );
  const selectedCardsPerPack = (() => {
    const cpp = s.cardsPerPack ?? 15;
    const proc = cardsSelectedPerTurn + cardsBurnedPerTurn;
    if (proc <= 0) return cpp;
    const full = Math.floor(cpp / proc);
    const rem = cpp % proc;
    return full * cardsSelectedPerTurn + Math.min(cardsSelectedPerTurn, rem);
  })();
  const totalHumanPicks = selectedCardsPerPack * roundCount;
  const progress = totalHumanPicks > 0 ? Math.min(100, (activeDrafted.length / totalHumanPicks) * 100) : 0;

  // Instruction message for the active player (spec §19)
  const turnInstructionMsg = (() => {
    if (!activePack) return null;
    const { requiredSelections, requiredBurns } = turnRequirements;
    if (isFinalTurn) {
      if (requiredBurns > 0) {
        return `This final turn requires ${requiredSelections} selection${requiredSelections !== 1 ? 's' : ''} and ${requiredBurns} burn${requiredBurns !== 1 ? 's' : ''}.`;
      }
      return `This final turn: select ${requiredSelections} card${requiredSelections !== 1 ? 's' : ''}.`;
    }
    if (requiredBurns > 0) {
      return `Select ${requiredSelections} card${requiredSelections !== 1 ? 's' : ''} for your draft pool, then burn ${requiredBurns}.`;
    }
    return `Select ${requiredSelections} card${requiredSelections !== 1 ? 's' : ''} for your draft pool.`;
  })();

  // ── Handoff mode: after submit, check if another human needs to act ───
  // Keep autoConfirmCheckRef fresh so the effect above can call it with current state.
  autoConfirmCheckRef.current = () => {
    if (!activePack || !activeParticipant) return;
    const packId = activePack.id;
    const sel = selections[packId] ?? emptySelection();
    const { requiredSelections, requiredBurns } = turnRequirements;
    const picksDone = sel.pickedIds.size >= requiredSelections;
    const burnsDone = requiredBurns === 0 || sel.burnedIds.size >= requiredBurns;
    if (picksDone && burnsDone) {
      handleConfirmPickWithHandoff(packId, activePack.version, activeParticipant.id);
    }
  };

  // Update the ref on every render so handleConfirmPickWithHandoff (defined
  // above the loading guard) always calls the freshest version of this logic.
  handleAfterSubmitRef.current = (submittedParticipantId: string) => {
    if (!isMultiHuman) {
      refetch();
      return;
    }
    refetch().then((result) => {
      const freshSession = result.data as any;
      if (!freshSession) return;
      const freshPacks: Pack[] = freshSession.packs ?? [];
      const freshRound: number = freshSession.currentRound ?? 0;

      const others = humanParticipants.filter(p => p.id !== submittedParticipantId);
      const nextHuman = others.find(other =>
        freshPacks.some(
          p => p.status === 'ACTIVE' && p.roundNumber === freshRound && p.currentSeat === other.seatPosition,
        ),
      );
      if (nextHuman) {
        setHandoffToId(nextHuman.id);
      } else {
        setHandoffToId(null);
      }
    });
  };

  // ── Creator-only derived state ────────────────────────────────────────
  const isCreator = s.creatorId === authSession?.user?.id;
  const isPaused = s.status === 'PAUSED';

  // ── Handoff screen (spec §20) ──────────────────────────────────────────
  if (handoffToId) {
    const handoffParticipant = participants.find(p => p.id === handoffToId);
    const handoffName = handoffParticipant?.user?.name ?? `Player ${(handoffParticipant?.seatPosition ?? 0) + 1}`;
    return (
      <HandoffScreen
        nextPlayerName={handoffName}
        onReady={() => {
          // Clear selections for previous player (spec §20 step 7)
          setSelections({});
          setHandoffToId(null);
          // If this player also has no pack, find who does
        }}
      />
    );
  }

  return (
    <div className="container py-8">
      {/* Header */}
      <div className="mb-4">
        <div className="flex items-start justify-between mb-4">
          <Button variant="ghost" asChild>
            <Link href="/drafts">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Drafts
            </Link>
          </Button>
          {/* Creator-only controls */}
          {isCreator && (
            <div className="flex items-center gap-2">
              {isPaused ? (
                <Button size="sm" variant="outline" disabled={resumeMutation.isLoading} onClick={() => resumeMutation.mutate({ sessionId })}>
                  ▶ Resume
                </Button>
              ) : (
                <Button size="sm" variant="outline" disabled={pauseMutation.isLoading || session?.status === 'COMPLETED'} onClick={() => pauseMutation.mutate({ sessionId })}>
                  ⏸ Pause
                </Button>
              )}
              <Button size="sm" variant="outline" disabled={inviteTokenMutation.isLoading} onClick={() => inviteTokenMutation.mutate({ sessionId })}>
                🔗 Copy invite link
              </Button>
            </div>
          )}
        </div>
        <h1 className="text-3xl font-bold mb-1">{s.cube?.name}</h1>
        <p className="text-muted-foreground text-sm">
          {isPaused ? '⏸ Draft paused by the host' : isAIOnlyDraft ? 'AI-only draft — watching as spectator' : 'Draft in progress'}
        </p>
        {/* Paused banner */}
        {isPaused && !isCreator && (
          <div className="mt-3 flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
            ⏸ This draft has been paused by the host. Please wait…
          </div>
        )}
      </div>

      {/* ── Toolbar ──────────────────────────────────────────────────────── */}
      <div className="mb-6">
        <CardDisplayControls
          cardSize={cardSize}
          onCardSizeChange={setCardSize}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
        >
          <SortSelect sortBy={sortBy} onSortChange={setSortBy} sortDir={sortDir} onSortDirChange={setSortDir} />
        </CardDisplayControls>
      </div>

      {/* Progress bar + status */}
      <Card className="mb-6">
        <CardContent className="pt-4 pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="flex flex-wrap items-center gap-4 text-sm font-medium">
              <span className="flex items-center gap-1">
                <Package className="h-4 w-4 text-muted-foreground" />
                Round {currentRound + 1} of {roundCount}
              </span>
              <span className="text-muted-foreground text-xs">Turn {currentTurn + 1}</span>
              <span className="text-muted-foreground text-xs">{directionLabel}</span>
              <span className="text-xs text-muted-foreground">
                Config: pick {cardsSelectedPerTurn}
                {cardsBurnedPerTurn > 0 && `, burn ${cardsBurnedPerTurn}`} per turn
              </span>
            </div>
            {isAIOnlyDraft ? (
              <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                AI drafting…
              </span>
            ) : (
              <Badge variant="default">{activeDrafted.length} / {totalHumanPicks} drafted</Badge>
            )}
          </div>

          {/* AI-only: overall progress across all AI seats */}
          {isAIOnlyDraft ? (() => {
            const totalPicks = participants.filter(p => p.isAI).reduce((sum, p) => {
              return sum + getDraftedCardsForParticipant(p.id, packs, turnActions).length;
            }, 0);
            const selectedCardsPerPack = (() => {
              const cpp = s.cardsPerPack ?? 15;
              const proc = cardsSelectedPerTurn + cardsBurnedPerTurn;
              if (proc <= 0) return cpp;
              const full = Math.floor(cpp / proc);
              const rem = cpp % proc;
              return full * cardsSelectedPerTurn + Math.min(cardsSelectedPerTurn, rem);
            })();
            const totalExpected = selectedCardsPerPack * roundCount * participants.filter(p => p.isAI).length;
            const pct = totalExpected > 0 ? Math.min(100, (totalPicks / totalExpected) * 100) : 0;
            return (
              <div>
                <div className="flex justify-between text-xs text-muted-foreground mb-1">
                  <span>{totalPicks} total picks across all AI seats</span>
                  <span>{Math.round(pct)}%</span>
                </div>
                <Progress value={pct} className="h-2" />
              </div>
            );
          })() : (
            <Progress value={progress} className="h-2" />
          )}

          {/* Turn instruction (human-only) */}
          {!isAIOnlyDraft && turnInstructionMsg && (
            <p className={`mt-2 text-sm font-medium ${isFinalTurn ? 'text-amber-600' : 'text-foreground'}`}>
              {turnInstructionMsg}
            </p>
          )}
        </CardContent>
      </Card>

      {/* ── Active human seat (full-width pack view) — hidden in AI-only drafts ── */}
      {activeParticipant && (
        <div className="mb-8">
          {/* Seat identity */}
          <div className="flex items-center gap-3 mb-3">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-primary text-primary-foreground text-sm font-semibold">
              <User className="h-4 w-4" />
              {activeParticipant.user?.name ?? `Player ${activeParticipant.seatPosition + 1}`} · Seat {activeParticipant.seatPosition + 1}
            </div>
            {activePack && (
              <span className="text-xs text-muted-foreground">
                {availableCards.length} card{availableCards.length !== 1 ? 's' : ''} remaining
              </span>
            )}
          </div>

          {/* Turn action panel */}
          {activePack ? (() => {
            const packId = activePack.id;
            const { requiredSelections, requiredBurns } = turnRequirements;
            const sel = selections[packId] ?? emptySelection();
            const picksDone = sel.pickedIds.size >= requiredSelections;
            const burnsDone = requiredBurns === 0 || sel.burnedIds.size >= requiredBurns;
            const turnReady = picksDone && burnsDone;

            return (
              <div>
                {/* Selection counters + submit */}
                <div className="flex flex-wrap items-center gap-3 mb-4">
                  <div className={`text-sm font-medium px-3 py-1 rounded-full border ${picksDone ? 'border-green-500 text-green-600 bg-green-50' : 'border-muted-foreground/30 text-muted-foreground'}`}>
                    {picksDone ? '✓' : '○'} {sel.pickedIds.size}/{requiredSelections} picked
                  </div>
                  {requiredBurns > 0 && (
                    <div className={`text-sm font-medium px-3 py-1 rounded-full border ${burnsDone ? 'border-red-500 text-red-600 bg-red-50' : 'border-muted-foreground/30 text-muted-foreground'}`}>
                      {burnsDone ? '✓' : '○'} {sel.burnedIds.size}/{requiredBurns} burned
                    </div>
                  )}
                  {!autoConfirm && (
                    <Button
                      size="sm"
                      disabled={!turnReady || submitting || isPaused}
                      onClick={() => handleConfirmPickWithHandoff(packId, activePack.version, activeParticipant.id)}
                    >
                      {isPaused ? 'Draft paused' : submitting ? 'Confirming…' : turnReady ? 'Confirm Pick' : 'Select Cards First'}
                    </Button>
                  )}
                  {autoConfirm && turnReady && (
                    <span className="text-sm text-green-600 font-medium animate-pulse">
                      {submitting ? 'Confirming…' : 'Auto-confirming…'}
                    </span>
                  )}
                  {/* Auto-confirm toggle */}
                  <div className="flex items-center gap-1.5 ml-auto">
                    <Checkbox
                      id="autoconfirm"
                      checked={autoConfirm}
                      onCheckedChange={(v) => setAutoConfirm(!!v)}
                    />
                    <Label htmlFor="autoconfirm" className="text-xs text-muted-foreground cursor-pointer select-none">
                      Auto-confirm
                    </Label>
                  </div>
                </div>

                {/* Pack cards grid */}
                <div className={`grid ${PACK_GRID_CLASSES[cardSize]}`}>
                  {availableCards.map((card) => {
                    const isPick = sel.pickedIds.has(card.id);
                    const isBurn = sel.burnedIds.has(card.id);
                    let ringClass = '';
                    if (isPick) ringClass = 'ring-2 ring-green-500 ring-offset-1';
                    else if (isBurn) ringClass = 'ring-2 ring-red-500 ring-offset-1';

                    const isXlImage = cardSize === 'xl' && viewMode === 'image';
                    const btnClass = cardSize === 'sm' ? 'h-5 text-[9px] px-0.5' : cardSize === 'xl' || cardSize === 'lg' ? 'h-7 text-xs px-2' : 'h-6 text-[10px] px-1';
                    return (
                      <div key={card.id} className={`rounded-lg ${ringClass}`}>
                        <div className="relative">
                          <MTGCard
                            name={card.name}
                            imageUrl={card.imageUrl ?? undefined}
                            colors={Array.isArray(card.colors) ? card.colors : []}
                            type={card.type}
                            rarity={card.rarity}
                            manaCost={card.manaCost ?? undefined}
                            oracleText={card.oracleText ?? undefined}
                            showDetails={isXlImage}
                            showHoverPreview={!isXlImage}
                            viewMode={viewMode}
                          />
                          {card.removedFromCube && (
                            <div className="absolute bottom-0 inset-x-0 bg-amber-500/90 text-white text-[9px] font-semibold text-center py-0.5 leading-tight">
                              Removed from cube
                            </div>
                          )}
                        </div>
                        {cardSize !== 'sm' && !(cardSize === 'xl' && viewMode === 'image') && (
                          <p className="text-[11px] text-center font-medium leading-tight line-clamp-1 px-0.5">{card.name}</p>
                        )}
                        {(viewMode === 'image' ? cardSize === 'lg' : (cardSize === 'lg' || cardSize === 'xl')) && (
                          <p className="text-[10px] text-center text-muted-foreground leading-tight line-clamp-1 px-0.5">{card.manaCost ?? '—'}</p>
                        )}
                        <div className="flex gap-1 mt-1">
                          {isPick || isBurn ? (
                            <Button
                              size="sm"
                              variant="outline"
                              className={`flex-1 text-xs ${btnClass}`}
                              onClick={() => handleDequeue(packId, card.id)}
                            >
                              ✕ Undo
                            </Button>
                          ) : (
                            <>
                              {!picksDone && (
                                <Button
                                  size="sm"
                                  variant="default"
                                  className={`flex-1 text-xs ${btnClass}`}
                                  onClick={() => handleSelectPick(packId, card.id, requiredSelections)}
                                >
                                  Pick
                                </Button>
                              )}
                              {requiredBurns > 0 && !burnsDone && (
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  className={`flex-1 text-xs ${btnClass}`}
                                  onClick={() => handleSelectBurn(packId, card.id, requiredBurns)}
                                >
                                  <Flame className="h-3 w-3 mr-1" />
                                  Burn
                                </Button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })() : (
            <div className="flex items-center justify-center py-10 rounded-lg border border-dashed text-muted-foreground text-sm">
              <CheckCircle2 className="h-5 w-5 mr-2" />
              Waiting for other players…
            </div>
          )}
        </div>
      )}

      {/* ── AI seats overview ──────────────────────────────────────────────── */}
      {participants.some(p => p.isAI) && (
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-3">
            <h2 className="text-lg font-semibold text-muted-foreground">
              {isAIOnlyDraft ? 'AI Draft — Live' : 'AI Seats'}
            </h2>
            {isAIOnlyDraft && session.status === 'IN_PROGRESS' && (
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <span className="inline-block h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                Live
              </span>
            )}
          </div>
          <div
            className="grid gap-3"
            style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${isAIOnlyDraft ? '160px' : '140px'}, 1fr))` }}
          >
            {participants.filter(p => p.isAI).map((participant) => {
              const aiPack = packs.find(
                p => p.status === 'ACTIVE'
                  && p.roundNumber === currentRound
                  && p.currentSeat === participant.seatPosition,
              );
              const aiCards = aiPack?.cards.filter(c => c.status === 'IN_PACK') ?? [];
              const drafted = getDraftedCardsForParticipant(participant.id, packs, turnActions);
              const isActing = !!aiPack && aiCards.length > 0;
              // Most recently drafted card
              const lastPick = drafted.length > 0 ? drafted[drafted.length - 1] : null;

              return (
                <div
                  key={participant.id}
                  className={`flex flex-col gap-1.5 p-3 rounded-lg border transition-colors ${
                    isActing && isAIOnlyDraft
                      ? 'border-primary/50 bg-primary/5'
                      : 'bg-muted/30'
                  }`}
                >
                  {/* Seat header */}
                  <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
                    <span className="flex items-center gap-1">
                      {isActing && isAIOnlyDraft
                        ? <Zap className="h-3 w-3 text-primary animate-pulse" />
                        : <Bot className="h-3 w-3" />
                      }
                      {isAIOnlyDraft ? `Seat ${participant.seatPosition + 1}` : `AI · Seat ${participant.seatPosition + 1}`}
                    </span>
                    <span className={isActing && isAIOnlyDraft ? 'text-primary font-bold' : ''}>
                      {aiPack ? `${aiCards.length} left` : '—'}
                    </span>
                  </div>

                  {/* Strategy */}
                  {participant.aiStrategy && (
                    <div
                      className="text-[10px] text-muted-foreground/70 truncate"
                      title={strategyDesc[participant.aiStrategy]
                        ? `${participant.aiStrategy} — ${strategyDesc[participant.aiStrategy]}`
                        : participant.aiStrategy}
                    >
                      {participant.aiStrategy}
                    </div>
                  )}

                  {/* Pick count + progress bar */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">{drafted.length} picked</span>
                      {isActing && isAIOnlyDraft && (
                        <Loader2 className="h-3 w-3 animate-spin text-primary" />
                      )}
                    </div>
                    {isAIOnlyDraft && (() => {
                      const selectedCardsPerPack = (() => {
                        const cpp = s.cardsPerPack ?? 15;
                        const proc = cardsSelectedPerTurn + cardsBurnedPerTurn;
                        if (proc <= 0) return cpp;
                        const full = Math.floor(cpp / proc);
                        const rem = cpp % proc;
                        return full * cardsSelectedPerTurn + Math.min(cardsSelectedPerTurn, rem);
                      })();
                      const total = selectedCardsPerPack * roundCount;
                      const pct = total > 0 ? Math.min(100, (drafted.length / total) * 100) : 0;
                      return <Progress value={pct} className="h-1" />;
                    })()}
                  </div>

                  {/* Last picked card name */}
                  {isAIOnlyDraft && lastPick && (
                    <p className="text-[10px] text-muted-foreground truncate" title={lastPick.name}>
                      ↳ {lastPick.name}
                    </p>
                  )}

                  {/* Face-down pack indicator (non-AI-only mode) */}
                  {!isAIOnlyDraft && aiPack && aiCards.length > 0 && (
                    <div className="grid grid-cols-3 gap-0.5 mt-1">
                      {aiCards.slice(0, 6).map((c) => (
                        <div key={c.id} className="aspect-[5/7] rounded bg-muted border border-border" />
                      ))}
                      {aiCards.length > 6 && (
                        <div className="aspect-[5/7] rounded bg-muted/50 border border-dashed border-border flex items-center justify-center text-[10px] text-muted-foreground">
                          +{aiCards.length - 6}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Multi-human player list (handoff mode) ──────────────────────────── */}
      {isMultiHuman && (
        <div className="mb-8">
          <h2 className="text-lg font-semibold mb-3 text-muted-foreground">Human Players</h2>
          <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(160px, 1fr))` }}>
            {humanParticipants.map((participant) => {
              const isMe = participant.id === myParticipant?.id;
              const isActive = participant.id === activeParticipant?.id;
              const hasPack = packs.some(
                p => p.status === 'ACTIVE' && p.roundNumber === currentRound && p.currentSeat === participant.seatPosition,
              );
              const drafted = getDraftedCardsForParticipant(participant.id, packs, turnActions);
              return (
                <div
                  key={participant.id}
                  className={`flex flex-col gap-1 p-2 rounded-lg border ${isActive ? 'border-primary bg-primary/5' : 'bg-muted/30'}`}
                >
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="flex items-center gap-1">
                      <User className="h-3 w-3" />
                      {participant.user?.name ?? `Player ${participant.seatPosition + 1}`}
                      {isMe && <Badge variant="secondary" className="text-[10px] py-0 px-1">You</Badge>}
                    </span>
                    <span className="text-muted-foreground">Seat {participant.seatPosition + 1}</span>
                  </div>
                  <div className="text-xs text-muted-foreground">{drafted.length} drafted</div>
                  {hasPack && !isActive && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-xs h-7 mt-1"
                      onClick={() => setHandoffToId(participant.id)}
                    >
                      Switch to this player
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Active player's drafted pool ─────────────────────────────────────── */}
      {activeParticipant && (
        <div>
          <h2 className="text-xl font-bold mb-3">
            {activeParticipant.user?.name ?? `Player ${activeParticipant.seatPosition + 1}`}&apos;s Picks ({activeDrafted.length})
          </h2>
          {activeDrafted.length > 0 ? (
            <div className={`grid ${POOL_GRID_CLASSES[cardSize]}`}>
              {activeDrafted.map((card, index) => {
                const isXlImage = cardSize === 'xl' && viewMode === 'image';
                return (
                  <div key={`${card.id}-${index}`} className="relative">
                    <MTGCard
                      name={card.name}
                      imageUrl={card.imageUrl ?? undefined}
                      manaCost={card.manaCost ?? undefined}
                      type={card.type}
                      rarity={card.rarity}
                      oracleText={card.oracleText ?? undefined}
                      showDetails={isXlImage}
                      showHoverPreview={!isXlImage}
                      viewMode={viewMode}
                    />
                    {card.removedFromCube && (
                      <div className="absolute bottom-0 inset-x-0 bg-amber-500/90 text-white text-[9px] font-semibold text-center py-0.5 leading-tight">
                        Removed from cube
                      </div>
                    )}
                    {cardSize !== 'sm' && !(cardSize === 'xl' && viewMode === 'image') && (
                      <p className="text-[11px] text-center font-medium leading-tight line-clamp-1 px-0.5 mt-0.5">{card.name}</p>
                    )}
                    {(viewMode === 'image' ? cardSize === 'lg' : (cardSize === 'lg' || cardSize === 'xl')) && (
                      <p className="text-[10px] text-center text-muted-foreground leading-tight line-clamp-1 px-0.5">{card.manaCost ?? '—'}</p>
                    )}
                    <Badge className="absolute top-2 right-2 text-xs" variant="secondary">{index + 1}</Badge>
                  </div>
                );
              })}
            </div>
          ) : (
            <Card>
              <CardContent className="py-8 text-center">
                <p className="text-muted-foreground text-sm">No cards drafted yet</p>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
