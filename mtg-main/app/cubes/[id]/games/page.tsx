'use client';

import { useState, useMemo, useEffect, useRef } from 'react';
import { CARD_IMG_SIZES, type CardSize } from '@/components/card-display-controls';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useToast } from '@/hooks/use-toast';
import { formatDistanceToNow } from 'date-fns';
import {
  ArrowLeft,
  Sparkles,
  Scissors,
  Vote,
  Eye,
  HelpCircle,
  RefreshCw,
  Plus,
  MessageSquare,
  ChevronDown,
  ChevronUp,
  Gamepad2,
  CheckCircle2,
  XCircle,
  Grid3X3,
  Grid2X2,
  StretchHorizontal,
  LayoutGrid,
  Share2,
  Check,
  Link as LinkIcon,
  Download,
  Image as ImageIcon,
  Shuffle,
  BookOpen,
  RotateCcw,
  Trash2,
  Search,
  Package,
  Users,
  Library,
  Hash,
} from 'lucide-react';
import {
  BlueskyShareButton, BlueskyIcon,
  FacebookShareButton, FacebookIcon,
  FacebookMessengerShareButton, FacebookMessengerIcon,
  RedditShareButton, RedditIcon,
  ThreadsShareButton, ThreadsIcon,
  WhatsappShareButton, WhatsappIcon,
  XShareButton, XIcon,
} from 'react-share';
import {
  CubeCardFilter,
  emptyFilters,
  applyFilters,
  type CubeCardFilters,
} from '@/components/cube-card-filter';
import { toSnapshot, SCAFFOLD_CONFIG as SCAFFOLD_CONFIG_LIB, type CardSnapshot } from '@/lib/games/index';
import { deriveClues } from '@/lib/games/mystery-card';

// ── Type helpers ──────────────────────────────────────────────────────────────

type GameType =
  | 'BUILD_AROUND_ME' | 'CUT_ONE' | 'CUBE_COUNCIL' | 'WHATS_THE_DECK' | 'MYSTERY_CARD'
  | 'PICK_PASS_CUT' | 'NAME_THAT_ARCHETYPE' | 'THE_WHEEL' | 'ONE_HAS_TO_GO'
  | 'WHATS_MISSING' | 'FINISH_THE_PACK' | 'WHO_WANTS_THIS_CARD'
  | 'BUILD_THE_P1P1_PACK' | 'GUESS_THE_PICK_NUMBER';

// CardSnapshot is imported from @/lib/games/index — no local redefinition needed.

const GAME_META: Record<GameType, { label: string; icon: React.ReactNode; color: string; description: string }> = {
  BUILD_AROUND_ME: {
    label: 'Build Around Me',
    icon: <Sparkles className="h-4 w-4" />,
    color: 'text-amber-600',
    description: 'First-pick a key card, then debate the best supporting package.',
  },
  CUT_ONE: {
    label: 'Cut One',
    icon: <Scissors className="h-4 w-4" />,
    color: 'text-red-600',
    description: 'Whittle a 24-card pool down to 23. Argue the final slot.',
  },
  CUBE_COUNCIL: {
    label: 'Cube Council',
    icon: <Vote className="h-4 w-4" />,
    color: 'text-blue-600',
    description: 'Vote on which candidate earns the contested slot in the cube.',
  },
  WHATS_THE_DECK: {
    label: "What's the Deck?",
    icon: <Eye className="h-4 w-4" />,
    color: 'text-purple-600',
    description: "Guess the archetype from a partial draft pool — the answer may surprise you.",
  },
  MYSTERY_CARD: {
    label: 'Mystery Card',
    icon: <HelpCircle className="h-4 w-4" />,
    color: 'text-green-600',
    description: 'Solve clues to identify the hidden card. No peeking!',
  },
  PICK_PASS_CUT: {
    label: 'Pick / Pass / Cut',
    icon: <Shuffle className="h-4 w-4" />,
    color: 'text-orange-600',
    description: 'Three cards. Pick one, pass one, cut one from the cube.',
  },
  NAME_THAT_ARCHETYPE: {
    label: 'Name That Archetype',
    icon: <BookOpen className="h-4 w-4" />,
    color: 'text-teal-600',
    description: 'Four cards, one archetype. Can you name what they all want to do?',
  },
  THE_WHEEL: {
    label: 'The Wheel',
    icon: <RotateCcw className="h-4 w-4" />,
    color: 'text-indigo-600',
    description: 'P1P1 is revealed — which card in the pack wheels all the way back?',
  },
  ONE_HAS_TO_GO: {
    label: 'One Has to Go',
    icon: <Trash2 className="h-4 w-4" />,
    color: 'text-rose-600',
    description: 'Four cards filling similar roles — one must leave the cube.',
  },
  WHATS_MISSING: {
    label: "What's Missing?",
    icon: <Search className="h-4 w-4" />,
    color: 'text-amber-600',
    description: "Five core archetype cards — what ONE card from this cube completes the picture?",
  },
  FINISH_THE_PACK: {
    label: 'Finish the Pack',
    icon: <Package className="h-4 w-4" />,
    color: 'text-teal-600',
    description: 'All pack cards shown — spot the 3 best first picks hiding among 3 decoys.',
  },
  WHO_WANTS_THIS_CARD: {
    label: 'Who Wants This Card?',
    icon: <Users className="h-4 w-4" />,
    color: 'text-pink-600',
    description: 'One card, four archetypes — which strategy values it most?',
  },
  BUILD_THE_P1P1_PACK: {
    label: 'Build the P1P1 Pack',
    icon: <Library className="h-4 w-4" />,
    color: 'text-yellow-600',
    description: 'Build a 15-card pack from the cube — community votes on their P1P1.',
  },
  GUESS_THE_PICK_NUMBER: {
    label: 'Guess the Pick Number',
    icon: <Hash className="h-4 w-4" />,
    color: 'text-violet-600',
    description: 'When was this card drafted? Guess the pick number from a real draft.',
  },
};

// ── Small card thumbnail ──────────────────────────────────────────────────────
function CardThumb({ card, size = 'sm' }: { card: CardSnapshot; size?: 'sm' | 'md' | 'lg' }) {
  const { w, h } = CARD_IMG_SIZES[size];
  return (
    <div className={`${w} shrink-0`} title={card.name}>
      {card.imageUrl ? (
        <img
          src={card.imageUrl}
          alt={card.name}
          className={`w-full ${h} rounded-md object-cover`}
          loading="lazy"
        />
      ) : (
        <div className={`w-full ${h} rounded-md bg-muted flex items-center justify-center text-center p-1 text-[10px] font-medium leading-tight`}>
          {card.name}
        </div>
      )}
    </div>
  );
}

// ── Vote bar ──────────────────────────────────────────────────────────────────
function VoteBar({ label, votes, total }: { label: string; votes: number; total: number }) {
  const pct = total > 0 ? Math.round((votes / total) * 100) : 0;
  return (
    <div className="space-y-0.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium truncate max-w-[60%]">{label}</span>
        <span className="text-muted-foreground tabular-nums">{votes} · {pct}%</span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

// ── Comment thread ─────────────────────────────────────────────────────────────
function CommentThread({ game, cubeId }: { game: any; cubeId: string }) {
  const { data: session } = useSession();
  const [body, setBody] = useState('');
  const { toast } = useToast();
  const utils = trpc.useUtils();

  const addComment = trpc.cubeGames.addComment.useMutation({
    onSuccess: () => {
      utils.cubeGames.list.invalidate({ cubeId });
      setBody('');
      toast({ title: 'Comment posted!' });
    },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  return (
    <div className="mt-3 space-y-2">
      <h4 className="text-xs font-semibold uppercase text-muted-foreground tracking-wider flex items-center gap-1.5">
        <MessageSquare className="h-3.5 w-3.5" />
        Comments ({game.recentComments?.length ?? 0})
      </h4>
      <div className="space-y-2">
        {(game.recentComments ?? []).map((c: any) => (
          <div key={c.id} className="bg-muted/40 rounded p-2.5 text-xs space-y-0.5 border">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-primary">{c.author?.name ?? 'Guest'}</span>
              <span className="text-muted-foreground text-[10px]">
                {formatDistanceToNow(new Date(c.createdAt), { addSuffix: true })}
              </span>
            </div>
            <p className="text-foreground/90 whitespace-pre-wrap">{c.body}</p>
          </div>
        ))}
      </div>
      {session?.user ? (
        <div className="flex gap-2 items-end">
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Share your pick / argument…"
            rows={2}
            className="text-xs"
          />
          <Button
            size="sm"
            disabled={!body.trim() || addComment.isLoading}
            onClick={() => addComment.mutate({ gameId: game.id, body: body.trim() })}
          >
            Post
          </Button>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">Sign in to leave a comment.</p>
      )}
    </div>
  );
}

// ── Individual game card renderers ────────────────────────────────────────────

function BuildAroundMeCard({ game, cubeId, isOwner }: { game: any; cubeId: string; isOwner: boolean }) {
  const { data: session } = useSession();
  const { toast } = useToast();
  const utils = trpc.useUtils();
  const [showComments, setShowComments] = useState(false);
  const data = game.data as { featuredCard: CardSnapshot; supportingCards: CardSnapshot[]; prompt?: string };
  const hasPlayed = !!game.userVote;
  const resultsVisible = isOwner || hasPlayed || game.status === 'REVEALED' || !!game.revealData;

  const vote = trpc.cubeGames.vote.useMutation({
    onSuccess: () => { utils.cubeGames.list.invalidate({ cubeId }); toast({ title: 'Vote counted!' }); },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  return (
    <div className="space-y-4">
      {data.prompt && <p className="text-sm text-muted-foreground">{data.prompt}</p>}
      <div className="flex flex-wrap gap-3 items-start">
        <div className="flex flex-col items-center gap-1">
          <CardThumb card={data.featuredCard} size="md" />
          <Badge variant="outline" className="text-[10px] mt-0.5">First Pick</Badge>
        </div>
        <div>
          <p className="text-xs text-muted-foreground font-semibold mb-1">You opened this. What are you targeting next?</p>
          <div className="flex flex-wrap gap-1.5">
            {data.supportingCards.map((c) => (
              <button
                key={c.scryfallId}
                title={c.name}
                className={`rounded-md border-2 transition ${
                  game.userVote === c.scryfallId
                    ? 'border-primary'
                    : 'border-transparent hover:border-primary/50'
                }`}
                onClick={() => session?.user && vote.mutate({ gameId: game.id, value: c.scryfallId })}
              >
                <CardThumb card={c} size="sm" />
              </button>
            ))}
          </div>
        </div>
      </div>

      {!resultsVisible && game.status === 'ACTIVE' && (
        <div className="rounded-lg border border-dashed bg-muted/20 p-3 text-sm text-muted-foreground flex items-center gap-2">
          <HelpCircle className="h-4 w-4 shrink-0" />
          {session?.user ? 'Vote above to see how others answered.' : 'Sign in and vote to see results.'}
        </div>
      )}

      {/* Reveal */}
      {resultsVisible && game.revealData && (
        <div className="rounded-lg border bg-green-50 p-3 text-sm space-y-2">
          <p className="font-semibold text-green-800 flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4" /> Owner's Recommended Package
          </p>
          <p className="text-green-700 whitespace-pre-wrap">{(game.revealData as any).text}</p>
        </div>
      )}

      {/* Vote summary */}
      {resultsVisible && game.totalVotes > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs text-muted-foreground font-medium">{game.totalVotes} vote{game.totalVotes !== 1 ? 's' : ''} so far</p>
          {Object.entries(game.voteCounts as Record<string, number>)
            .sort(([, a], [, b]) => b - a)
            .slice(0, 5)
            .map(([sid, cnt]) => {
              const card = data.supportingCards.find((c) => c.scryfallId === sid);
              return <VoteBar key={sid} label={card?.name ?? sid} votes={cnt} total={game.totalVotes} />;
            })}
        </div>
      )}

      <button className="text-xs text-muted-foreground flex items-center gap-1 hover:text-foreground" onClick={() => setShowComments((v) => !v)}>
        {showComments ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        {showComments ? 'Hide' : 'Show'} discussion
      </button>
      {showComments && <CommentThread game={game} cubeId={cubeId} />}
    </div>
  );
}

function CutOneCard({ game, cubeId, isOwner }: { game: any; cubeId: string; isOwner: boolean }) {
  const { data: session } = useSession();
  const { toast } = useToast();
  const utils = trpc.useUtils();
  const [showComments, setShowComments] = useState(false);
  const data = game.data as { poolCards: CardSnapshot[]; prompt?: string };
  const hasPlayed = !!game.userVote;
  const resultsVisible = isOwner || hasPlayed || game.status === 'REVEALED' || !!game.revealData;

  const vote = trpc.cubeGames.vote.useMutation({
    onSuccess: () => { utils.cubeGames.list.invalidate({ cubeId }); toast({ title: 'Vote counted!' }); },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  return (
    <div className="space-y-4">
      {data.prompt && <p className="text-sm text-muted-foreground">{data.prompt}</p>}
      <p className="text-xs text-muted-foreground font-medium">
        {data.poolCards.length}-card pool → you need {data.poolCards.length - 1}. Click the card you'd cut.
      </p>
      <div className="flex flex-wrap gap-1.5">
        {data.poolCards.map((c) => {
          const votes = (game.voteCounts as Record<string, number>)[c.scryfallId] ?? 0;
          const pct = game.totalVotes > 0 ? Math.round((votes / game.totalVotes) * 100) : 0;
          return (
            <button
              key={c.scryfallId}
              title={c.name}
              className="relative rounded-md border-2 border-transparent hover:border-destructive/60 transition"
              onClick={() => session?.user && vote.mutate({ gameId: game.id, value: c.scryfallId })}
            >
              <CardThumb card={c} size="sm" />
              {resultsVisible && game.totalVotes > 0 && (
                <div className="absolute bottom-0 inset-x-0 bg-destructive/80 text-white text-[9px] text-center py-0.5 rounded-b-md font-bold">
                  {pct}%
                </div>
              )}
            </button>
          );
        })}
      </div>

      {!resultsVisible && game.status === 'ACTIVE' && (
        <div className="rounded-lg border border-dashed bg-muted/20 p-3 text-sm text-muted-foreground flex items-center gap-2">
          <HelpCircle className="h-4 w-4 shrink-0" />
          {session?.user ? 'Vote above to see how others answered.' : 'Sign in and vote to see results.'}
        </div>
      )}

      {resultsVisible && game.revealData && (
        <div className="rounded-lg border bg-green-50 p-3 text-sm space-y-1">
          <p className="font-semibold text-green-800 flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4" /> Owner's Cut
          </p>
          <p className="text-green-700 whitespace-pre-wrap">{(game.revealData as any).text}</p>
        </div>
      )}

      <button className="text-xs text-muted-foreground flex items-center gap-1 hover:text-foreground" onClick={() => setShowComments((v) => !v)}>
        {showComments ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        {showComments ? 'Hide' : 'Show'} discussion ({game.recentComments?.length ?? 0})
      </button>
      {showComments && <CommentThread game={game} cubeId={cubeId} />}
    </div>
  );
}

function CubeCouncilCard({ game, cubeId, isOwner }: { game: any; cubeId: string; isOwner: boolean }) {
  const { data: session } = useSession();
  const { toast } = useToast();
  const utils = trpc.useUtils();
  const [showComments, setShowComments] = useState(false);
  const data = game.data as { slotDescription: string; candidates: (CardSnapshot & { id: string })[]; prompt?: string };
  const hasPlayed = !!game.userVote;
  const resultsVisible = isOwner || hasPlayed || game.status === 'REVEALED' || !!game.revealData;

  const vote = trpc.cubeGames.vote.useMutation({
    onSuccess: () => { utils.cubeGames.list.invalidate({ cubeId }); toast({ title: 'Vote recorded!' }); },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  return (
    <div className="space-y-4">
      <p className="text-sm font-medium">{data.slotDescription}</p>
      {data.prompt && <p className="text-xs text-muted-foreground">{data.prompt}</p>}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {data.candidates.map((c) => {
          const votes = (game.voteCounts as Record<string, number>)[c.id] ?? 0;
          const pct = game.totalVotes > 0 ? Math.round((votes / game.totalVotes) * 100) : 0;
          return (
            <button
              key={c.id}
              className="text-left rounded-xl border-2 border-transparent hover:border-primary/50 transition p-2 space-y-1"
              onClick={() => session?.user && vote.mutate({ gameId: game.id, value: c.id })}
            >
              <CardThumb card={c} size="md" />
              <div className="text-xs font-medium mt-1 truncate">{c.name}</div>
              {resultsVisible && game.totalVotes > 0 && (
                <div className="space-y-0.5">
                  <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                    <div className="h-full bg-primary rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                  <p className="text-[10px] text-muted-foreground">{votes} vote{votes !== 1 ? 's' : ''} · {pct}%</p>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {!resultsVisible && game.status === 'ACTIVE' && (
        <div className="rounded-lg border border-dashed bg-muted/20 p-3 text-sm text-muted-foreground flex items-center gap-2">
          <HelpCircle className="h-4 w-4 shrink-0" />
          {session?.user ? 'Vote above to see how others answered.' : 'Sign in and vote to see results.'}
        </div>
      )}

      {resultsVisible && game.revealData && (
        <div className="rounded-lg border bg-green-50 p-3 text-sm space-y-1">
          <p className="font-semibold text-green-800 flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4" /> Decision
          </p>
          <p className="text-green-700 whitespace-pre-wrap">{(game.revealData as any).text}</p>
        </div>
      )}

      <button className="text-xs text-muted-foreground flex items-center gap-1 hover:text-foreground" onClick={() => setShowComments((v) => !v)}>
        {showComments ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        {showComments ? 'Hide' : 'Show'} discussion
      </button>
      {showComments && <CommentThread game={game} cubeId={cubeId} />}
    </div>
  );
}

function WhatsTheDeckCard({ game, cubeId, isOwner }: { game: any; cubeId: string; isOwner: boolean }) {
  const { data: session } = useSession();
  const { toast } = useToast();
  const utils = trpc.useUtils();
  const [showComments, setShowComments] = useState(false);
  const data = game.data as { revealedCards: CardSnapshot[]; prompt?: string };
  const hasPlayed = !!game.userVote;
  const resultsVisible = isOwner || hasPlayed || game.status === 'REVEALED' || !!game.revealData;

  const vote = trpc.cubeGames.vote.useMutation({
    onSuccess: () => { utils.cubeGames.list.invalidate({ cubeId }); toast({ title: 'Guess submitted!' }); },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const [guess, setGuess] = useState('');

  return (
    <div className="space-y-4">
      {data.prompt && <p className="text-sm text-muted-foreground">{data.prompt}</p>}
      <p className="text-xs font-medium text-muted-foreground">What deck is this drafter building?</p>
      <div className="flex flex-wrap gap-2">
        {data.revealedCards.map((c) => <CardThumb key={c.scryfallId} card={c} size="sm" />)}
      </div>

      {session?.user && game.status === 'ACTIVE' && !hasPlayed && (
        <div className="flex gap-2">
          <Input
            className="text-sm h-8"
            placeholder="e.g. Reanimator, RB Sacrifice…"
            value={guess}
            onChange={(e) => setGuess(e.target.value)}
          />
          <Button
            size="sm"
            disabled={!guess.trim()}
            onClick={() => { vote.mutate({ gameId: game.id, value: guess.trim() }); setGuess(''); }}
          >
            Guess
          </Button>
        </div>
      )}

      {!resultsVisible && game.status === 'ACTIVE' && (
        <div className="rounded-lg border border-dashed bg-muted/20 p-3 text-sm text-muted-foreground flex items-center gap-2">
          <HelpCircle className="h-4 w-4 shrink-0" />
          {session?.user ? 'Submit a guess above to see how others answered.' : 'Sign in and guess to see results.'}
        </div>
      )}

      {resultsVisible && game.totalVotes > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">{game.totalVotes} guess{game.totalVotes !== 1 ? 'es' : ''} submitted</p>
          {Object.entries(game.voteCounts as Record<string, number>)
            .sort(([, a], [, b]) => b - a)
            .slice(0, 8)
            .map(([val, cnt]) => <VoteBar key={val} label={val} votes={cnt} total={game.totalVotes} />)}
        </div>
      )}

      {resultsVisible && game.revealData && (
        <div className="rounded-lg border bg-green-50 p-3 text-sm space-y-1">
          <p className="font-semibold text-green-800 flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4" /> Reveal
          </p>
          <p className="text-green-700 whitespace-pre-wrap">{(game.revealData as any).text}</p>
        </div>
      )}

      <button className="text-xs text-muted-foreground flex items-center gap-1 hover:text-foreground" onClick={() => setShowComments((v) => !v)}>
        {showComments ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        {showComments ? 'Hide' : 'Show'} discussion
      </button>
      {showComments && <CommentThread game={game} cubeId={cubeId} />}
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function MysteryCardCard({ game, cubeId, isOwner: _isOwner }: { game: any; cubeId: string; isOwner: boolean }) {
  const { data: session } = useSession();
  const { toast } = useToast();
  const utils = trpc.useUtils();
  const [showComments, setShowComments] = useState(false);
  const data = game.data as { clues: string[]; customClue?: string; prompt?: string };
  // Combine auto clues + custom clue into one ordered list for display
  const allClues = [...(data.clues ?? []), ...(data.customClue ? [data.customClue] : [])];

  // Track whether this viewer has submitted a guess in this session
  const [hasGuessed, setHasGuessed] = useState(false);
  // Allow manually peeking the answer without submitting a guess
  const [peeked, setPeeked] = useState(false);
  const answerVisible = hasGuessed || peeked || game.status === 'REVEALED' || !!game.revealData;

  const vote = trpc.cubeGames.vote.useMutation({
    onSuccess: () => {
      utils.cubeGames.list.invalidate({ cubeId });
      toast({ title: 'Guess submitted!' });
      setHasGuessed(true);
    },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const [guess, setGuess] = useState('');

  return (
    <div className="space-y-4">
      {data.prompt && <p className="text-sm text-muted-foreground">{data.prompt}</p>}
      <ol className="space-y-1.5">
        {allClues.filter(Boolean).map((clue, i) => (
          <li key={i} className="flex items-start gap-2 text-sm">
            <Badge variant="outline" className="shrink-0 mt-0.5 text-xs">{i + 1}</Badge>
            <span>{clue}</span>
          </li>
        ))}
      </ol>

      {/* Guess input — only while active and signed in and answer not yet visible */}
      {game.status === 'ACTIVE' && session?.user && !answerVisible && (
        <div className="space-y-2">
          <div className="flex gap-2">
            <Input
              className="text-sm h-8"
              placeholder="Name your guess…"
              value={guess}
              onChange={(e) => setGuess(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && guess.trim()) {
                  vote.mutate({ gameId: game.id, value: guess.trim() });
                  setGuess('');
                }
              }}
            />
            <Button
              size="sm"
              disabled={!guess.trim() || vote.isLoading}
              onClick={() => { vote.mutate({ gameId: game.id, value: guess.trim() }); setGuess(''); }}
            >
              Guess
            </Button>
          </div>
          <button
            className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
            onClick={() => setPeeked(true)}
          >
            Reveal answer without guessing
          </button>
        </div>
      )}

      {/* Answer — shown after a guess or peek, or once the game is revealed */}
      {answerVisible && game.revealData && (
        <div className="rounded-lg border bg-green-50 p-3 text-sm space-y-2">
          <p className="font-semibold text-green-800 flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4" /> The Answer
          </p>
          <div className="flex items-start gap-3">
            {(game.revealData as any).imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={(game.revealData as any).imageUrl}
                alt={(game.revealData as any).answer}
                className="w-16 rounded-md border shrink-0"
              />
            )}
            <div>
              <p className="text-green-700 font-bold text-base">{(game.revealData as any).answer}</p>
              {(game.revealData as any).text && (
                <p className="text-green-600 text-xs whitespace-pre-wrap mt-1">{(game.revealData as any).text}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Locked answer placeholder — active game, answer not yet visible */}
      {game.status === 'ACTIVE' && !answerVisible && (
        <div className="rounded-lg border border-dashed bg-muted/20 p-3 text-sm text-muted-foreground flex items-center gap-2">
          <HelpCircle className="h-4 w-4 shrink-0" />
          {session?.user
            ? 'Submit a guess above to reveal the answer.'
            : 'Sign in and submit a guess to reveal the answer.'}
        </div>
      )}

      {/* Guess leaderboard — visible once the viewer has guessed or peeked */}
      {answerVisible && game.totalVotes > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">{game.totalVotes} guess{game.totalVotes !== 1 ? 'es' : ''} submitted</p>
          {Object.entries(game.voteCounts as Record<string, number>)
            .sort(([, a], [, b]) => b - a)
            .slice(0, 6)
            .map(([val, cnt]) => <VoteBar key={val} label={val} votes={cnt} total={game.totalVotes} />)}
        </div>
      )}

      <button className="text-xs text-muted-foreground flex items-center gap-1 hover:text-foreground" onClick={() => setShowComments((v) => !v)}>
        {showComments ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        {showComments ? 'Hide' : 'Show'} discussion
      </button>
      {showComments && <CommentThread game={game} cubeId={cubeId} />}
    </div>
  );
}

// ── New game card renderers ───────────────────────────────────────────────────

function PickPassCutCard({ game, cubeId, isOwner }: { game: any; cubeId: string; isOwner: boolean }) {
  const { data: session } = useSession();
  const { toast } = useToast();
  const utils = trpc.useUtils();
  const [showComments, setShowComments] = useState(false);
  const data = game.data as { cards: CardSnapshot[]; prompt?: string };
  const hasPlayed = !!game.userVote;
  const resultsVisible = isOwner || hasPlayed || game.status === 'REVEALED' || !!game.revealData;

  const vote = trpc.cubeGames.vote.useMutation({
    onSuccess: () => { utils.cubeGames.list.invalidate({ cubeId }); toast({ title: 'Vote counted!' }); },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const OPTIONS = ['Pick', 'Pass', 'Cut'] as const;
  type PpcOption = typeof OPTIONS[number];

  return (
    <div className="space-y-4">
      {data.prompt && <p className="text-sm text-muted-foreground">{data.prompt}</p>}
      <p className="text-xs text-muted-foreground font-medium">Three cards — pick one, pass one, cut one from the cube.</p>
      <div className="space-y-3">
        {data.cards.map((c) => {
          const userVote = game.userVote ? JSON.parse(game.userVote) : {};
          const myPick: PpcOption | undefined = userVote[c.scryfallId];
          return (
            <div key={c.scryfallId} className="flex items-center gap-3">
              <CardThumb card={c} size="sm" />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium truncate mb-1">{c.name}</p>
                <div className="flex gap-1.5 flex-wrap">
                  {OPTIONS.map((opt) => {
                    const key = `${c.scryfallId}:${opt}`;
                    const cnt = (game.voteCounts as Record<string, number>)[key] ?? 0;
                    const pct = game.totalVotes > 0 ? Math.round((cnt / game.totalVotes) * 100) : 0;
                    const active = myPick === opt;
                    const color = opt === 'Pick' ? 'bg-green-100 border-green-400 text-green-800' : opt === 'Pass' ? 'bg-yellow-100 border-yellow-400 text-yellow-800' : 'bg-red-100 border-red-400 text-red-800';
                    return (
                      <button
                        key={opt}
                        onClick={() => {
                          if (!session?.user) return;
                          const next = { ...userVote, [c.scryfallId]: opt };
                          vote.mutate({ gameId: game.id, value: JSON.stringify(next) });
                        }}
                        className={`px-2 py-0.5 rounded border text-[11px] font-medium transition ${active ? color : 'border-muted text-muted-foreground hover:border-foreground/40'}`}
                      >
                        {opt}{resultsVisible && game.totalVotes > 0 && ` ${pct}%`}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {!resultsVisible && game.status === 'ACTIVE' && (
        <div className="rounded-lg border border-dashed bg-muted/20 p-3 text-sm text-muted-foreground flex items-center gap-2">
          <HelpCircle className="h-4 w-4 shrink-0" />
          {session?.user ? 'Vote above to see how others answered.' : 'Sign in and vote to see results.'}
        </div>
      )}
      {resultsVisible && game.revealData && (
        <div className="rounded-lg border bg-green-50 p-3 text-sm space-y-1">
          <p className="font-semibold text-green-800 flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4" /> Owner's Verdict</p>
          <p className="text-green-700 whitespace-pre-wrap">{(game.revealData as any).text}</p>
        </div>
      )}
      <button className="text-xs text-muted-foreground flex items-center gap-1 hover:text-foreground" onClick={() => setShowComments((v) => !v)}>
        {showComments ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        {showComments ? 'Hide' : 'Show'} discussion
      </button>
      {showComments && <CommentThread game={game} cubeId={cubeId} />}
    </div>
  );
}

function NameThatArchetypeCard({ game, cubeId, isOwner }: { game: any; cubeId: string; isOwner: boolean }) {
  const { data: session } = useSession();
  const { toast } = useToast();
  const utils = trpc.useUtils();
  const [showComments, setShowComments] = useState(false);
  const [guess, setGuess] = useState('');
  const data = game.data as { cards: CardSnapshot[]; prompt?: string };
  const hasPlayed = !!game.userVote;
  const resultsVisible = isOwner || hasPlayed || game.status === 'REVEALED' || !!game.revealData;

  const vote = trpc.cubeGames.vote.useMutation({
    onSuccess: () => { utils.cubeGames.list.invalidate({ cubeId }); toast({ title: 'Guess submitted!' }); },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  return (
    <div className="space-y-4">
      {data.prompt && <p className="text-sm text-muted-foreground">{data.prompt}</p>}
      <p className="text-xs font-medium text-muted-foreground">Four cards. What archetype do they all share?</p>
      <div className="flex flex-wrap gap-2">
        {data.cards.map((c) => <CardThumb key={c.scryfallId} card={c} size="sm" />)}
      </div>
      {session?.user && game.status === 'ACTIVE' && !hasPlayed && (
        <div className="flex gap-2">
          <Input className="text-sm h-8" placeholder="e.g. RG Stompy, WB Tokens…" value={guess} onChange={(e) => setGuess(e.target.value)} />
          <Button size="sm" disabled={!guess.trim()} onClick={() => { vote.mutate({ gameId: game.id, value: guess.trim() }); setGuess(''); }}>Guess</Button>
        </div>
      )}
      {!resultsVisible && game.status === 'ACTIVE' && (
        <div className="rounded-lg border border-dashed bg-muted/20 p-3 text-sm text-muted-foreground flex items-center gap-2">
          <HelpCircle className="h-4 w-4 shrink-0" />
          {session?.user ? 'Submit a guess above to see how others answered.' : 'Sign in and guess to see results.'}
        </div>
      )}
      {resultsVisible && game.totalVotes > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">{game.totalVotes} guess{game.totalVotes !== 1 ? 'es' : ''}</p>
          {Object.entries(game.voteCounts as Record<string, number>).sort(([, a], [, b]) => b - a).slice(0, 6).map(([v, cnt]) => <VoteBar key={v} label={v} votes={cnt} total={game.totalVotes} />)}
        </div>
      )}
      {resultsVisible && game.revealData && (
        <div className="rounded-lg border bg-green-50 p-3 text-sm space-y-1">
          <p className="font-semibold text-green-800 flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4" /> The Archetype</p>
          <p className="text-green-700 whitespace-pre-wrap">{(game.revealData as any).text}</p>
        </div>
      )}
      <button className="text-xs text-muted-foreground flex items-center gap-1 hover:text-foreground" onClick={() => setShowComments((v) => !v)}>
        {showComments ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        {showComments ? 'Hide' : 'Show'} discussion
      </button>
      {showComments && <CommentThread game={game} cubeId={cubeId} />}
    </div>
  );
}

function TheWheelCard({ game, cubeId, isOwner }: { game: any; cubeId: string; isOwner: boolean }) {
  const { data: session } = useSession();
  const { toast } = useToast();
  const utils = trpc.useUtils();
  const [showComments, setShowComments] = useState(false);
  const data = game.data as { p1p1Card: CardSnapshot; packCards: CardSnapshot[]; prompt?: string };
  const hasPlayed = !!game.userVote;
  const resultsVisible = isOwner || hasPlayed || game.status === 'REVEALED' || !!game.revealData;

  const vote = trpc.cubeGames.vote.useMutation({
    onSuccess: () => { utils.cubeGames.list.invalidate({ cubeId }); toast({ title: 'Vote counted!' }); },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  return (
    <div className="space-y-4">
      {data.prompt && <p className="text-sm text-muted-foreground">{data.prompt}</p>}
      <div className="flex items-start gap-4 flex-wrap">
        <div className="flex flex-col items-center gap-1">
          <CardThumb card={data.p1p1Card} size="md" />
          <Badge variant="outline" className="text-[10px]">P1P1</Badge>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium text-muted-foreground mb-1.5">Which card wheels back to the original drafter?</p>
          <div className="flex flex-wrap gap-1.5">
            {data.packCards.map((c) => {
              const votes = (game.voteCounts as Record<string, number>)[c.scryfallId] ?? 0;
              const pct = game.totalVotes > 0 ? Math.round((votes / game.totalVotes) * 100) : 0;
              return (
                <button
                  key={c.scryfallId}
                  title={c.name}
                  className={`relative rounded-md border-2 transition ${game.userVote === c.scryfallId ? 'border-primary' : 'border-transparent hover:border-primary/50'}`}
                  onClick={() => session?.user && vote.mutate({ gameId: game.id, value: c.scryfallId })}
                >
                  <CardThumb card={c} size="sm" />
                  {resultsVisible && game.totalVotes > 0 && (
                    <div className="absolute bottom-0 inset-x-0 bg-primary/80 text-white text-[9px] text-center py-0.5 rounded-b-md font-bold">{pct}%</div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      {!resultsVisible && game.status === 'ACTIVE' && (
        <div className="rounded-lg border border-dashed bg-muted/20 p-3 text-sm text-muted-foreground flex items-center gap-2">
          <HelpCircle className="h-4 w-4 shrink-0" />
          {session?.user ? 'Vote above to see how others answered.' : 'Sign in and vote to see results.'}
        </div>
      )}
      {resultsVisible && game.revealData && (
        <div className="rounded-lg border bg-green-50 p-3 text-sm space-y-1">
          <p className="font-semibold text-green-800 flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4" /> The Wheeler</p>
          <p className="text-green-700 whitespace-pre-wrap">{(game.revealData as any).text}</p>
        </div>
      )}
      <button className="text-xs text-muted-foreground flex items-center gap-1 hover:text-foreground" onClick={() => setShowComments((v) => !v)}>
        {showComments ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        {showComments ? 'Hide' : 'Show'} discussion
      </button>
      {showComments && <CommentThread game={game} cubeId={cubeId} />}
    </div>
  );
}

function OneHasToGoCard({ game, cubeId, isOwner }: { game: any; cubeId: string; isOwner: boolean }) {
  const { data: session } = useSession();
  const { toast } = useToast();
  const utils = trpc.useUtils();
  const [showComments, setShowComments] = useState(false);
  const data = game.data as { cards: CardSnapshot[]; roleDescription: string; prompt?: string };
  const hasPlayed = !!game.userVote;
  const resultsVisible = isOwner || hasPlayed || game.status === 'REVEALED' || !!game.revealData;

  const vote = trpc.cubeGames.vote.useMutation({
    onSuccess: () => { utils.cubeGames.list.invalidate({ cubeId }); toast({ title: 'Vote counted!' }); },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  return (
    <div className="space-y-4">
      <p className="text-sm font-medium">{data.roleDescription}</p>
      {data.prompt && <p className="text-xs text-muted-foreground">{data.prompt}</p>}
      <p className="text-xs text-muted-foreground">All four cards fill the same role. Click the one you'd cut.</p>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {data.cards.map((c) => {
          const votes = (game.voteCounts as Record<string, number>)[c.scryfallId] ?? 0;
          const pct = game.totalVotes > 0 ? Math.round((votes / game.totalVotes) * 100) : 0;
          return (
            <button
              key={c.scryfallId}
              className={`text-left rounded-xl border-2 transition p-2 space-y-1 ${game.userVote === c.scryfallId ? 'border-destructive' : 'border-transparent hover:border-destructive/50'}`}
              onClick={() => session?.user && vote.mutate({ gameId: game.id, value: c.scryfallId })}
            >
              <CardThumb card={c} size="md" />
              <p className="text-xs font-medium truncate">{c.name}</p>
              {resultsVisible && game.totalVotes > 0 && <p className="text-[10px] text-muted-foreground">{votes} vote{votes !== 1 ? 's' : ''} · {pct}%</p>}
            </button>
          );
        })}
      </div>
      {!resultsVisible && game.status === 'ACTIVE' && (
        <div className="rounded-lg border border-dashed bg-muted/20 p-3 text-sm text-muted-foreground flex items-center gap-2">
          <HelpCircle className="h-4 w-4 shrink-0" />
          {session?.user ? 'Vote above to see how others answered.' : 'Sign in and vote to see results.'}
        </div>
      )}
      {resultsVisible && game.revealData && (
        <div className="rounded-lg border bg-green-50 p-3 text-sm space-y-1">
          <p className="font-semibold text-green-800 flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4" /> Owner's Cut</p>
          <p className="text-green-700 whitespace-pre-wrap">{(game.revealData as any).text}</p>
        </div>
      )}
      <button className="text-xs text-muted-foreground flex items-center gap-1 hover:text-foreground" onClick={() => setShowComments((v) => !v)}>
        {showComments ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        {showComments ? 'Hide' : 'Show'} discussion
      </button>
      {showComments && <CommentThread game={game} cubeId={cubeId} />}
    </div>
  );
}

function WhatsMissingCard({ game, cubeId, isOwner }: { game: any; cubeId: string; isOwner: boolean }) {
  const { data: session } = useSession();
  const { toast } = useToast();
  const utils = trpc.useUtils();
  const [showComments, setShowComments] = useState(false);
  const [guess, setGuess] = useState('');
  const data = game.data as { cards: CardSnapshot[]; prompt?: string };
  const hasPlayed = !!game.userVote;
  const resultsVisible = isOwner || hasPlayed || game.status === 'REVEALED' || !!game.revealData;

  const vote = trpc.cubeGames.vote.useMutation({
    onSuccess: () => { utils.cubeGames.list.invalidate({ cubeId }); toast({ title: 'Guess submitted!' }); },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  return (
    <div className="space-y-4">
      {data.prompt && <p className="text-sm text-muted-foreground">{data.prompt}</p>}
      <p className="text-xs font-medium text-muted-foreground">These cards form the core of an archetype. What's the one card that completes the picture?</p>
      <div className="flex flex-wrap gap-2">
        {data.cards.map((c) => <CardThumb key={c.scryfallId} card={c} size="sm" />)}
      </div>
      {session?.user && game.status === 'ACTIVE' && !hasPlayed && (
        <div className="flex gap-2">
          <Input className="text-sm h-8" placeholder="Name a card from this cube…" value={guess} onChange={(e) => setGuess(e.target.value)} />
          <Button size="sm" disabled={!guess.trim()} onClick={() => { vote.mutate({ gameId: game.id, value: guess.trim() }); setGuess(''); }}>Submit</Button>
        </div>
      )}
      {!resultsVisible && game.status === 'ACTIVE' && (
        <div className="rounded-lg border border-dashed bg-muted/20 p-3 text-sm text-muted-foreground flex items-center gap-2">
          <HelpCircle className="h-4 w-4 shrink-0" />
          {session?.user ? 'Submit a guess above to see how others answered.' : 'Sign in and guess to see results.'}
        </div>
      )}
      {resultsVisible && game.totalVotes > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">{game.totalVotes} suggestion{game.totalVotes !== 1 ? 's' : ''}</p>
          {Object.entries(game.voteCounts as Record<string, number>).sort(([, a], [, b]) => b - a).slice(0, 8).map(([v, cnt]) => <VoteBar key={v} label={v} votes={cnt} total={game.totalVotes} />)}
        </div>
      )}
      {resultsVisible && game.revealData && (
        <div className="rounded-lg border bg-green-50 p-3 text-sm space-y-1">
          <p className="font-semibold text-green-800 flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4" /> The Missing Piece</p>
          <p className="text-green-700 whitespace-pre-wrap">{(game.revealData as any).text}</p>
        </div>
      )}
      <button className="text-xs text-muted-foreground flex items-center gap-1 hover:text-foreground" onClick={() => setShowComments((v) => !v)}>
        {showComments ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        {showComments ? 'Hide' : 'Show'} discussion
      </button>
      {showComments && <CommentThread game={game} cubeId={cubeId} />}
    </div>
  );
}

function FinishThePackCard({ game, cubeId, isOwner }: { game: any; cubeId: string; isOwner: boolean }) {
  const { toast } = useToast();
  const utils = trpc.useUtils();
  const [showComments, setShowComments] = useState(false);
  // Tracks which 3 cards the player has selected as their picks
  const [selected, setSelected] = useState<Set<string>>(new Set());
  // Whether the player has submitted their answer
  const [submitted, setSubmitted] = useState(false);

  // Support both the new shape (packCards/firstPicks/decoys) and the legacy shape
  // (revealedCards/hiddenCards) so existing games don't crash.
  const rawData = game.data as Record<string, any>;
  const rawReveal = game.revealData as Record<string, any> | null;

  const packCards: CardSnapshot[] = (rawData.packCards ?? rawData.revealedCards ?? []) as CardSnapshot[];

  const data = { packCards, prompt: rawData.prompt as string | undefined };

  // Normalise reveal: new shape has firstPicks/decoys; legacy shape has hiddenCards (treat as firstPicks, no decoys)
  const revealData: { firstPicks: CardSnapshot[]; decoys: CardSnapshot[] } | null = rawReveal
    ? {
        firstPicks: (rawReveal.firstPicks ?? rawReveal.hiddenCards ?? []) as CardSnapshot[],
        decoys: (rawReveal.decoys ?? []) as CardSnapshot[],
      }
    : null;

  // The answer is visible to the owner at all times, or to everyone once revealed
  const answerVisible = isOwner || game.status === 'REVEALED' || !!revealData;

  const vote = trpc.cubeGames.vote.useMutation({
    onSuccess: () => {
      utils.cubeGames.list.invalidate({ cubeId });
    },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  function toggleCard(id: string) {
    if (submitted || game.status !== 'ACTIVE' || answerVisible) return;
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else if (next.size < 3) {
        next.add(id);
      }
      return next;
    });
  }

  function submitAnswer() {
    if (selected.size !== 3) return;
    const value = Array.from(selected).sort().join(',');
    vote.mutate({ gameId: game.id, value });
    setSubmitted(true);
  }

  // Determine player result once submitted or revealed
  const firstPickIds = new Set((revealData?.firstPicks ?? []).map((c) => c.scryfallId));
  const decoyIds = new Set((revealData?.decoys ?? []).map((c) => c.scryfallId));

  const userPickedIds: Set<string> = (() => {
    if (!submitted && !game.userVote) return new Set();
    const raw: string = game.userVote ?? Array.from(selected).sort().join(',');
    return new Set(raw.split(',').filter(Boolean));
  })();

  const hasResult = (submitted || !!game.userVote) && answerVisible && revealData;
  const playerWon = hasResult
    ? userPickedIds.size === 3 &&
      [...userPickedIds].every((id) => firstPickIds.has(id)) &&
      [...userPickedIds].every((id) => !decoyIds.has(id))
    : false;

  function cardStatus(id: string): 'firstPick' | 'decoy' | 'neutral' | 'playerPicked' {
    if (!answerVisible && !submitted) return 'neutral';
    if (answerVisible && firstPickIds.has(id)) return 'firstPick';
    if (answerVisible && decoyIds.has(id)) return 'decoy';
    if (userPickedIds.has(id)) return 'playerPicked';
    return 'neutral';
  }

  return (
    <div className="space-y-4">
      {data.prompt && <p className="text-sm text-muted-foreground">{data.prompt}</p>}

      {/* Instructions */}
      {game.status === 'ACTIVE' && !submitted && !game.userVote && !answerVisible && (
        <div className="rounded-lg bg-muted/30 border px-3 py-2 text-xs text-muted-foreground space-y-0.5">
          <p className="font-medium text-foreground">Can you spot the 3 first picks?</p>
          <p>Select exactly 3 cards you think a skilled drafter would snap up first. Watch out — 3 decoys are hiding in the pack. The creator has made the decoys <strong>clearly weaker</strong> than the real first picks.</p>
        </div>
      )}

      {/* Win / loss banner */}
      {hasResult && (
        <div className={`rounded-lg border p-3 text-sm font-semibold flex items-center gap-2 ${playerWon ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
          {playerWon
            ? <><CheckCircle2 className="h-4 w-4 shrink-0" /> You got it! All 3 first picks identified correctly.</>
            : <><XCircle className="h-4 w-4 shrink-0" /> Not quite — see the correct first picks below.</>
          }
        </div>
      )}

      {/* Pack cards grid */}
      <div className="flex flex-wrap gap-2">
        {packCards.map((c) => {
          const status = cardStatus(c.scryfallId);
          const isPlayerSelected = selected.has(c.scryfallId);
          let ring = '';
          let badge: React.ReactNode = null;
          if (status === 'firstPick') {
            ring = 'ring-2 ring-green-500';
            badge = <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 bg-green-500 text-white text-[9px] font-bold px-1 rounded-full whitespace-nowrap">✓ First Pick</span>;
          } else if (status === 'decoy') {
            ring = 'ring-2 ring-red-400';
            badge = <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 bg-red-400 text-white text-[9px] font-bold px-1 rounded-full whitespace-nowrap">✗ Decoy</span>;
          } else if (isPlayerSelected) {
            ring = 'ring-2 ring-primary';
          }
          const clickable = game.status === 'ACTIVE' && !submitted && !game.userVote && !answerVisible;
          return (
            <div
              key={c.scryfallId}
              className={`relative mt-2 ${clickable ? 'cursor-pointer' : ''}`}
              onClick={() => clickable && toggleCard(c.scryfallId)}
              title={c.name}
            >
              <div className={`rounded-md overflow-hidden ${ring}`}>
                <CardThumb card={c} size="sm" />
              </div>
              {badge}
              {/* Show player's pick marker when submitted but no reveal yet */}
              {isPlayerSelected && !answerVisible && submitted && (
                <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground text-[9px] font-bold px-1 rounded-full whitespace-nowrap">Your pick</span>
              )}
            </div>
          );
        })}
      </div>

      {/* Selection count + submit */}
      {game.status === 'ACTIVE' && !submitted && !game.userVote && !answerVisible && (
        <div className="flex items-center gap-3">
          <p className="text-xs text-muted-foreground">
            {selected.size < 3 ? `Select ${3 - selected.size} more card${3 - selected.size !== 1 ? 's' : ''}` : 'Ready to submit!'}
          </p>
          <Button size="sm" disabled={selected.size !== 3 || vote.isLoading} onClick={submitAnswer}>
            Lock In Picks
          </Button>
        </div>
      )}

      {/* Reveal: first picks + decoys */}
      {answerVisible && revealData && (
        <div className="space-y-3">
          <div className="rounded-lg border bg-green-50 p-3 text-sm space-y-2">
            <p className="font-semibold text-green-800 flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4" /> First Picks
            </p>
            <div className="flex flex-wrap gap-2">
              {revealData.firstPicks.map((c) => (
                <div key={c.scryfallId} className="flex flex-col items-center gap-0.5">
                  <CardThumb card={c} size="sm" />
                  <span className="text-[10px] text-green-700 font-medium text-center max-w-[40px] truncate">{c.name}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-lg border bg-red-50 p-3 text-sm space-y-2">
            <p className="font-semibold text-red-700 flex items-center gap-1.5">
              <XCircle className="h-4 w-4" /> Decoys
            </p>
            <div className="flex flex-wrap gap-2">
              {revealData.decoys.map((c) => (
                <div key={c.scryfallId} className="flex flex-col items-center gap-0.5">
                  <CardThumb card={c} size="sm" />
                  <span className="text-[10px] text-red-600 font-medium text-center max-w-[40px] truncate">{c.name}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Leaderboard: who got it right */}
      {answerVisible && game.totalVotes > 0 && revealData && (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">{game.totalVotes} player{game.totalVotes !== 1 ? 's' : ''} guessed</p>
          {(() => {
            const correctAnswer = revealData.firstPicks.map((c) => c.scryfallId).sort().join(',');
            const correctCount = Object.entries(game.voteCounts as Record<string, number>).find(([v]) => v === correctAnswer)?.[1] ?? 0;
            const pct = Math.round((correctCount / game.totalVotes) * 100);
            return (
              <div className="text-xs text-muted-foreground">
                <span className="font-medium text-green-700">{correctCount}</span> of {game.totalVotes} ({pct}%) picked all 3 first picks correctly.
              </div>
            );
          })()}
        </div>
      )}

      <button className="text-xs text-muted-foreground flex items-center gap-1 hover:text-foreground" onClick={() => setShowComments((v) => !v)}>
        {showComments ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        {showComments ? 'Hide' : 'Show'} discussion
      </button>
      {showComments && <CommentThread game={game} cubeId={cubeId} />}
    </div>
  );
}

function WhoWantsThisCardCard({ game, cubeId, isOwner }: { game: any; cubeId: string; isOwner: boolean }) {
  const { data: session } = useSession();
  const { toast } = useToast();
  const utils = trpc.useUtils();
  const [showComments, setShowComments] = useState(false);
  const data = game.data as { card: CardSnapshot; archetypes: string[]; prompt?: string };
  const hasPlayed = !!game.userVote;
  const resultsVisible = isOwner || hasPlayed || game.status === 'REVEALED' || !!game.revealData;

  const vote = trpc.cubeGames.vote.useMutation({
    onSuccess: () => { utils.cubeGames.list.invalidate({ cubeId }); toast({ title: 'Vote recorded!' }); },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  return (
    <div className="space-y-4">
      {data.prompt && <p className="text-sm text-muted-foreground">{data.prompt}</p>}
      <div className="flex items-start gap-3 flex-wrap">
        <div className="flex flex-col items-center gap-1">
          <CardThumb card={data.card} size="md" />
          <p className="text-xs font-medium text-center">{data.card.name}</p>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium text-muted-foreground mb-2">Which archetype values this card most?</p>
          <div className="grid grid-cols-2 gap-2">
            {data.archetypes.map((arch) => {
              const cnt = (game.voteCounts as Record<string, number>)[arch] ?? 0;
              const pct = game.totalVotes > 0 ? Math.round((cnt / game.totalVotes) * 100) : 0;
              return (
                <button
                  key={arch}
                  className={`rounded-lg border-2 p-2 text-xs font-medium transition text-left space-y-1 ${game.userVote === arch ? 'border-primary bg-primary/5' : 'border-transparent hover:border-primary/40'}`}
                  onClick={() => session?.user && vote.mutate({ gameId: game.id, value: arch })}
                >
                  <span className="block truncate">{arch}</span>
                  {resultsVisible && game.totalVotes > 0 && (
                    <div className="h-1 w-full rounded-full bg-muted overflow-hidden">
                      <div className="h-full bg-primary rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  )}
                  {resultsVisible && game.totalVotes > 0 && <span className="text-[10px] text-muted-foreground">{cnt} · {pct}%</span>}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      {!resultsVisible && game.status === 'ACTIVE' && (
        <div className="rounded-lg border border-dashed bg-muted/20 p-3 text-sm text-muted-foreground flex items-center gap-2">
          <HelpCircle className="h-4 w-4 shrink-0" />
          {session?.user ? 'Vote above to see how others answered.' : 'Sign in and vote to see results.'}
        </div>
      )}
      {resultsVisible && game.revealData && (
        <div className="rounded-lg border bg-green-50 p-3 text-sm space-y-1">
          <p className="font-semibold text-green-800 flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4" /> Owner's Take</p>
          <p className="text-green-700 whitespace-pre-wrap">{(game.revealData as any).text}</p>
        </div>
      )}
      <button className="text-xs text-muted-foreground flex items-center gap-1 hover:text-foreground" onClick={() => setShowComments((v) => !v)}>
        {showComments ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        {showComments ? 'Hide' : 'Show'} discussion
      </button>
      {showComments && <CommentThread game={game} cubeId={cubeId} />}
    </div>
  );
}

function BuildTheP1P1PackCard({ game, cubeId, isOwner }: { game: any; cubeId: string; isOwner: boolean }) {
  const { data: session } = useSession();
  const { toast } = useToast();
  const utils = trpc.useUtils();
  const [showComments, setShowComments] = useState(false);
  const data = game.data as { packCards: CardSnapshot[]; prompt?: string };
  const hasPlayed = !!game.userVote;
  const resultsVisible = isOwner || hasPlayed || game.status === 'REVEALED' || !!game.revealData;

  const vote = trpc.cubeGames.vote.useMutation({
    onSuccess: () => { utils.cubeGames.list.invalidate({ cubeId }); toast({ title: 'Vote counted!' }); },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  return (
    <div className="space-y-4">
      {data.prompt && <p className="text-sm text-muted-foreground">{data.prompt}</p>}
      <p className="text-xs font-medium text-muted-foreground">
        Here's the pack — which card do you take Pack 1, Pick 1?
      </p>
      <div className="flex flex-wrap gap-1.5">
        {(data.packCards ?? []).map((c) => {
          const votes = (game.voteCounts as Record<string, number>)[c.scryfallId] ?? 0;
          const pct = game.totalVotes > 0 ? Math.round((votes / game.totalVotes) * 100) : 0;
          return (
            <button
              key={c.scryfallId}
              title={c.name}
              className={`relative rounded-md border-2 transition ${
                game.userVote === c.scryfallId ? 'border-primary' : 'border-transparent hover:border-primary/50'
              }`}
              onClick={() => session?.user && vote.mutate({ gameId: game.id, value: c.scryfallId })}
            >
              <CardThumb card={c} size="sm" />
              {resultsVisible && game.totalVotes > 0 && (
                <div className="absolute bottom-0 inset-x-0 bg-primary/80 text-white text-[9px] text-center py-0.5 rounded-b-md font-bold">
                  {pct}%
                </div>
              )}
            </button>
          );
        })}
      </div>

      {!resultsVisible && game.status === 'ACTIVE' && (
        <div className="rounded-lg border border-dashed bg-muted/20 p-3 text-sm text-muted-foreground flex items-center gap-2">
          <HelpCircle className="h-4 w-4 shrink-0" />
          {session?.user ? 'Click a card above to cast your P1P1 vote and see results.' : 'Sign in and vote to see results.'}
        </div>
      )}

      {resultsVisible && game.totalVotes > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">{game.totalVotes} pick{game.totalVotes !== 1 ? 's' : ''} so far</p>
          {Object.entries(game.voteCounts as Record<string, number>)
            .sort(([, a], [, b]) => b - a)
            .slice(0, 8)
            .map(([sid, cnt]) => {
              const card = (data.packCards ?? []).find((c) => c.scryfallId === sid);
              return <VoteBar key={sid} label={card?.name ?? sid} votes={cnt} total={game.totalVotes} />;
            })}
        </div>
      )}

      {resultsVisible && game.revealData && (
        <div className="rounded-lg border bg-green-50 p-3 text-sm space-y-1">
          <p className="font-semibold text-green-800 flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4" /> Owner's Pick</p>
          <p className="text-green-700 whitespace-pre-wrap">{(game.revealData as any).text}</p>
        </div>
      )}
      <button className="text-xs text-muted-foreground flex items-center gap-1 hover:text-foreground" onClick={() => setShowComments((v) => !v)}>
        {showComments ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        {showComments ? 'Hide' : 'Show'} discussion
      </button>
      {showComments && <CommentThread game={game} cubeId={cubeId} />}
    </div>
  );
}

function GuessThePickNumberCard({ game, cubeId, isOwner }: { game: any; cubeId: string; isOwner: boolean }) {
  const { data: session } = useSession();
  const { toast } = useToast();
  const utils = trpc.useUtils();
  const [showComments, setShowComments] = useState(false);
  const data = game.data as { card: CardSnapshot; options: string[]; prompt?: string };
  const hasPlayed = !!game.userVote;
  const resultsVisible = isOwner || hasPlayed || game.status === 'REVEALED' || !!game.revealData;

  const vote = trpc.cubeGames.vote.useMutation({
    onSuccess: () => { utils.cubeGames.list.invalidate({ cubeId }); toast({ title: 'Vote counted!' }); },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  return (
    <div className="space-y-4">
      {data.prompt && <p className="text-sm text-muted-foreground">{data.prompt}</p>}
      <div className="flex items-start gap-3 flex-wrap">
        <CardThumb card={data.card} size="md" />
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium text-muted-foreground mb-2">When was <strong>{data.card.name}</strong> actually taken in a real draft of this cube?</p>
          <div className="grid grid-cols-2 gap-2">
            {data.options.map((opt) => {
              const cnt = (game.voteCounts as Record<string, number>)[opt] ?? 0;
              const pct = game.totalVotes > 0 ? Math.round((cnt / game.totalVotes) * 100) : 0;
              return (
                <button
                  key={opt}
                  className={`rounded-lg border-2 p-2 text-sm font-medium transition ${game.userVote === opt ? 'border-primary bg-primary/5' : 'border-muted hover:border-primary/40'}`}
                  onClick={() => session?.user && vote.mutate({ gameId: game.id, value: opt })}
                >
                  {opt}
                  {resultsVisible && game.totalVotes > 0 && <span className="ml-1 text-xs text-muted-foreground">({pct}%)</span>}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      {!resultsVisible && game.status === 'ACTIVE' && (
        <div className="rounded-lg border border-dashed bg-muted/20 p-3 text-sm text-muted-foreground flex items-center gap-2">
          <HelpCircle className="h-4 w-4 shrink-0" />
          {session?.user ? 'Vote above to see how others answered.' : 'Sign in and vote to see results.'}
        </div>
      )}
      {resultsVisible && game.revealData && (
        <div className="rounded-lg border bg-green-50 p-3 text-sm space-y-1">
          <p className="font-semibold text-green-800 flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4" /> The Answer</p>
          <p className="text-green-700 whitespace-pre-wrap">{(game.revealData as any).text}</p>
        </div>
      )}
      <button className="text-xs text-muted-foreground flex items-center gap-1 hover:text-foreground" onClick={() => setShowComments((v) => !v)}>
        {showComments ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        {showComments ? 'Hide' : 'Show'} discussion
      </button>
      {showComments && <CommentThread game={game} cubeId={cubeId} />}
    </div>
  );
}

// ── Share image builder ───────────────────────────────────────────────────────

async function loadCrossOriginImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    // Resolve null after 8 s so a stalled load never blocks the whole image
    const timer = setTimeout(() => resolve(null), 8000);
    img.onload = () => { clearTimeout(timer); resolve(img); };
    img.onerror = () => { clearTimeout(timer); resolve(null); };
    img.src = src;
  });
}

/**
 * Derive the cards to show in the share image from the game data.
 * Mystery Card returns no cards (spoilers).
 */
function getShareCards(game: any): Array<{ url: string | null | undefined; name: string }> {
  const d = game.data as any;
  if (game.type === 'BUILD_AROUND_ME') {
    const out: Array<{ url: string | null | undefined; name: string }> = [];
    if (d.featuredCard) out.push({ url: d.featuredCard.imageUrl, name: d.featuredCard.name });
    (d.supportingCards ?? []).slice(0, 5).forEach((c: any) => out.push({ url: c.imageUrl, name: c.name }));
    return out;
  }
  if (game.type === 'CUT_ONE') return (d.poolCards ?? []).slice(0, 6).map((c: any) => ({ url: c.imageUrl, name: c.name }));
  if (game.type === 'CUBE_COUNCIL') return (d.candidates ?? []).slice(0, 6).map((c: any) => ({ url: c.imageUrl, name: c.name }));
  if (game.type === 'WHATS_THE_DECK') return (d.revealedCards ?? []).slice(0, 6).map((c: any) => ({ url: c.imageUrl, name: c.name }));
  if (game.type === 'PICK_PASS_CUT') return (d.cards ?? []).map((c: any) => ({ url: c.imageUrl, name: c.name }));
  if (game.type === 'NAME_THAT_ARCHETYPE') return (d.cards ?? []).map((c: any) => ({ url: c.imageUrl, name: c.name }));
  if (game.type === 'THE_WHEEL') {
    const out: Array<{ url: string | null | undefined; name: string }> = [];
    if (d.p1p1Card) out.push({ url: d.p1p1Card.imageUrl, name: d.p1p1Card.name });
    (d.packCards ?? []).slice(0, 5).forEach((c: any) => out.push({ url: c.imageUrl, name: c.name }));
    return out;
  }
  if (game.type === 'ONE_HAS_TO_GO') return (d.cards ?? []).map((c: any) => ({ url: c.imageUrl, name: c.name }));
  if (game.type === 'WHATS_MISSING') return (d.cards ?? []).slice(0, 5).map((c: any) => ({ url: c.imageUrl, name: c.name }));
  if (game.type === 'FINISH_THE_PACK') return (d.revealedCards ?? []).slice(0, 6).map((c: any) => ({ url: c.imageUrl, name: c.name }));
  if (game.type === 'WHO_WANTS_THIS_CARD') return d.card ? [{ url: d.card.imageUrl, name: d.card.name }] : [];
  if (game.type === 'BUILD_THE_P1P1_PACK') return (d.packCards ?? []).slice(0, 6).map((c: any) => ({ url: c.imageUrl, name: c.name }));
  if (game.type === 'GUESS_THE_PICK_NUMBER') return d.card ? [{ url: d.card.imageUrl, name: d.card.name }] : [];
  return [];
}

async function renderShareImage(canvas: HTMLCanvasElement, opts: {
  gameLabel: string;
  gameDescription: string;
  cubeName: string;
  gameUrl: string;
  cards: Array<{ url: string | null | undefined; name: string }>;
}) {
  const { gameLabel, gameDescription, cubeName, gameUrl, cards } = opts;

  // Canvas dimensions — 1200×630 is the standard OG image ratio
  const W = 1200;
  const HEADER_H = 120;
  const FOOTER_H = 48;
  const CARD_H = 310;
  const PAD = 40;
  const H = HEADER_H + PAD + CARD_H + PAD + FOOTER_H;

  canvas.width = W;
  canvas.height = H;

  const ctx = canvas.getContext('2d')!;

  // ── Background ──────────────────────────────────────────────────────────────
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, W, H);

  // subtle top accent stripe
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, W, 4);

  // ── Header ──────────────────────────────────────────────────────────────────
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 4, W, HEADER_H);

  // game type label
  ctx.fillStyle = '#f1f5f9';
  ctx.font = 'bold 36px system-ui, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText(gameLabel, PAD, 20);

  // cube name
  ctx.fillStyle = '#94a3b8';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(cubeName, PAD, 66);

  // description
  ctx.fillStyle = '#64748b';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(gameDescription, PAD, 96);

  // ── Cards ───────────────────────────────────────────────────────────────────
  const CARD_W = Math.floor((220 / 310) * CARD_H); // MTG aspect ratio ~220:310
  const totalCardW = cards.length > 0 ? cards.length * CARD_W + (cards.length - 1) * 12 : 0;
  let cardX = cards.length > 0 ? Math.floor((W - totalCardW) / 2) : 0;
  const cardY = HEADER_H + PAD;
  const RADIUS = 10;

  const images = await Promise.all(cards.map((c) => c.url ? loadCrossOriginImage(c.url) : Promise.resolve(null)));

  for (let i = 0; i < cards.length; i++) {
    const img = images[i];
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, CARD_W, CARD_H, RADIUS);
    ctx.clip();

    if (img) {
      ctx.drawImage(img, cardX, cardY, CARD_W, CARD_H);
    } else {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(cardX, cardY, CARD_W, CARD_H);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const words = cards[i]!.name.split(' ');
      let line = ''; const lines: string[] = [];
      for (const w of words) {
        const test = line ? `${line} ${w}` : w;
        if (ctx.measureText(test).width > CARD_W - 12 && line) { lines.push(line); line = w; } else line = test;
      }
      lines.push(line);
      const lh = 18;
      const sy = cardY + CARD_H / 2 - ((lines.length - 1) * lh) / 2;
      lines.forEach((l, li) => ctx.fillText(l, cardX + CARD_W / 2, sy + li * lh));
      ctx.textAlign = 'start'; ctx.textBaseline = 'top';
    }
    ctx.restore();
    cardX += CARD_W + 12;
  }

  // Mystery Card: show question mark tiles instead
  if (cards.length === 0) {
    const TILE_W = 220; const TILE_H = CARD_H; const TILES = 3; const GAP = 12;
    const tx = Math.floor((W - (TILES * TILE_W + (TILES - 1) * GAP)) / 2);
    for (let i = 0; i < TILES; i++) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(tx + i * (TILE_W + GAP), cardY, TILE_W, TILE_H, RADIUS);
      ctx.clip();
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(tx + i * (TILE_W + GAP), cardY, TILE_W, TILE_H);
      ctx.fillStyle = '#334155';
      ctx.font = 'bold 96px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('?', tx + i * (TILE_W + GAP) + TILE_W / 2, cardY + TILE_H / 2);
      ctx.restore();
    }
    ctx.textAlign = 'start'; ctx.textBaseline = 'top';
  }

  // ── Footer ──────────────────────────────────────────────────────────────────
  const footerY = HEADER_H + PAD + CARD_H + PAD;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, footerY, W, FOOTER_H);
  ctx.fillStyle = '#475569';
  ctx.font = '15px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(gameUrl, PAD, footerY + FOOTER_H / 2);
}

// ── Share popover ─────────────────────────────────────────────────────────────

const ICON_SIZE = 38;

function SharePopover({ url, title, game, cubeName }: {
  url: string;
  title: string;
  game: any;
  cubeName: string;
}) {
  const [copied, setCopied] = useState(false);
  const [imgCopied, setImgCopied] = useState(false);
  const [imgBuilt, setImgBuilt] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Ref prevents re-entrant builds — avoids stale-closure issues with useCallback
  const buildingRef = useRef(false);
  const meta = GAME_META[game.type as GameType];
  const shareTitle = title;
  const smsBody = encodeURIComponent(`${shareTitle} ${url}`);

  async function buildImage() {
    if (buildingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    buildingRef.current = true;
    setImgBuilt(false);
    try {
      await renderShareImage(canvas, {
        gameLabel: meta.label,
        gameDescription: meta.description,
        cubeName,
        gameUrl: url,
        cards: getShareCards(game),
      });
    } finally {
      buildingRef.current = false;
    }
    setImgBuilt(true);
  }

  function copyLink() {
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function downloadImage() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.download = `${game.type.toLowerCase().replace(/_/g, '-')}-game.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
  }

  async function copyImage() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setImgCopied(true);
        setTimeout(() => setImgCopied(false), 2000);
      } catch {
        // fallback: just download
        downloadImage();
      }
    }, 'image/png');
  }

  return (
    <Popover onOpenChange={(open) => { if (open) { buildingRef.current = false; setTimeout(buildImage, 0); } }}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="h-6 px-2 text-[10px] gap-1 text-muted-foreground hover:text-foreground" title="Share">
          <Share2 className="h-3 w-3" />
          Share
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-4 space-y-4" align="end">
        {/* ── Image preview + actions ── */}
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
            <ImageIcon className="h-3 w-3" />
            Share image
          </p>
          {/* Canvas preview — hidden behind spinner until fully rendered */}
          <div className="relative w-full overflow-hidden rounded-md border bg-muted/20" style={{ aspectRatio: '1200/630' }}>
            <canvas
              ref={canvasRef}
              style={{ width: '100%', height: '100%', display: 'block', visibility: imgBuilt ? 'visible' : 'hidden' }}
            />
            {!imgBuilt && (
              <div className="absolute inset-0 flex items-center justify-center bg-muted/30">
                <div className="flex flex-col items-center gap-2">
                  <RefreshCw className="h-5 w-5 animate-spin text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">Building image…</span>
                </div>
              </div>
            )}
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" className="flex-1 gap-1.5 text-xs h-8" onClick={downloadImage} disabled={!imgBuilt}>
              <Download className="h-3.5 w-3.5" />
              Download
            </Button>
            <Button size="sm" variant="outline" className="flex-1 gap-1.5 text-xs h-8" onClick={copyImage} disabled={!imgBuilt}>
              {imgCopied ? <Check className="h-3.5 w-3.5 text-green-500" /> : <ImageIcon className="h-3.5 w-3.5" />}
              {imgCopied ? 'Copied!' : 'Copy image'}
            </Button>
          </div>
        </div>

        <div className="border-t pt-3 space-y-2">
          <p className="text-xs font-medium text-muted-foreground">Share link</p>
          <div className="grid grid-cols-4 gap-3">
            <div className="flex flex-col items-center gap-1">
              <XShareButton url={url} title={shareTitle}><XIcon size={ICON_SIZE} round /></XShareButton>
              <span className="text-[10px] text-muted-foreground">X</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <BlueskyShareButton url={url} title={shareTitle}><BlueskyIcon size={ICON_SIZE} round /></BlueskyShareButton>
              <span className="text-[10px] text-muted-foreground">Bluesky</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <ThreadsShareButton url={url} title={shareTitle}><ThreadsIcon size={ICON_SIZE} round /></ThreadsShareButton>
              <span className="text-[10px] text-muted-foreground">Threads</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <WhatsappShareButton url={url}><WhatsappIcon size={ICON_SIZE} round /></WhatsappShareButton>
              <span className="text-[10px] text-muted-foreground">WhatsApp</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <FacebookMessengerShareButton url={url} appId=""><FacebookMessengerIcon size={ICON_SIZE} round /></FacebookMessengerShareButton>
              <span className="text-[10px] text-muted-foreground">Messenger</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <FacebookShareButton url={url}><FacebookIcon size={ICON_SIZE} round /></FacebookShareButton>
              <span className="text-[10px] text-muted-foreground">Facebook</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <RedditShareButton url={url} title={shareTitle}><RedditIcon size={ICON_SIZE} round /></RedditShareButton>
              <span className="text-[10px] text-muted-foreground">Reddit</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <a
                href={`sms:?body=${smsBody}`}
                style={{ width: ICON_SIZE, height: ICON_SIZE }}
                className="flex items-center justify-center rounded-full bg-green-500 transition-colors hover:bg-green-600"
              >
                <span className="text-xs font-bold text-white">SMS</span>
              </a>
              <span className="text-[10px] text-muted-foreground">SMS</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <button
                onClick={copyLink}
                style={{ width: ICON_SIZE, height: ICON_SIZE }}
                className="flex items-center justify-center rounded-full bg-muted transition-colors hover:bg-muted/80"
              >
                {copied ? <Check className="h-4 w-4 text-green-500" /> : <LinkIcon className="h-4 w-4" />}
              </button>
              <span className="text-[10px] text-muted-foreground">{copied ? 'Copied!' : 'Copy'}</span>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

// ── Game card wrapper ─────────────────────────────────────────────────────────
// ── Game type filter combobox ─────────────────────────────────────────────────

const ALL_GAME_TYPE_OPTIONS: { value: GameType | 'ALL'; label: string; icon: React.ReactNode; color: string }[] = [
  { value: 'ALL', label: 'All game types', icon: <Gamepad2 className="h-3.5 w-3.5" />, color: 'text-muted-foreground' },
  ...Object.entries(GAME_META).map(([type, meta]) => ({
    value: type as GameType,
    label: meta.label,
    icon: meta.icon,
    color: meta.color,
  })),
];

function GameTypeFilter({
  value,
  onChange,
}: {
  value: GameType | 'ALL';
  onChange: (v: GameType | 'ALL') => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return ALL_GAME_TYPE_OPTIONS;
    return ALL_GAME_TYPE_OPTIONS.filter((o) => o.label.toLowerCase().includes(q));
  }, [search]);

  const selected = (ALL_GAME_TYPE_OPTIONS.find((o) => o.value === value) ?? ALL_GAME_TYPE_OPTIONS[0])!;

  return (
    <Popover open={open} onOpenChange={(v) => { setOpen(v); if (!v) setSearch(''); }}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium bg-background hover:bg-muted/50 transition min-w-[160px] justify-between"
        >
          <span className="flex items-center gap-1.5 truncate">
            <span className={selected.color}>{selected.icon}</span>
            <span className="truncate">{selected.label}</span>
          </span>
          <ChevronDown className="h-3 w-3 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-56 p-0" align="end" onOpenAutoFocus={(e) => { e.preventDefault(); inputRef.current?.focus(); }}>
        <div className="border-b p-2">
          <Input
            ref={inputRef}
            className="h-7 text-xs"
            placeholder="Search game types…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="max-h-64 overflow-y-auto py-1">
          {filtered.length === 0 && (
            <p className="px-3 py-2 text-xs text-muted-foreground">No match</p>
          )}
          {filtered.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={`w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted/60 transition text-left ${value === opt.value ? 'font-semibold bg-muted/40' : ''}`}
              onClick={() => { onChange(opt.value); setOpen(false); setSearch(''); }}
            >
              <span className={opt.color}>{opt.icon}</span>
              <span className="truncate">{opt.label}</span>
              {value === opt.value && <Check className="h-3 w-3 ml-auto shrink-0 text-primary" />}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}


function GameCard({ game, cubeId, isOwner, cubeName }: { game: any; cubeId: string; isOwner: boolean; cubeName: string }) {
  const meta = GAME_META[game.type as GameType];
  const gameUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/cubes/${cubeId}/games`
    : `/cubes/${cubeId}/games`;
  const shareTitle = `${meta.label} — ${cubeName}`;
  const { toast } = useToast();
  const utils = trpc.useUtils();

  const reveal = trpc.cubeGames.reveal.useMutation({
    onSuccess: () => { utils.cubeGames.list.invalidate({ cubeId }); toast({ title: 'Reveal posted!' }); },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const archive = trpc.cubeGames.archive.useMutation({
    onSuccess: () => { utils.cubeGames.list.invalidate({ cubeId }); toast({ title: 'Game archived' }); },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const [showRevealDialog, setShowRevealDialog] = useState(false);
  const [revealText, setRevealText] = useState('');
  const [revealAnswer, setRevealAnswer] = useState('');

  const handleReveal = () => {
    const payload: Record<string, string> = { text: revealText };
    if (game.type === 'MYSTERY_CARD') payload.answer = revealAnswer;
    reveal.mutate({ id: game.id, revealData: payload });
    setShowRevealDialog(false);
    setRevealText('');
    setRevealAnswer('');
  };

  return (
    <>
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className={meta.color}>{meta.icon}</span>
              <CardTitle className="text-base">{meta.label}</CardTitle>
              {game.status === 'REVEALED' && (
                <Badge variant="secondary" className="bg-green-100 text-green-800 text-[10px]">Revealed</Badge>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground shrink-0">
              <span>{formatDistanceToNow(new Date(game.createdAt), { addSuffix: true })}</span>
              <SharePopover url={gameUrl} title={shareTitle} game={game} cubeName={cubeName} />
              {isOwner && game.status === 'ACTIVE' && (
                <Button variant="ghost" size="sm" className="h-6 px-2 text-[10px]" onClick={() => setShowRevealDialog(true)}>
                  Post Reveal
                </Button>
              )}
              {isOwner && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-[10px] text-muted-foreground hover:text-destructive"
                  onClick={() => confirm('Archive this game?') && archive.mutate({ id: game.id })}
                >
                  Archive
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {game.type === 'BUILD_AROUND_ME' && <BuildAroundMeCard game={game} cubeId={cubeId} isOwner={isOwner} />}
          {game.type === 'CUT_ONE' && <CutOneCard game={game} cubeId={cubeId} isOwner={isOwner} />}
          {game.type === 'CUBE_COUNCIL' && <CubeCouncilCard game={game} cubeId={cubeId} isOwner={isOwner} />}
          {game.type === 'WHATS_THE_DECK' && <WhatsTheDeckCard game={game} cubeId={cubeId} isOwner={isOwner} />}
          {game.type === 'MYSTERY_CARD' && <MysteryCardCard game={game} cubeId={cubeId} isOwner={isOwner} />}
          {game.type === 'PICK_PASS_CUT' && <PickPassCutCard game={game} cubeId={cubeId} isOwner={isOwner} />}
          {game.type === 'NAME_THAT_ARCHETYPE' && <NameThatArchetypeCard game={game} cubeId={cubeId} isOwner={isOwner} />}
          {game.type === 'THE_WHEEL' && <TheWheelCard game={game} cubeId={cubeId} isOwner={isOwner} />}
          {game.type === 'ONE_HAS_TO_GO' && <OneHasToGoCard game={game} cubeId={cubeId} isOwner={isOwner} />}
          {game.type === 'WHATS_MISSING' && <WhatsMissingCard game={game} cubeId={cubeId} isOwner={isOwner} />}
          {game.type === 'FINISH_THE_PACK' && <FinishThePackCard game={game} cubeId={cubeId} isOwner={isOwner} />}
          {game.type === 'WHO_WANTS_THIS_CARD' && <WhoWantsThisCardCard game={game} cubeId={cubeId} isOwner={isOwner} />}
          {game.type === 'BUILD_THE_P1P1_PACK' && <BuildTheP1P1PackCard game={game} cubeId={cubeId} isOwner={isOwner} />}
          {game.type === 'GUESS_THE_PICK_NUMBER' && <GuessThePickNumberCard game={game} cubeId={cubeId} isOwner={isOwner} />}
        </CardContent>
      </Card>

      {/* Reveal dialog */}
      <Dialog open={showRevealDialog} onOpenChange={setShowRevealDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Post Reveal for "{meta.label}"</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 pt-2">
            {game.type === 'MYSTERY_CARD' && (
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">The Answer (card name)</label>
                <Input value={revealAnswer} onChange={(e) => setRevealAnswer(e.target.value)} placeholder="e.g. Entomb" />
              </div>
            )}
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">
                {game.type === 'BUILD_AROUND_ME' ? 'Your recommended supporting package' : 'Your explanation / verdict'}
              </label>
              <Textarea
                value={revealText}
                onChange={(e) => setRevealText(e.target.value)}
                rows={4}
                placeholder="Share your reasoning…"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowRevealDialog(false)}>Cancel</Button>
              <Button onClick={handleReveal} disabled={reveal.isLoading || !revealText.trim()}>
                Post Reveal
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

// ── Card picker grid ──────────────────────────────────────────────────────────

// ── Card picker grid column classes per size ──────────────────────────────────
const PICKER_GRID_COLS: Record<CardSize, string> = {
  sm: 'grid-cols-[repeat(auto-fill,minmax(40px,1fr))]',
  md: 'grid-cols-[repeat(auto-fill,minmax(64px,1fr))]',
  lg: 'grid-cols-[repeat(auto-fill,minmax(80px,1fr))]',
  xl: 'grid-cols-[repeat(auto-fill,minmax(112px,1fr))]',
};

// ── Size selector buttons shared between the picker and CardThumb ─────────────
const PICKER_SIZE_OPTS: { size: CardSize; icon: React.ReactNode; label: string }[] = [
  { size: 'sm', icon: <Grid3X3 className="h-3.5 w-3.5" />,          label: 'Small' },
  { size: 'md', icon: <Grid2X2 className="h-3.5 w-3.5" />,          label: 'Medium' },
  { size: 'lg', icon: <StretchHorizontal className="h-3.5 w-3.5" />, label: 'Large' },
  { size: 'xl', icon: <LayoutGrid className="h-3.5 w-3.5" />,        label: 'Extra Large' },
];

/**
 * Renders a scrollable grid of card thumbnails from the cube.
 * Selected cards show a highlighted border and checkmark overlay.
 * Clicking a card toggles it (multi-select) or replaces (single-select).
 */
function CardPickerGrid({
  cards,
  selectedIds,
  onToggle,
  max,
  size = 'sm',
}: {
  cards: any[];
  selectedIds: Set<string>;
  onToggle: (card: any) => void;
  max: number;
  size?: CardSize;
  /** single is handled by the parent toggleCard — kept in props for documentation only */
  single?: boolean;
}) {
  const { h } = CARD_IMG_SIZES[size];

  if (cards.length === 0) {
    return (
      <p className="text-xs text-muted-foreground py-4 text-center">
        No cards match the current filter.
      </p>
    );
  }
  return (
    <div className={`grid ${PICKER_GRID_COLS[size]} gap-1.5 max-h-72 overflow-y-auto pr-1`}>
      {cards.map((card) => {
        const selected = selectedIds.has(card.scryfallId);
        const atMax = !selected && selectedIds.size >= max;
        return (
          <button
            key={card.scryfallId}
            title={card.name}
            disabled={atMax}
            onClick={() => onToggle(card)}
            className={`relative rounded-md transition focus:outline-none ${
              selected
                ? 'ring-2 ring-primary ring-offset-1'
                : atMax
                ? 'opacity-30 cursor-not-allowed'
                : 'hover:ring-2 hover:ring-primary/40 hover:ring-offset-1'
            }`}
          >
            {card.imageUrl ? (
              <img
                src={card.imageUrl}
                alt={card.name}
                className={`w-full ${h} rounded-md object-cover`}
                loading="lazy"
              />
            ) : (
              <div className={`w-full ${h} rounded-md bg-muted flex items-center justify-center text-center p-1 text-[9px] font-medium leading-tight`}>
                {card.name}
              </div>
            )}
            {selected && (
              <div className="absolute inset-0 bg-primary/20 rounded-md flex items-start justify-end p-0.5">
                <div className="bg-primary rounded-full p-0.5">
                  <CheckCircle2 className="h-3 w-3 text-primary-foreground" />
                </div>
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
}

// ── Create Game dialog ────────────────────────────────────────────────────────

function CreateGameDialog({
  open,
  onClose,
  cubeId,
  initialType = null,
}: {
  open: boolean;
  onClose: () => void;
  cubeId: string;
  initialType?: GameType | null;
}) {
  const { toast } = useToast();
  const utils = trpc.useUtils();
  const [selectedType, setSelectedType] = useState<GameType | null>(null);
  const [prompt, setPrompt] = useState('');
  // Mystery Card state
  const [mysteryCard, setMysteryCard] = useState<any | null>(null);
  const [mysteryCustomClue, setMysteryCustomClue] = useState('');
  const [mysteryDerivedClues, setMysteryDerivedClues] = useState<string[]>([]);
  // Filter panel state — same filter as cube cards tab
  const [filters, setFilters] = useState<CubeCardFilters>(emptyFilters());
  // Card picker image size
  const [pickerSize, setPickerSize] = useState<CardSize>('sm');
  // Active slot being picked into (for BUILD_AROUND_ME which has two slots)
  const [activeSlotKey, setActiveSlotKey] = useState<string | null>(null);
  // Slot → selected card scryfallIds
  const [slotSelections, setSlotSelections] = useState<Record<string, Set<string>>>({});
  // Slot → ordered CardSnapshot array (preserves insertion order)
  const [slotCards, setSlotCards] = useState<Record<string, CardSnapshot[]>>({});
  // Cube Council slot description
  const [slotDescription, setSlotDescription] = useState('Which card stays in the cube?');
  // One Has to Go role description
  const [roleDescription, setRoleDescription] = useState('');
  // Who Wants This Card archetype labels
  const [whoWantsArchetypes, setWhoWantsArchetypes] = useState<[string, string, string, string]>(['', '', '', '']);
  // Guess the Pick Number options
  const [guessPickOptions, setGuessPickOptions] = useState<string[]>(['P1P1', 'P1P5', 'P1P9', 'P1P13']);
  // Finish the Pack — creator marks first picks and decoys from the pack
  const [ftpFirstPickIds, setFtpFirstPickIds] = useState<Set<string>>(new Set());
  const [ftpDecoyIds, setFtpDecoyIds] = useState<Set<string>>(new Set());
  // Finish the Pack creator sub-step: 'pack' | 'firstPicks' | 'decoys'
  const [ftpStep, setFtpStep] = useState<'pack' | 'firstPicks' | 'decoys'>('pack');

  // Load the cube's card list — same query used on the cube detail page
  const { data: rawCards } = trpc.cubes.getCards.useQuery({ id: cubeId });
  const allCards: any[] = Array.isArray(rawCards) ? rawCards : [];

  // Apply filter
  const filteredCards = useMemo(() => applyFilters(allCards, filters), [allCards, filters]);

  const create = trpc.cubeGames.create.useMutation({
    onSuccess: () => {
      utils.cubeGames.list.invalidate({ cubeId });
      toast({ title: 'Game posted!' });
      onClose();
      resetAll();
    },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  // When the dialog opens with a pre-selected type, jump straight to it
  useEffect(() => {
    if (open && initialType) {
      selectType(initialType);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialType]);

  // Re-derive clues whenever the mystery card changes
  useEffect(() => {
    if (!mysteryCard) { setMysteryDerivedClues([]); return; }
    setMysteryDerivedClues(deriveClues({
      manaCost: mysteryCard.manaCost,
      cmc: mysteryCard.cmc,
      type: mysteryCard.type,
      colors: mysteryCard.colors,
      power: mysteryCard.power,
      toughness: mysteryCard.toughness,
      loyalty: mysteryCard.loyalty,
      rarity: mysteryCard.rarity,
      oracleText: mysteryCard.oracleText,
      keywords: mysteryCard.keywords,
    }));
  }, [mysteryCard]);

  function resetAll() {
    setSelectedType(null);
    setPrompt('');
    setMysteryCard(null);
    setMysteryCustomClue('');
    setMysteryDerivedClues([]);
    setFilters(emptyFilters());
    setActiveSlotKey(null);
    setSlotSelections({});
    setSlotCards({});
    setSlotDescription('Which card stays in the cube?');
    setRoleDescription('');
    setWhoWantsArchetypes(['', '', '', '']);
    setGuessPickOptions(['P1P1', 'P1P5', 'P1P9', 'P1P13']);
    setFtpFirstPickIds(new Set());
    setFtpDecoyIds(new Set());
    setFtpStep('pack');
  }

  // When the game type changes, initialise slot state and set the first slot active
  function selectType(type: GameType) {
    setSelectedType(type);
    setSlotSelections({});
    setSlotCards({});
    setFilters(emptyFilters());
    setFtpFirstPickIds(new Set());
    setFtpDecoyIds(new Set());
    setFtpStep('pack');
    if (type !== 'MYSTERY_CARD') {
      const cfg = SCAFFOLD_CONFIG_LIB[type as Exclude<GameType, 'MYSTERY_CARD'>];
      setActiveSlotKey(cfg.slots[0]?.key ?? null);
    } else {
      setActiveSlotKey(null);
    }
  }

  // Toggle a card in/out of the active slot
  function toggleCard(card: any) {
    if (!activeSlotKey || !selectedType || selectedType === 'MYSTERY_CARD') return;
    const cfg = SCAFFOLD_CONFIG_LIB[selectedType as Exclude<GameType, 'MYSTERY_CARD'>];
    const slot = cfg.slots.find((s) => s.key === activeSlotKey)!;

    setSlotSelections((prev) => {
      const existing = new Set(prev[activeSlotKey] ?? []);
      if (slot.single) {
        // Replace selection with this one card
        return { ...prev, [activeSlotKey]: new Set([card.scryfallId]) };
      }
      if (existing.has(card.scryfallId)) {
        existing.delete(card.scryfallId);
      } else if (existing.size < slot.max) {
        existing.add(card.scryfallId);
      }
      return { ...prev, [activeSlotKey]: existing };
    });

    setSlotCards((prev) => {
      const existing: CardSnapshot[] = prev[activeSlotKey] ?? [];
      if (slot.single) {
        return { ...prev, [activeSlotKey]: [toSnapshot(card)] };
      }
      const alreadyIn = existing.some((c) => c.scryfallId === card.scryfallId);
      if (alreadyIn) {
        return { ...prev, [activeSlotKey]: existing.filter((c) => c.scryfallId !== card.scryfallId) };
      }
      if (existing.length < slot.max) {
        return { ...prev, [activeSlotKey]: [...existing, toSnapshot(card)] };
      }
      return prev;
    });
  }

  /** Auto-fill the active slot randomly from the filtered pool, respecting max. */
  function autoPickSlot() {
    if (!activeSlotKey || !selectedType || selectedType === 'MYSTERY_CARD') return;
    const cfg = SCAFFOLD_CONFIG_LIB[selectedType as Exclude<GameType, 'MYSTERY_CARD'>];
    const slot = cfg.slots.find((s) => s.key === activeSlotKey)!;

    // Exclude cards already in OTHER slots from the pool to avoid duplicates
    const usedInOtherSlots = new Set<string>();
    for (const [k, cards] of Object.entries(slotCards)) {
      if (k !== activeSlotKey) cards.forEach((c) => usedInOtherSlots.add(c.scryfallId));
    }
    const pool = filteredCards.filter((c) => !usedInOtherSlots.has(c.scryfallId));
    const target = slot.defaultCount;

    if (pool.length < slot.min) {
      toast({
        title: 'Not enough cards',
        description: `Need at least ${slot.min} cards in the filtered pool for "${slot.label}". Try removing filters.`,
        variant: 'destructive',
      });
      return;
    }

    const sampled = [...pool].sort(() => 0.5 - Math.random()).slice(0, Math.min(target, pool.length));
    const newIds = new Set(sampled.map((c: any) => c.scryfallId as string));
    const newCards = sampled.map(toSnapshot);

    setSlotSelections((prev) => ({ ...prev, [activeSlotKey]: newIds }));
    setSlotCards((prev) => ({ ...prev, [activeSlotKey]: newCards }));
  }

  /** Auto-fill ALL slots randomly in one click. */
  function autoPickAll() {
    if (!selectedType || selectedType === 'MYSTERY_CARD') return;
    const cfg = SCAFFOLD_CONFIG_LIB[selectedType as Exclude<GameType, 'MYSTERY_CARD'>];
    const newSelections: Record<string, Set<string>> = {};
    const newCards: Record<string, CardSnapshot[]> = {};
    const usedIds = new Set<string>();

    for (const slot of cfg.slots) {
      const pool = filteredCards.filter((c: any) => !usedIds.has(c.scryfallId));
      if (pool.length < slot.min) {
        toast({
          title: 'Not enough cards',
          description: `Need at least ${slot.min} unselected cards for "${slot.label}". Try removing filters.`,
          variant: 'destructive',
        });
        return;
      }
      const sampled = [...pool].sort(() => 0.5 - Math.random()).slice(0, Math.min(slot.defaultCount, pool.length));
      newSelections[slot.key] = new Set(sampled.map((c: any) => c.scryfallId as string));
      newCards[slot.key] = sampled.map(toSnapshot);
      sampled.forEach((c: any) => usedIds.add(c.scryfallId));
    }
    setSlotSelections(newSelections);
    setSlotCards(newCards);
  }

  // Derive whether the game is ready to post
  const ready = useMemo(() => {
    if (!selectedType) return false;
    if (selectedType === 'MYSTERY_CARD') return !!mysteryCard && mysteryDerivedClues.length >= 2;
    const cfg = SCAFFOLD_CONFIG_LIB[selectedType as Exclude<GameType, 'MYSTERY_CARD'>];
    const slotsReady = cfg.slots.every((slot) => (slotCards[slot.key]?.length ?? 0) >= slot.min);
    if (!slotsReady) return false;
    if (selectedType === 'ONE_HAS_TO_GO') return roleDescription.trim().length > 0;
    if (selectedType === 'WHO_WANTS_THIS_CARD') return whoWantsArchetypes.every((a) => a.trim().length > 0);
    if (selectedType === 'GUESS_THE_PICK_NUMBER') return guessPickOptions.filter((o) => o.trim()).length >= 2;
    if (selectedType === 'FINISH_THE_PACK') {
      if (ftpFirstPickIds.size !== 3 || ftpDecoyIds.size !== 3) return false;
      for (const id of ftpDecoyIds) if (ftpFirstPickIds.has(id)) return false;
      return true;
    }
    return true;
  }, [selectedType, mysteryCard, mysteryDerivedClues, slotCards, roleDescription, whoWantsArchetypes, guessPickOptions, ftpFirstPickIds, ftpDecoyIds]);

  function buildGameData(): { data: Record<string, any>; answer?: Record<string, any> } {
    if (selectedType === 'MYSTERY_CARD') {
      return {
        data: {
          clues: mysteryDerivedClues,
          customClue: mysteryCustomClue.trim() || undefined,
          prompt: prompt || undefined,
        },
      };
    }
    const data: Record<string, any> = { prompt: prompt || undefined };
    if (selectedType === 'BUILD_AROUND_ME') {
      data.featuredCard = slotCards['featuredCard']?.[0] ?? null;
      data.supportingCards = slotCards['supportingCards'] ?? [];
    } else if (selectedType === 'CUT_ONE') {
      data.poolCards = slotCards['poolCards'] ?? [];
    } else if (selectedType === 'CUBE_COUNCIL') {
      data.slotDescription = slotDescription;
      data.candidates = (slotCards['candidates'] ?? []).map((c) => ({ ...c, id: c.scryfallId }));
    } else if (selectedType === 'WHATS_THE_DECK') {
      data.revealedCards = slotCards['revealedCards'] ?? [];
    } else if (selectedType === 'PICK_PASS_CUT') {
      data.cards = slotCards['cards'] ?? [];
    } else if (selectedType === 'NAME_THAT_ARCHETYPE') {
      data.cards = slotCards['cards'] ?? [];
    } else if (selectedType === 'THE_WHEEL') {
      data.p1p1Card = slotCards['p1p1Card']?.[0] ?? null;
      data.packCards = slotCards['packCards'] ?? [];
    } else if (selectedType === 'ONE_HAS_TO_GO') {
      data.cards = slotCards['cards'] ?? [];
      data.roleDescription = roleDescription.trim();
    } else if (selectedType === 'WHATS_MISSING') {
      data.cards = slotCards['cards'] ?? [];
    } else if (selectedType === 'FINISH_THE_PACK') {
      const packCards = slotCards['packCards'] ?? [];
      data.packCards = packCards;
      const firstPicks = packCards.filter((c) => ftpFirstPickIds.has(c.scryfallId));
      const decoys = packCards.filter((c) => ftpDecoyIds.has(c.scryfallId));
      return { data, answer: { firstPicks, decoys } };
    } else if (selectedType === 'WHO_WANTS_THIS_CARD') {
      data.card = slotCards['card']?.[0] ?? null;
      data.archetypes = whoWantsArchetypes.filter((a) => a.trim());
    } else if (selectedType === 'BUILD_THE_P1P1_PACK') {
      data.packCards = slotCards['packCards'] ?? [];
    } else if (selectedType === 'GUESS_THE_PICK_NUMBER') {
      data.card = slotCards['card']?.[0] ?? null;
      data.options = guessPickOptions.filter((o) => o.trim());
    }
    return { data };
  }

  const handlePost = () => {
    if (!selectedType || !ready) return;
    const { data, answer: gameAnswer } = buildGameData();
    // For MYSTERY_CARD, pass the answer separately so the server stores it in revealData
    const answer =
      selectedType === 'MYSTERY_CARD' && mysteryCard
        ? { answer: mysteryCard.name as string, scryfallId: mysteryCard.scryfallId as string, imageUrl: (mysteryCard.imageUrl ?? null) as string | null }
        : gameAnswer;
    create.mutate({ cubeId, type: selectedType, data, answer });
  };

  // The minimum total cards needed across all slots for the current type
  const totalMinCards = useMemo(() => {
    if (!selectedType || selectedType === 'MYSTERY_CARD') return 0;
    const cfg = SCAFFOLD_CONFIG_LIB[selectedType as Exclude<GameType, 'MYSTERY_CARD'>];
    return cfg.slots.reduce((sum, s) => sum + s.min, 0);
  }, [selectedType]);

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) { onClose(); resetAll(); } }}>
      <DialogContent className="max-w-3xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Gamepad2 className="h-5 w-5" />
            New Game Post
          </DialogTitle>
        </DialogHeader>

        {/* ── Step 1: choose game type ── */}
        {!selectedType ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            {(Object.entries(GAME_META) as [GameType, typeof GAME_META[GameType]][]).map(([type, meta]) => (
              <button
                key={type}
                className="text-left rounded-xl border-2 border-transparent hover:border-primary/50 p-4 space-y-1 transition bg-muted/30"
                onClick={() => selectType(type)}
              >
                <div className={`flex items-center gap-2 font-semibold ${meta.color}`}>
                  {meta.icon}
                  {meta.label}
                </div>
                <p className="text-xs text-muted-foreground">{meta.description}</p>
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-4 pt-2">
            {/* Back + type badge */}
            <div className="flex items-center gap-2">
              <button
                className="text-xs text-muted-foreground hover:text-foreground underline"
                onClick={resetAll}
              >
                ← Change game type
              </button>
              <Badge variant="outline" className={GAME_META[selectedType].color}>
                {GAME_META[selectedType].label}
              </Badge>
            </div>

            {/* ── Mystery Card: pick a card, clues are auto-derived ── */}
            {selectedType === 'MYSTERY_CARD' ? (
              <div className="space-y-4">
                <p className="text-xs text-muted-foreground">
                  Pick one card from your cube. Clues are generated automatically from its meta data — the card name is never shown to guessers.
                </p>

                {/* Filter + picker (single-select) */}
                <div className="rounded-lg border bg-muted/20 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-muted-foreground">Filter cards</span>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="text-xs text-muted-foreground mr-0.5">Size:</span>
                      {PICKER_SIZE_OPTS.map((opt) => (
                        <Button
                          key={opt.size}
                          type="button"
                          size="sm"
                          variant={pickerSize === opt.size ? 'default' : 'outline'}
                          className="h-6 w-6 p-0"
                          title={opt.label}
                          onClick={() => setPickerSize(opt.size)}
                        >
                          {opt.icon}
                          <span className="sr-only">{opt.label}</span>
                        </Button>
                      ))}
                    </div>
                  </div>
                  <CubeCardFilter
                    filters={filters}
                    onChange={setFilters}
                    filteredCount={filteredCards.length}
                    totalCount={allCards.length}
                  />
                </div>

                <CardPickerGrid
                  cards={filteredCards}
                  selectedIds={mysteryCard ? new Set([mysteryCard.scryfallId]) : new Set()}
                  onToggle={(card) => setMysteryCard((prev: any) => prev?.scryfallId === card.scryfallId ? null : card)}
                  max={1}
                  single
                  size={pickerSize}
                />

                {/* Derived clues preview */}
                {mysteryCard && (
                  <div className="rounded-lg border bg-muted/30 p-3 space-y-2">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                      <HelpCircle className="h-3 w-3" />
                      Auto-generated clues
                      <span className="font-normal normal-case">(what guessers will see)</span>
                    </p>
                    <ol className="space-y-1">
                      {mysteryDerivedClues.map((clue, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm">
                          <Badge variant="outline" className="shrink-0 mt-0.5 text-xs">{i + 1}</Badge>
                          <span>{clue}</span>
                        </li>
                      ))}
                    </ol>
                    {/* Custom clue */}
                    <div className="pt-1 space-y-1">
                      <label className="text-xs font-medium text-muted-foreground">
                        Add a cube-context clue (optional)
                      </label>
                      <Input
                        value={mysteryCustomClue}
                        onChange={(e) => setMysteryCustomClue(e.target.value)}
                        placeholder="e.g. pairs best with your RB sacrifice package"
                        className="text-sm"
                      />
                    </div>
                  </div>
                )}
              </div>
            ) : selectedType === 'FINISH_THE_PACK' ? (
              /* ── Finish the Pack: 3-step creator flow ── */
              (() => {
                const packCards: CardSnapshot[] = slotCards['packCards'] ?? [];
                const packCount = packCards.length;
                const cfg = SCAFFOLD_CONFIG_LIB['FINISH_THE_PACK'];
                const slot = cfg.slots[0]!;

                function toggleFtpPack(card: any) {
                  const snap = toSnapshot(card);
                  const id = snap.scryfallId;
                  setSlotSelections((prev) => {
                    const s = new Set(prev['packCards'] ?? []);
                    if (s.has(id)) { s.delete(id); } else if (s.size < slot.max) { s.add(id); }
                    return { ...prev, packCards: s };
                  });
                  setSlotCards((prev) => {
                    const existing = prev['packCards'] ?? [];
                    if (existing.some((c) => c.scryfallId === id)) {
                      // Also clear first-pick/decoy status if removed
                      setFtpFirstPickIds((p) => { const n = new Set(p); n.delete(id); return n; });
                      setFtpDecoyIds((p) => { const n = new Set(p); n.delete(id); return n; });
                      return { ...prev, packCards: existing.filter((c) => c.scryfallId !== id) };
                    }
                    if (existing.length < slot.max) return { ...prev, packCards: [...existing, snap] };
                    return prev;
                  });
                }

                function toggleFirstPick(id: string) {
                  if (!packCards.some((c) => c.scryfallId === id)) return;
                  setFtpFirstPickIds((prev) => {
                    const n = new Set(prev);
                    if (n.has(id)) { n.delete(id); } else if (n.size < 3) { n.add(id); }
                    return n;
                  });
                  // If it was a decoy, remove from decoys
                  setFtpDecoyIds((prev) => { const n = new Set(prev); n.delete(id); return n; });
                }

                function toggleDecoy(id: string) {
                  if (!packCards.some((c) => c.scryfallId === id)) return;
                  setFtpDecoyIds((prev) => {
                    const n = new Set(prev);
                    if (n.has(id)) { n.delete(id); } else if (n.size < 3) { n.add(id); }
                    return n;
                  });
                  // If it was a first pick, remove from first picks
                  setFtpFirstPickIds((prev) => { const n = new Set(prev); n.delete(id); return n; });
                }

                return (
                  <div className="space-y-4">
                    {/* Step pills */}
                    <div className="flex gap-1">
                      {(['pack', 'firstPicks', 'decoys'] as const).map((step, i) => {
                        const labels = ['1. Build Pack', '2. Mark First Picks', '3. Mark Decoys'];
                        const done = step === 'pack' ? packCount >= slot.min : step === 'firstPicks' ? ftpFirstPickIds.size === 3 : ftpDecoyIds.size === 3;
                        return (
                          <button
                            key={step}
                            onClick={() => { if (step !== 'pack' && packCount < slot.min) return; setFtpStep(step); }}
                            disabled={step !== 'pack' && packCount < slot.min}
                            className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition ${
                              ftpStep === step ? 'bg-primary text-primary-foreground' : 'bg-muted/40 hover:bg-muted text-muted-foreground disabled:opacity-40'
                            }`}
                          >
                            {done && <CheckCircle2 className="h-3 w-3" />}
                            {labels[i]}
                          </button>
                        );
                      })}
                    </div>

                    {/* Step 1: pick pack cards */}
                    {ftpStep === 'pack' && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <p className="text-xs text-muted-foreground">
                            Select <strong>{slot.min}–{slot.max}</strong> pack cards ({packCount} selected)
                          </p>
                          <div className="flex gap-1.5">
                            <Button variant="outline" size="sm" className="h-7 gap-1.5 text-xs"
                              onClick={() => {
                                const pool = [...filteredCards].sort(() => 0.5 - Math.random()).slice(0, slot.defaultCount);
                                setSlotSelections({ packCards: new Set(pool.map((c: any) => c.scryfallId as string)) });
                                setSlotCards({ packCards: pool.map(toSnapshot) });
                                setFtpFirstPickIds(new Set());
                                setFtpDecoyIds(new Set());
                              }}
                              disabled={filteredCards.length < slot.min}
                            >
                              <RefreshCw className="h-3 w-3" /> Pick {slot.defaultCount} randomly
                            </Button>
                            {packCount > 0 && (
                              <Button variant="ghost" size="sm" className="h-7 px-2 text-xs text-muted-foreground"
                                onClick={() => { setSlotSelections({}); setSlotCards({}); setFtpFirstPickIds(new Set()); setFtpDecoyIds(new Set()); }}
                              >Clear</Button>
                            )}
                          </div>
                        </div>
                        {/* Filter */}
                        <div className="rounded-lg border bg-muted/20 p-3 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-muted-foreground">Filter cards</span>
                            <div className="flex items-center gap-1 shrink-0">
                              <span className="text-xs text-muted-foreground mr-0.5">Size:</span>
                              {PICKER_SIZE_OPTS.map((opt) => (
                                <Button key={opt.size} type="button" size="sm"
                                  variant={pickerSize === opt.size ? 'default' : 'outline'}
                                  className="h-6 w-6 p-0" title={opt.label}
                                  onClick={() => setPickerSize(opt.size)}
                                >
                                  {opt.icon}<span className="sr-only">{opt.label}</span>
                                </Button>
                              ))}
                            </div>
                          </div>
                          <CubeCardFilter filters={filters} onChange={setFilters} filteredCount={filteredCards.length} totalCount={allCards.length} />
                        </div>
                        <CardPickerGrid
                          cards={filteredCards}
                          selectedIds={slotSelections['packCards'] ?? new Set()}
                          onToggle={toggleFtpPack}
                          max={slot.max}
                          size={pickerSize}
                        />
                        {packCount >= slot.min && (
                          <Button size="sm" className="w-full text-xs gap-1" onClick={() => setFtpStep('firstPicks')}>
                            Next: Mark First Picks →
                          </Button>
                        )}
                      </div>
                    )}

                    {/* Step 2: mark first picks */}
                    {ftpStep === 'firstPicks' && (
                      <div className="space-y-3">
                        <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800 space-y-0.5">
                          <p className="font-semibold">Mark your 3 First Picks</p>
                          <p>Click the 3 most powerful cards a skilled drafter would take first from this pack.</p>
                        </div>
                        <p className="text-xs text-muted-foreground">{ftpFirstPickIds.size}/3 selected</p>
                        <div className="flex flex-wrap gap-2">
                          {packCards.map((c) => {
                            const isPick = ftpFirstPickIds.has(c.scryfallId);
                            return (
                              <div key={c.scryfallId} className={`relative cursor-pointer rounded-md overflow-hidden ${isPick ? 'ring-2 ring-green-500' : 'opacity-70 hover:opacity-100'}`}
                                onClick={() => toggleFirstPick(c.scryfallId)} title={c.name}>
                                <CardThumb card={c} size="md" />
                                {isPick && <span className="absolute bottom-0 left-0 right-0 bg-green-500/90 text-white text-[9px] font-bold text-center py-0.5">✓ First Pick</span>}
                              </div>
                            );
                          })}
                        </div>
                        <div className="flex gap-2">
                          <Button variant="outline" size="sm" className="text-xs" onClick={() => setFtpStep('pack')}>← Back</Button>
                          {ftpFirstPickIds.size === 3 && (
                            <Button size="sm" className="text-xs gap-1 flex-1" onClick={() => setFtpStep('decoys')}>
                              Next: Mark Decoys →
                            </Button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Step 3: mark decoys */}
                    {ftpStep === 'decoys' && (
                      <div className="space-y-3">
                        <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-800 space-y-0.5">
                          <p className="font-semibold">Mark 3 Decoy Cards</p>
                          <p>
                            Pick 3 cards that look tempting but are <strong>clearly weaker</strong> than your first picks.
                            Players are warned that decoys exist — make yours obviously outclassed so the puzzle is fair.
                          </p>
                        </div>
                        <p className="text-xs text-muted-foreground">{ftpDecoyIds.size}/3 selected</p>
                        <div className="flex flex-wrap gap-2">
                          {packCards.map((c) => {
                            const isDecoy = ftpDecoyIds.has(c.scryfallId);
                            const isFirstPick = ftpFirstPickIds.has(c.scryfallId);
                            return (
                              <div key={c.scryfallId}
                                className={`relative rounded-md overflow-hidden ${isFirstPick ? 'opacity-30 cursor-not-allowed' : `cursor-pointer ${isDecoy ? 'ring-2 ring-red-400' : 'opacity-70 hover:opacity-100'}`}`}
                                onClick={() => !isFirstPick && toggleDecoy(c.scryfallId)} title={c.name}>
                                <CardThumb card={c} size="md" />
                                {isFirstPick && <span className="absolute bottom-0 left-0 right-0 bg-green-500/90 text-white text-[9px] font-bold text-center py-0.5">First Pick</span>}
                                {isDecoy && !isFirstPick && <span className="absolute bottom-0 left-0 right-0 bg-red-400/90 text-white text-[9px] font-bold text-center py-0.5">✗ Decoy</span>}
                              </div>
                            );
                          })}
                        </div>
                        <Button variant="outline" size="sm" className="text-xs" onClick={() => setFtpStep('firstPicks')}>← Back</Button>
                      </div>
                    )}
                  </div>
                );
              })()
            ) : (
              /* ── All other game types: filter + card picker ── */
              (() => {
                const cfg = SCAFFOLD_CONFIG_LIB[selectedType as Exclude<GameType, 'MYSTERY_CARD'>];
                return (
                  <div className="space-y-4">
                    {/* Cube Council slot description */}
                    {selectedType === 'CUBE_COUNCIL' && (
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-muted-foreground">Slot description</label>
                        <Input
                          value={slotDescription}
                          onChange={(e) => setSlotDescription(e.target.value)}
                          placeholder="e.g. Top-end Blue finisher"
                          className="text-sm"
                        />
                      </div>
                    )}

                    {/* One Has to Go — role description */}
                    {selectedType === 'ONE_HAS_TO_GO' && (
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-muted-foreground">Role description <span className="text-destructive">*</span></label>
                        <Input
                          value={roleDescription}
                          onChange={(e) => setRoleDescription(e.target.value)}
                          placeholder="e.g. Top-end White finisher"
                          className="text-sm"
                        />
                        <p className="text-[11px] text-muted-foreground">Describe the shared role these four cards fill.</p>
                      </div>
                    )}

                    {/* Who Wants This Card — archetype labels */}
                    {selectedType === 'WHO_WANTS_THIS_CARD' && (slotCards['card']?.length ?? 0) >= 1 && (
                      <div className="space-y-2">
                        <p className="text-xs font-medium text-muted-foreground">Four archetypes to vote between <span className="text-destructive">*</span></p>
                        <div className="grid grid-cols-2 gap-2">
                          {([0, 1, 2, 3] as const).map((i) => (
                            <Input
                              key={i}
                              value={whoWantsArchetypes[i]}
                              onChange={(e) => {
                                const next = [...whoWantsArchetypes] as [string, string, string, string];
                                next[i] = e.target.value;
                                setWhoWantsArchetypes(next);
                              }}
                              placeholder={`Archetype ${i + 1}`}
                              className="text-sm"
                            />
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Guess the Pick Number — pick position options */}
                    {selectedType === 'GUESS_THE_PICK_NUMBER' && (slotCards['card']?.length ?? 0) >= 1 && (
                      <div className="space-y-2">
                        <p className="text-xs font-medium text-muted-foreground">Pick position options (min 2)</p>
                        <div className="grid grid-cols-2 gap-2">
                          {guessPickOptions.map((opt, i) => (
                            <div key={i} className="flex gap-1">
                              <Input
                                value={opt}
                                onChange={(e) => {
                                  const next = [...guessPickOptions];
                                  next[i] = e.target.value;
                                  setGuessPickOptions(next);
                                }}
                                placeholder={`Option ${i + 1}`}
                                className="text-sm"
                              />
                              {guessPickOptions.length > 2 && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="h-9 px-2 text-muted-foreground hover:text-destructive shrink-0"
                                  onClick={() => setGuessPickOptions((p) => p.filter((_, j) => j !== i))}
                                >×</Button>
                              )}
                            </div>
                          ))}
                        </div>
                        {guessPickOptions.length < 6 && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="text-xs h-7 gap-1"
                            onClick={() => setGuessPickOptions((p) => [...p, ''])}
                          >
                            <Plus className="h-3 w-3" /> Add option
                          </Button>
                        )}
                      </div>
                    )}

                    {/* Slot tabs (Build Around Me has two slots) */}
                    {cfg.slots.length > 1 && (
                      <div className="flex gap-1 border-b pb-2">
                        {cfg.slots.map((slot) => {
                          const count = slotCards[slot.key]?.length ?? 0;
                          const done = count >= slot.min;
                          return (
                            <button
                              key={slot.key}
                              onClick={() => setActiveSlotKey(slot.key)}
                              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-t-md transition ${
                                activeSlotKey === slot.key
                                  ? 'bg-primary text-primary-foreground'
                                  : 'bg-muted/40 hover:bg-muted text-muted-foreground'
                              }`}
                            >
                              {done && <CheckCircle2 className="h-3 w-3" />}
                              {slot.label}
                              <span className="tabular-nums">({count}/{slot.max})</span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Active slot info bar */}
                    {activeSlotKey && (() => {
                      const slot = cfg.slots.find((s) => s.key === activeSlotKey)!;
                      const count = slotCards[activeSlotKey]?.length ?? 0;
                      return (
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-xs text-muted-foreground">
                            {cfg.slots.length === 1 && <><strong>{slot.label}</strong> — </>}
                            select <strong>{slot.min}–{slot.max}</strong> card{slot.max !== 1 ? 's' : ''}
                            {' '}({count} selected)
                          </p>
                          <div className="flex gap-1.5 shrink-0">
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 gap-1.5 text-xs"
                              onClick={autoPickSlot}
                              disabled={filteredCards.length < slot.min}
                              title={`Auto-pick ${slot.defaultCount} card${slot.defaultCount !== 1 ? 's' : ''} randomly for this slot`}
                            >
                              <RefreshCw className="h-3 w-3" />
                              Pick {slot.defaultCount} randomly
                            </Button>
                            {count > 0 && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-xs text-muted-foreground"
                                onClick={() => {
                                  setSlotSelections((p) => ({ ...p, [activeSlotKey]: new Set() }));
                                  setSlotCards((p) => ({ ...p, [activeSlotKey]: [] }));
                                }}
                              >
                                Clear
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Filter bar + size selector */}
                    <div className="rounded-lg border bg-muted/20 p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-muted-foreground">Filter cards</span>
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="text-xs text-muted-foreground mr-0.5">Size:</span>
                          {PICKER_SIZE_OPTS.map((opt) => (
                            <Button
                              key={opt.size}
                              type="button"
                              size="sm"
                              variant={pickerSize === opt.size ? 'default' : 'outline'}
                              className="h-6 w-6 p-0"
                              title={opt.label}
                              onClick={() => setPickerSize(opt.size)}
                            >
                              {opt.icon}
                              <span className="sr-only">{opt.label}</span>
                            </Button>
                          ))}
                        </div>
                      </div>
                      <CubeCardFilter
                        filters={filters}
                        onChange={setFilters}
                        filteredCount={filteredCards.length}
                        totalCount={allCards.length}
                      />
                    </div>

                    {/* Card picker grid */}
                    {activeSlotKey && (() => {
                      const slot = cfg.slots.find((s) => s.key === activeSlotKey)!;
                      return (
                        <CardPickerGrid
                          cards={filteredCards}
                          selectedIds={slotSelections[activeSlotKey] ?? new Set()}
                          onToggle={toggleCard}
                          max={slot.max}
                          single={slot.single}
                          size={pickerSize}
                        />
                      );
                    })()}

                    {/* Selected cards preview */}
                    {cfg.slots.map((slot) => {
                      const cards = slotCards[slot.key] ?? [];
                      if (cards.length === 0) return null;
                      return (
                        <div key={slot.key} className="space-y-1.5">
                          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                            {slot.label} ({cards.length})
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {cards.map((c) => (
                              <div key={c.scryfallId} className="relative group">
                                <CardThumb card={c} size="sm" />
                                <button
                                  className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground rounded-full h-4 w-4 flex items-center justify-center opacity-0 group-hover:opacity-100 transition text-[10px] leading-none"
                                  title={`Remove ${c.name}`}
                                  onClick={() => {
                                    setSlotSelections((p) => {
                                      const s = new Set(p[slot.key] ?? []);
                                      s.delete(c.scryfallId);
                                      return { ...p, [slot.key]: s };
                                    });
                                    setSlotCards((p) => ({
                                      ...p,
                                      [slot.key]: (p[slot.key] ?? []).filter((x) => x.scryfallId !== c.scryfallId),
                                    }));
                                  }}
                                >
                                  ×
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}

                    {/* Pick all randomly shortcut */}
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5 text-xs w-full"
                      disabled={filteredCards.length < totalMinCards}
                      onClick={autoPickAll}
                    >
                      <RefreshCw className="h-3 w-3" />
                      Pick all slots randomly from filtered cards
                    </Button>
                  </div>
                );
              })()
            )}

            {/* Optional prompt */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">
                Custom prompt / context (optional)
              </label>
              <Textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={2}
                placeholder="Add extra flavour or context for your community…"
                className="text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" onClick={() => { onClose(); resetAll(); }}>Cancel</Button>
              <Button onClick={handlePost} disabled={!ready || create.isLoading}>
                Post Game
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function CubeGamesPage() {
  const params = useParams();
  const cubeId = params.id as string;
  const { data: session } = useSession();

  const { data: cube } = trpc.cubes.getById.useQuery({ id: cubeId });
  const { data: games, isLoading: gamesLoading } = trpc.cubeGames.list.useQuery({ cubeId, limit: 30 });

  const isOwner = !!(cube as any)?.ownerId && (cube as any).ownerId === session?.user?.id;
  // communityGamesOpen defaults to true — treat missing (older cached records) as true
  const gamesOpen = (cube as any)?.communityGamesOpen !== false;
  // Any signed-in user can post when the cube is open; owner can always post
  const canPost = !!session?.user && (isOwner || gamesOpen);

  const [showCreate, setShowCreate] = useState(false);
  const [createInitialType, setCreateInitialType] = useState<GameType | null>(null);
  const [filterType, setFilterType] = useState<GameType | 'ALL'>('ALL');
  const [visibleCount, setVisibleCount] = useState(5);

  function openCreateWithType(type: GameType) {
    setCreateInitialType(type);
    setShowCreate(true);
  }

  const filteredGames = useMemo(() => {
    if (!games) return [];
    return filterType === 'ALL' ? games : games.filter((g) => g.type === filterType);
  }, [games, filterType]);

  return (
    <div className="container max-w-4xl py-8 space-y-6">
      {/* Header */}
      <div>
        <Button variant="ghost" asChild className="mb-4 -ml-2">
          <Link href={`/cubes/${cubeId}`}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to {(cube as any)?.name ?? 'Cube'}
          </Link>
        </Button>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-3xl font-bold">Community Games</h1>
              <Badge variant="outline" className="gap-1">
                <Gamepad2 className="h-3 w-3" />
                Interactive
              </Badge>
              {!gamesOpen && (
                <Badge variant="secondary" className="text-xs gap-1">
                  Owner only
                </Badge>
              )}
            </div>
            <p className="text-muted-foreground text-sm mt-1">
              Social games built around <span className="font-medium">{(cube as any)?.name ?? 'this cube'}</span>. Vote, guess, argue, and have fun.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {canPost && (
              <Button onClick={() => setShowCreate(true)} className="gap-1.5">
                <Plus className="h-4 w-4" />
                New Game
              </Button>
            )}
          </div>
        </div>
      </div>

      <Separator />

      {/* Game type guide */}
      <div className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold">Choose a game to post</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {canPost
              ? 'Click any tile to create a new game of that type for your community to play.'
              : 'Browse the game types below — sign in to post your own.'}
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {/* All 14 postable game types (P1P1 Pack is BUILD_THE_P1P1_PACK) */}
          {(Object.entries(GAME_META) as [GameType, typeof GAME_META[GameType]][]).map(([type, meta]) => (
            canPost ? (
              <button
                key={type}
                type="button"
                onClick={() => openCreateWithType(type)}
                className="rounded-lg border p-2.5 space-y-1 text-center bg-muted/20 hover:bg-muted/50 hover:border-primary/40 transition-colors cursor-pointer w-full"
              >
                <div className={`flex justify-center ${meta.color}`}>{meta.icon}</div>
                <p className="text-xs font-semibold">{meta.label}</p>
                <p className="text-[10px] text-muted-foreground leading-tight">{meta.description}</p>
              </button>
            ) : (
              <div key={type} className="rounded-lg border p-2.5 space-y-1 text-center bg-muted/20">
                <div className={`flex justify-center ${meta.color}`}>{meta.icon}</div>
                <p className="text-xs font-semibold">{meta.label}</p>
                <p className="text-[10px] text-muted-foreground leading-tight">{meta.description}</p>
              </div>
            )
          ))}
        </div>
      </div>

      <Separator />

      {/* Locked notice — shown to signed-in non-owners when posting is restricted */}
      {!!session?.user && !isOwner && !gamesOpen && (
        <Card className="border-muted">
          <CardContent className="py-4 flex items-center gap-3 text-sm text-muted-foreground">
            <Gamepad2 className="h-4 w-4 shrink-0" />
            The owner has restricted game posting to themselves. You can still vote and comment.
          </CardContent>
        </Card>
      )}

      {/* Games feed */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">Active games</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Vote, guess, and leave your take — every game below is live and waiting for your input.
            </p>
          </div>
          {/* Type filter — combobox */}
          {!gamesLoading && games && games.length > 0 && (
            <GameTypeFilter
              value={filterType}
              onChange={(v) => { setFilterType(v); setVisibleCount(5); }}
            />
          )}
        </div>

        {gamesLoading ? (
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-48 w-full rounded-xl" />)}
          </div>
        ) : !games || games.length === 0 ? (
          <Card className="p-12 text-center border-dashed">
            <Gamepad2 className="h-12 w-12 mx-auto mb-3 text-muted-foreground/40" />
            <h3 className="text-lg font-semibold">No games yet</h3>
            <p className="text-sm text-muted-foreground mt-1 mb-4">
              {canPost
                ? 'Post the first community game to get people engaged with this cube.'
                : 'No community games have been posted yet.'}
            </p>
            {canPost && (
              <Button onClick={() => setShowCreate(true)} className="gap-1.5">
                <Plus className="h-4 w-4" />
                Post First Game
              </Button>
            )}
          </Card>
        ) : filteredGames.length === 0 ? (
          <Card className="p-8 text-center border-dashed">
            <p className="text-sm text-muted-foreground">No games of this type yet.</p>
            <button
              type="button"
              className="text-xs text-primary underline underline-offset-2 mt-2 hover:text-primary/80"
              onClick={() => setFilterType('ALL')}
            >
              Clear filter
            </button>
          </Card>
        ) : (
          <div className="space-y-4">
            {filteredGames.slice(0, visibleCount).map((game) => (
              <GameCard key={game.id} game={game} cubeId={cubeId} isOwner={isOwner} cubeName={(cube as any)?.name ?? 'Cube'} />
            ))}
            {filteredGames.length > visibleCount && (
              <div className="text-center pt-1">
                <Button variant="outline" size="sm" onClick={() => setVisibleCount((n) => n + 5)}>
                  Load more ({filteredGames.length - visibleCount} remaining)
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Create dialog — mounted for any user who can post */}
      {canPost && (
        <CreateGameDialog
          open={showCreate}
          onClose={() => { setShowCreate(false); setCreateInitialType(null); }}
          cubeId={cubeId}
          initialType={createInitialType}
        />
      )}
    </div>
  );
}
