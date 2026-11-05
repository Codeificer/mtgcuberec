'use client';

import { useState, useMemo } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useReferralTracker } from '@/hooks/use-referral-tracker';
import { CubeReferralsPanel } from '@/components/cube-referrals-panel';
import { CubeSimilarityPanel } from '@/components/cube-similarity-panel';
import { CubePurchaseModal } from '@/components/cube-purchase-modal';
import { cubeUrl } from '@/lib/utils';
import { MarkdownContent, MarkdownEditor } from '@/components/markdown-editor';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { MTGCard } from '@/components/mtg-card';
import { CardReplacer } from '@/components/card-replacer';
import { DeckReplacer } from '@/components/deck-replacer';
import { CompareCubeModal } from '@/components/compare-cube-modal';
import { AdSlot } from '@/components/ad-slot';
import { UserAvatar } from '@/components/user-avatar';
import { CardVersionPicker } from '@/components/card-version-picker';
import {
  CubeCardFilter,
  emptyFilters,
  applyFilters,
  type CubeCardFilters,
} from '@/components/cube-card-filter';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { CubeAnalytics } from '@/components/cube-analytics';
import { TcgPlayerCubeButton } from '@/components/tcgplayer-cube-button';
import {
  CubeCardBoard,
  type CubeCardAction,
  type CubeMassAction,
} from '@/components/cube-card-board';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  BlueskyShareButton,
  BlueskyIcon,
  FacebookShareButton,
  FacebookIcon,
  FacebookMessengerShareButton,
  FacebookMessengerIcon,
  RedditShareButton,
  RedditIcon,
  ThreadsShareButton,
  ThreadsIcon,
  WhatsappShareButton,
  WhatsappIcon,
  XShareButton,
  XIcon,
} from 'react-share';
import { useToast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Edit,
  Trash2,
  Share2,
  Heart,
  Users,
  Plus,
  Download,
  Play,
  Clock,
  CheckCircle2,
  ArrowDownToLine,
  ArrowUpFromLine,
  Link as LinkIcon,
  Check,
  X,
  Tag,
  Pencil,
  Settings2,
  Eye,
  GalleryHorizontal,
  AlignLeft,
  Bot,
  BarChart2,
  List,
  Lock,
  Globe,
  RefreshCw,
  ChevronDown,
  ShoppingCart,
  GitCompare,
  Flag,
} from 'lucide-react';
import { ReportCubeModal } from '@/components/report-cube-modal';

// ── Valid tab values ────────────────────────────────────────────────────────
// Static tabs; dynamic list tabs use the pattern "list-<id>"
const STATIC_TABS = ['cards', 'maybeboard', 'tokens', 'drafts', 'decks', 'analytics'] as const;
type StaticTab = (typeof STATIC_TABS)[number];
type TabValue = StaticTab | `list-${string}`;

function isStaticTab(v: string | null): v is StaticTab {
  return STATIC_TABS.includes(v as StaticTab);
}

function normalizeTab(v: string | null): TabValue {
  if (!v) return 'cards';
  if (isStaticTab(v)) return v;
  if (v.startsWith('list-')) return v as TabValue;
  return 'cards';
}

// Local type aliases so existing call-sites in this file don't need to change
type CardAction = CubeCardAction;
type MassAction = CubeMassAction;

// ── Decks tab ───────────────────────────────────────────────────────────────

function DecksTab({ cubeId }: { cubeId: string }) {
  const [filter, setFilter] = useState<'all' | 'human' | 'ai'>('all');
  const { data: decks, isLoading } = trpc.users.getDecksForCube.useQuery({ cubeId, type: filter });

  function parseScore(notes: string | null | undefined): number | null {
    if (!notes) return null;
    const matches = [...notes.matchAll(/:\s*(\d+)\/\d+/g)];
    if (!matches.length) return null;
    return matches.reduce((sum, m) => sum + parseInt(m[1]!), 0);
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold">Decks</h2>
        <div className="flex overflow-hidden rounded-md border">
          {(['all', 'human', 'ai'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium capitalize transition-colors ${
                filter === f ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'
              }`}
            >
              {f === 'all' ? 'All' : f === 'ai' ? 'AI' : 'Human'}
            </button>
          ))}
        </div>
      </div>
      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      ) : !decks?.length ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">
              {filter === 'all' ? 'No decks yet for this cube.' : `No ${filter} decks yet.`}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {decks.map((d: any) => {
            const score = parseScore(d.deckNotes);
            return (
              <Card key={d.deckId} className="transition-shadow hover:shadow-md">
                <CardContent className="space-y-2 pb-4 pt-4">
                  <div className="flex items-start gap-2">
                    {d.isAI ? (
                      <Bot className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                    ) : (
                      <Users className="mt-0.5 h-4 w-4 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="line-clamp-1 text-sm font-medium leading-tight">{d.deckName}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {d.isAI
                          ? `AI · ${d.deckStrategy ?? d.aiStrategy}`
                          : (d.userName ?? `Player · Seat ${d.seatPosition + 1}`)}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(d.deckColors ?? []).map((c: string) => (
                      <Badge key={c} variant="outline" className="h-4 px-1 py-0 text-[10px]">
                        {c}
                      </Badge>
                    ))}
                    {d.deckArchetype && (
                      <Badge variant="secondary" className="h-4 px-1 py-0 text-[10px]">
                        {d.deckArchetype}
                      </Badge>
                    )}
                    {score !== null && (
                      <Badge variant="outline" className="h-4 gap-0.5 px-1 py-0 text-[10px]">
                        ★ {score}
                      </Badge>
                    )}
                    <span className="ml-auto text-[10px] text-muted-foreground">
                      {d.mainboardCount} cards
                    </span>
                  </div>
                  <Button asChild variant="outline" size="sm" className="h-7 w-full text-xs">
                    <Link href={`/decks/${d.deckId}`}>View Deck</Link>
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Drafts tab ──────────────────────────────────────────────────────────────

function DraftsTab({ cubeId }: { cubeId: string }) {
  const router = useRouter();
  const { data: sessions, isLoading } = trpc.drafts.getActiveSessions.useQuery();
  const cubeSessions = sessions?.filter((s: any) => s.cube.id === cubeId) ?? [];

  const statusIcon = (status: string) => {
    if (status === 'IN_PROGRESS') return <Play className="h-4 w-4 text-green-500" />;
    if (status === 'WAITING') return <Clock className="h-4 w-4 text-yellow-500" />;
    return <CheckCircle2 className="h-4 w-4 text-muted-foreground" />;
  };

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-2xl font-bold">Draft Sessions</h2>
        <Button asChild>
          <Link href={`/drafts/new?cubeId=${cubeId}`}>
            <Users className="mr-2 h-4 w-4" />
            Start New Draft
          </Link>
        </Button>
      </div>
      {isLoading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : cubeSessions.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="mb-4 text-muted-foreground">No draft sessions yet</p>
            <Button asChild>
              <Link href={`/drafts/new?cubeId=${cubeId}`}>
                <Play className="mr-2 h-4 w-4" />
                Start Your First Draft
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {cubeSessions.map((session: any) => (
            <Card
              key={session.id}
              className="cursor-pointer transition-shadow hover:shadow-md"
              onClick={() => router.push(`/drafts/${session.id}`)}
            >
              <CardContent className="flex items-center justify-between py-4">
                <div className="flex items-center gap-3">
                  {statusIcon(session.status)}
                  <div>
                    <p className="font-medium">
                      Draft — {new Date(session.createdAt).toLocaleDateString()}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {session.participants.length} players
                    </p>
                  </div>
                </div>
                <Badge variant={session.status === 'IN_PROGRESS' ? 'default' : 'secondary'}>
                  {session.status.replace('_', ' ')}
                </Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Share popover ───────────────────────────────────────────────────────────

const ICON_SIZE = 38;

function SharePopover({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false);
  const shareTitle = `Check out this MTG cube: ${title}`;
  const smsBody = encodeURIComponent(`${shareTitle} ${url}`);

  function copyLink() {
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="icon" title="Share">
          <Share2 className="h-4 w-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-4" align="end">
        <p className="mb-3 text-xs font-medium text-muted-foreground">Share this cube</p>
        <div className="grid grid-cols-4 gap-3">
          <div className="flex flex-col items-center gap-1">
            <XShareButton url={url} title={shareTitle}>
              <XIcon size={ICON_SIZE} round />
            </XShareButton>
            <span className="text-[10px] text-muted-foreground">X</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <BlueskyShareButton url={url} title={shareTitle}>
              <BlueskyIcon size={ICON_SIZE} round />
            </BlueskyShareButton>
            <span className="text-[10px] text-muted-foreground">Bluesky</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <ThreadsShareButton url={url} title={shareTitle}>
              <ThreadsIcon size={ICON_SIZE} round />
            </ThreadsShareButton>
            <span className="text-[10px] text-muted-foreground">Threads</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <WhatsappShareButton url={url}>
              <WhatsappIcon size={ICON_SIZE} round />
            </WhatsappShareButton>
            <span className="text-[10px] text-muted-foreground">WhatsApp</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <FacebookMessengerShareButton url={url} appId="">
              <FacebookMessengerIcon size={ICON_SIZE} round />
            </FacebookMessengerShareButton>
            <span className="text-[10px] text-muted-foreground">Messenger</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <FacebookShareButton url={url}>
              <FacebookIcon size={ICON_SIZE} round />
            </FacebookShareButton>
            <span className="text-[10px] text-muted-foreground">Facebook</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <RedditShareButton url={url} title={shareTitle}>
              <RedditIcon size={ICON_SIZE} round />
            </RedditShareButton>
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
              {copied ? (
                <Check className="h-4 w-4 text-green-500" />
              ) : (
                <LinkIcon className="h-4 w-4" />
              )}
            </button>
            <span className="text-[10px] text-muted-foreground">{copied ? 'Copied!' : 'Copy'}</span>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

// ── Main page ───────────────────────────────────────────────────────────────

export default function CubeDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { data: authSession } = useSession();
  const cubeId = params.id as string;
  const searchParams = useSearchParams();
  const { toast } = useToast();

  // Track inbound referrals for this cube page
  useReferralTracker(cubeId);

  // ── Tab state: URL-driven ──────────────────────────────────────────────
  const rawTab = searchParams.get('tab');
  const activeTab: TabValue = normalizeTab(rawTab);

  function setTab(tab: TabValue) {
    const url = new URL(window.location.href);
    url.searchParams.set('tab', tab);
    router.push(url.pathname + url.search, { scroll: false });
  }

  // ── Layout state ───────────────────────────────────────────────────────
  const [previewAsVisitor, setPreviewAsVisitor] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [favDelta, setFavDelta] = useState(0);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [showPurchaseModal, setShowPurchaseModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [showDeckReplacer, setShowDeckReplacer] = useState(false);

  // ── List management state ──────────────────────────────────────────────
  const [showCreateList, setShowCreateList] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [newListVisibility, setNewListVisibility] = useState<'PUBLIC' | 'PRIVATE'>('PUBLIC');
  const [editingList, setEditingList] = useState<{
    id: string;
    name: string;
    visibility: 'PUBLIC' | 'PRIVATE';
  } | null>(null);
  const [addToListDialog, setAddToListDialog] = useState<{ card: any; sourceTab: TabValue } | null>(
    null
  );
  const [addToListTarget, setAddToListTarget] = useState<string>('');

  // ── Bulk action state ──────────────────────────────────────────────────
  const [showBulkSwapDialog, setShowBulkSwapDialog] = useState(false);
  const [bulkSwapSet, setBulkSwapSet] = useState('');
  const [bulkSwapTargetIds, setBulkSwapTargetIds] = useState<string[]>([]);
  // bulkActionDialog: which dialog is open + the selected cards for that action
  const [bulkActionDialog, setBulkActionDialog] = useState<
    { type: 'move'; cards: any[] } | { type: 'category'; cards: any[] } | null
  >(null);
  const [bulkMoveTarget, setBulkMoveTarget] = useState('');
  const [bulkCategoryId, setBulkCategoryId] = useState('');

  // ── Cards tab state ────────────────────────────────────────────────────
  const [replaceTarget, setReplaceTarget] = useState<any | null>(null);
  const [removeTarget, setRemoveTarget] = useState<{ id: string; name: string } | null>(null);
  const [versionTarget, setVersionTarget] = useState<{
    id: string;
    name: string;
    scryfallId: string;
  } | null>(null);
  const [showCategoryPanel, setShowCategoryPanel] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editingCategoryName, setEditingCategoryName] = useState('');
  const [editingDescCategoryId, setEditingDescCategoryId] = useState<string | null>(null);
  const [editingDescContent, setEditingDescContent] = useState('');
  const [assignDialogCatId, setAssignDialogCatId] = useState<string | null>(null);
  const [assignSelectedIds, setAssignSelectedIds] = useState<Set<string>>(new Set());
  const [assignFilters, setAssignFilters] = useState<CubeCardFilters>(emptyFilters());
  const [assignTargetCatId, setAssignTargetCatId] = useState<string>('');

  // ── Data queries ───────────────────────────────────────────────────────
  const utils = trpc.useUtils();
  const { data: cube, isLoading } = trpc.cubes.getById.useQuery({ id: cubeId });
  const cubeSlug = cube ? cubeUrl(cube) : cubeId;
  const { data: cards } = trpc.cubes.getCards.useQuery({ id: cubeId });
  const { data: categories } = trpc.cubes.getCategories.useQuery({ id: cubeId });
  const { data: maybeboard } = trpc.cubes.getMaybeboard.useQuery({ cubeId });
  const { data: tokens } = trpc.cubes.getTokens.useQuery({ cubeId });
  const { data: favData } = trpc.cubes.isFavorited.useQuery({ id: cubeId });
  const { data: cubeLists } = trpc.cubeLists.getLists.useQuery({ cubeId });

  // Active list id (extracted from "list-<id>" tab value)
  const activeListId = activeTab.startsWith('list-') ? activeTab.slice(5) : null;
  const { data: activeListCards } = trpc.cubeLists.getListCards.useQuery(
    { listId: activeListId! },
    { enabled: !!activeListId }
  );

  // ── Mutations ──────────────────────────────────────────────────────────
  const moveToMaybeboard = trpc.cubes.moveToMaybeboard.useMutation({
    onSuccess: () => {
      utils.cubes.getCards.invalidate({ id: cubeId });
      utils.cubes.getById.invalidate({ id: cubeId });
      utils.cubes.getMaybeboard.invalidate({ cubeId });
      setTab('maybeboard');
    },
  });

  const moveToMainboard = trpc.cubes.moveToMainboard.useMutation({
    onSuccess: () => {
      utils.cubes.getMaybeboard.invalidate({ cubeId });
      utils.cubes.getCards.invalidate({ id: cubeId });
      utils.cubes.getById.invalidate({ id: cubeId });
    },
  });

  const removeToken = trpc.cubes.removeToken.useMutation({
    onSuccess: () => {
      utils.cubes.getTokens.invalidate({ cubeId });
      toast({ title: 'Token removed' });
    },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const addToken = trpc.cubes.addToken.useMutation({
    onSuccess: () => {
      utils.cubes.getTokens.invalidate({ cubeId });
      setAddToListDialog(null);
      setAddToListTarget('');
      toast({ title: 'Token added' });
    },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const bulkAddTokens = trpc.cubes.bulkAddTokens.useMutation({
    onSuccess: (res) => {
      utils.cubes.getTokens.invalidate({ cubeId });
      setBulkActionDialog(null);
      setBulkMoveTarget('');
      toast({ title: `${res.count} token${res.count !== 1 ? 's' : ''} added` });
    },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const removeCard = trpc.cubes.removeCard.useMutation({
    onSuccess: () => {
      utils.cubes.getCards.invalidate({ id: cubeId });
      utils.cubes.getById.invalidate({ id: cubeId });
      setRemoveTarget(null);
      toast({ title: 'Card removed from cube' });
    },
    onError: (err) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });

  const removeCardAndHistory = trpc.cubes.removeCardAndHistory.useMutation({
    onSuccess: () => {
      utils.cubes.getCards.invalidate({ id: cubeId });
      utils.cubes.getById.invalidate({ id: cubeId });
      setRemoveTarget(null);
      toast({ title: 'Card and all draft history deleted' });
    },
    onError: (err) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });

  const invalidateCards = () => {
    utils.cubes.getCards.invalidate({ id: cubeId });
    utils.cubes.getCategories.invalidate({ id: cubeId });
  };

  const createCategory = trpc.cubes.createCategory.useMutation({
    onSuccess: () => {
      invalidateCards();
      setNewCategoryName('');
      toast({ title: 'Category created' });
    },
    onError: (err) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });

  const updateCategory = trpc.cubes.updateCategory.useMutation({
    onSuccess: () => {
      invalidateCards();
      setEditingCategoryId(null);
    },
    onError: (err) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });

  const deleteCategory = trpc.cubes.deleteCategory.useMutation({
    onSuccess: () => {
      invalidateCards();
      toast({ title: 'Category deleted' });
    },
    onError: (err) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });

  const bulkUpdateCardCategory = trpc.cubes.bulkUpdateCardCategory.useMutation({
    onSuccess: (res) => {
      utils.cubes.getCards.invalidate({ id: cubeId });
      setAssignDialogCatId(null);
      setAssignSelectedIds(new Set());
      setAssignFilters(emptyFilters());
      setBulkActionDialog(null);
      setBulkCategoryId('');
      toast({ title: `${res.count} card${res.count !== 1 ? 's' : ''} assigned` });
    },
    onError: (err) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });

  const createList = trpc.cubeLists.createList.useMutation({
    onSuccess: (newList) => {
      utils.cubeLists.getLists.invalidate({ cubeId });
      setShowCreateList(false);
      setNewListName('');
      setNewListVisibility('PUBLIC');
      toast({ title: `List "${newList.name}" created` });
      setTab(`list-${newList.id}`);
    },
    onError: (err) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });

  const updateList = trpc.cubeLists.updateList.useMutation({
    onSuccess: () => {
      utils.cubeLists.getLists.invalidate({ cubeId });
      setEditingList(null);
      toast({ title: 'List updated' });
    },
    onError: (err) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });

  const deleteList = trpc.cubeLists.deleteList.useMutation({
    onSuccess: () => {
      utils.cubeLists.getLists.invalidate({ cubeId });
      toast({ title: 'List deleted' });
      setTab('cards');
    },
    onError: (err) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });

  const removeCardFromList = trpc.cubeLists.removeCardFromList.useMutation({
    onSuccess: () => {
      if (activeListId) utils.cubeLists.getListCards.invalidate({ listId: activeListId });
      toast({ title: 'Card removed from list' });
    },
    onError: (err) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });

  const addCardToList = trpc.cubeLists.addCardToList.useMutation({
    onSuccess: () => {
      utils.cubeLists.getLists.invalidate({ cubeId });
      if (addToListTarget) utils.cubeLists.getListCards.invalidate({ listId: addToListTarget });
      setAddToListDialog(null);
      setAddToListTarget('');
      toast({ title: 'Card added to list' });
    },
    onError: (err) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });

  const bulkAddCardsToList = trpc.cubeLists.bulkAddCardsToList.useMutation({
    onSuccess: (res) => {
      utils.cubeLists.getLists.invalidate({ cubeId });
      if (bulkMoveTarget) utils.cubeLists.getListCards.invalidate({ listId: bulkMoveTarget });
      setBulkActionDialog(null);
      setBulkMoveTarget('');
      toast({ title: `${res.count} card${res.count !== 1 ? 's' : ''} added to list` });
    },
    onError: (err) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });

  const bulkRemoveCardsFromList = trpc.cubeLists.bulkRemoveCardsFromList.useMutation({
    onSuccess: (res) => {
      if (activeListId) utils.cubeLists.getListCards.invalidate({ listId: activeListId });
      toast({ title: `${res.count} card${res.count !== 1 ? 's' : ''} removed from list` });
    },
    onError: (err) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });

  const bulkRemoveCards = trpc.cubes.bulkRemoveCards.useMutation({
    onSuccess: (res) => {
      utils.cubes.getCards.invalidate({ id: cubeId });
      utils.cubes.getById.invalidate({ id: cubeId });
      toast({ title: `${res.count} card${res.count !== 1 ? 's' : ''} removed` });
    },
    onError: (err) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });

  const bulkMoveToMaybeboard = trpc.cubes.bulkMoveToMaybeboard.useMutation({
    onSuccess: (res) => {
      utils.cubes.getCards.invalidate({ id: cubeId });
      utils.cubes.getById.invalidate({ id: cubeId });
      utils.cubes.getMaybeboard.invalidate({ cubeId });
      toast({ title: `${res.count} card${res.count !== 1 ? 's' : ''} moved to maybeboard` });
      setTab('maybeboard');
    },
    onError: (err) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });

  const bulkMoveToMainboard = trpc.cubes.bulkMoveToMainboard.useMutation({
    onSuccess: (res) => {
      utils.cubes.getMaybeboard.invalidate({ cubeId });
      utils.cubes.getCards.invalidate({ id: cubeId });
      utils.cubes.getById.invalidate({ id: cubeId });
      toast({ title: `${res.count} card${res.count !== 1 ? 's' : ''} moved to mainboard` });
      setTab('cards');
    },
    onError: (err) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });

  const bulkRemoveFromMaybeboard = trpc.cubes.bulkRemoveFromMaybeboard.useMutation({
    onSuccess: (res) => {
      utils.cubes.getMaybeboard.invalidate({ cubeId });
      toast({ title: `${res.count} card${res.count !== 1 ? 's' : ''} removed` });
    },
    onError: (err) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });

  const bulkSwapVersion = trpc.cubes.bulkSwapVersion.useMutation({
    onSuccess: (res) => {
      utils.cubes.getCards.invalidate({ id: cubeId });
      setShowBulkSwapDialog(false);
      setBulkSwapSet('');
      setBulkSwapTargetIds([]);
      toast({
        title: `${res.swapped} of ${res.total} card${res.total !== 1 ? 's' : ''} updated to new printing`,
      });
    },
    onError: (err) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });

  const deleteCube = trpc.cubes.delete.useMutation({
    onSuccess: () => router.push('/cubes'),
  });

  const archiveCube = trpc.cubes.archive.useMutation({
    onSuccess: () => {
      utils.cubes.getById.invalidate({ id: cubeId });
      toast({
        title: 'Cube archived',
        description: 'You can restore it from My Cubes → Archived.',
      });
    },
    onError: (err) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });

  const restoreCube = trpc.cubes.restore.useMutation({
    onSuccess: () => {
      utils.cubes.getById.invalidate({ id: cubeId });
      toast({ title: 'Cube restored' });
    },
    onError: (err) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });

  const forkCubeMutation = trpc.cubes.fork.useMutation({
    onSuccess: (data) => {
      toast({ title: 'Cube duplicated!', description: 'Opening your copy…' });
      router.push(`/cubes/${data.slug ?? data.id}`);
    },
    onError: (err) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });

  // Duplicate detection
  const { data: duplicates } = trpc.cubes.getDuplicates.useQuery(
    { cubeId: (cube as any)?.id ?? cubeId },
    { enabled: !!(cube as any)?.id }
  );

  const toggleFavorite = trpc.cubes.toggleFavorite.useMutation({
    onMutate: () => setFavDelta((d) => (favData?.favorited ? d - 1 : d + 1)),
    onSuccess: () => {
      utils.cubes.isFavorited.invalidate({ id: cubeId });
      utils.cubes.getById.invalidate({ id: cubeId });
      setFavDelta(0);
    },
    onError: () => setFavDelta(0),
  });

  // ── Derived ────────────────────────────────────────────────────────────
  const isActualOwner = !!(cube as any)?.ownerId && (cube as any).ownerId === authSession?.user?.id;
  const isOwner = isActualOwner && !previewAsVisitor;
  const canEdit = isOwner && isEditMode;

  const allCards: any[] = cards ?? [];

  // Assign dialog: eligible cards and filtered cards
  const assignEligibleCards = useMemo(
    () =>
      allCards.filter((c: any) => {
        const ids: string[] = c.categoryIds ?? [];
        if (assignDialogCatId === '__uncategorized__') return ids.length === 0;
        if (!assignDialogCatId) return false;
        return !ids.includes(assignDialogCatId!);
      }),
    [allCards, assignDialogCatId]
  );
  const assignFilteredCards = useMemo(
    () => applyFilters(assignEligibleCards, assignFilters),
    [assignEligibleCards, assignFilters]
  );

  // ── Loading / not found ────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="container py-8">
        <Skeleton className="mb-4 h-12 w-3/4" />
        <Skeleton className="mb-8 h-6 w-1/2" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          {[...Array(8)].map((_, i) => (
            <Skeleton key={i} className="aspect-[5/7]" />
          ))}
        </div>
      </div>
    );
  }

  if (!cube) {
    return (
      <div className="container py-8">
        <Card>
          <CardContent className="py-8 text-center">
            <p className="text-muted-foreground">Cube not found</p>
            <Button onClick={() => router.push('/cubes')} className="mt-4">
              Back to Cubes
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ── Cards tab: per-card actions ────────────────────────────────────────
  // Helper: "Move to tab" action — only shown in edit mode
  const addToListAction = (card: any, sourceTab: TabValue): CardAction | null => {
    if (!canEdit) return null;
    return {
      icon: <List className="mr-1 h-3.5 w-3.5" />,
      label: 'Move to tab',
      onClick: () => {
        // Default selection: Cards (Mainboard) unless we're already on the cards tab
        setAddToListTarget(sourceTab === 'cards' ? '__builtin__:maybeboard' : '__builtin__:cards');
        setAddToListDialog({ card, sourceTab });
      },
      variant: 'secondary',
    };
  };

  const cardsTabActions = (card: any): CardAction[] => {
    const actions: CardAction[] = [];
    // "Find Replacement" is available to everyone (owners + visitors)
    actions.push({
      icon: <RefreshCw className="mr-1 h-3.5 w-3.5" />,
      label: 'Find Replacement',
      onClick: () => setReplaceTarget(card),
      variant: 'secondary',
    });
    if (canEdit) {
      const listAction = addToListAction(card, 'cards');
      if (listAction) actions.push(listAction);
      actions.push({
        icon: <GalleryHorizontal className="mr-1 h-3.5 w-3.5" />,
        label: 'Change version',
        onClick: () =>
          setVersionTarget({ id: card.id, name: card.name, scryfallId: card.scryfallId }),
        variant: 'secondary',
      });
      actions.push({
        icon: <X className="mr-1 h-3.5 w-3.5" />,
        label: 'Remove',
        onClick: () => setRemoveTarget({ id: card.id, name: card.name }),
        variant: 'destructive',
      });
    }
    return actions;
  };

  // ── Maybeboard tab: per-card actions ────────────────────────────────────
  const maybeboardActions = (card: any): CardAction[] => {
    const actions: CardAction[] = [];
    if (canEdit) {
      const listAction = addToListAction(card, 'maybeboard');
      if (listAction) actions.push(listAction);
    }
    return actions;
  };

  // ── Mass actions ─────────────────────────────────────────────────────────
  // Shared "move to tab" mass action — opens the bulk move dialog
  const bulkMoveAction: MassAction = {
    icon: <List className="h-3.5 w-3.5" />,
    label: 'Move to tab',
    onClick: (cards) => {
      setBulkMoveTarget('__builtin__:maybeboard');
      setBulkActionDialog({ type: 'move', cards });
    },
    variant: 'outline',
  };

  // Cards tab mass actions
  const cardsMassActions: MassAction[] = canEdit
    ? [
        bulkMoveAction,
        {
          icon: <Tag className="h-3.5 w-3.5" />,
          label: 'Set category',
          onClick: (cards) => {
            setBulkCategoryId('');
            setBulkActionDialog({ type: 'category', cards });
          },
          variant: 'outline',
        },
        {
          icon: <Trash2 className="h-3.5 w-3.5" />,
          label: 'Remove',
          onClick: (cards) => {
            bulkRemoveCards.mutate({ cubeId, cardIds: cards.map((c) => c.id) });
          },
          variant: 'destructive',
          confirm: 'Remove {n} card(s) from the cube?',
        },
      ]
    : [];

  // Maybeboard tab mass actions
  const maybeboardMassActions: MassAction[] = canEdit
    ? [
        {
          icon: <List className="h-3.5 w-3.5" />,
          label: 'Add to list',
          onClick: (cards) => {
            setBulkMoveTarget(cubeLists?.[0]?.id ?? '');
            setBulkActionDialog({ type: 'move', cards });
          },
          variant: 'outline',
        },
        {
          icon: <Trash2 className="h-3.5 w-3.5" />,
          label: 'Remove',
          onClick: (cards) => {
            bulkRemoveFromMaybeboard.mutate({
              cubeId,
              scryfallIds: cards.map((c) => c.scryfallId),
            });
          },
          variant: 'destructive',
          confirm: 'Remove {n} card(s) from the maybeboard?',
        },
      ]
    : [];

  // List tab mass actions factory (needs the list id)
  const listMassActions = (listId: string): MassAction[] =>
    canEdit
      ? [
          {
            icon: <Trash2 className="h-3.5 w-3.5" />,
            label: 'Remove from list',
            onClick: (cards) => {
              bulkRemoveCardsFromList.mutate({
                listId,
                scryfallIds: cards.map((c) => c.scryfallId),
              });
            },
            variant: 'destructive',
            confirm: 'Remove {n} card(s) from this list?',
          },
        ]
      : [];

  // ── Tokens tab: per-card actions ─────────────────────────────────────────
  const tokensActions = (card: any): CardAction[] => {
    if (!canEdit) return [];
    const actions: CardAction[] = [
      {
        icon: <Trash2 className="mr-1 h-3.5 w-3.5" />,
        label: 'Remove',
        onClick: () => removeToken.mutate({ cubeId, scryfallId: card.scryfallId }),
        disabled: removeToken.isLoading,
        variant: 'destructive',
      },
    ];
    const listAction = addToListAction(card, 'tokens');
    if (listAction) actions.push(listAction);
    return actions;
  };

  // ── Cards tab: category management panel ──────────────────────────────
  const categoryManagementPanel = canEdit ? (
    <div className="mb-4">
      <Button
        variant="outline"
        size="sm"
        onClick={() => setShowCategoryPanel((p) => !p)}
        className="mb-3 gap-1.5"
      >
        <Settings2 className="h-4 w-4" />
        Manage Categories
        {(categories?.length ?? 0) > 0 && (
          <Badge className="ml-0.5 border border-foreground/20 bg-foreground/15 px-1.5 text-[10px] text-foreground">
            {categories!.length}
          </Badge>
        )}
      </Button>

      {showCategoryPanel && (
        <Card className="border-dashed">
          <CardHeader className="pb-3 pt-4">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Tag className="h-4 w-4" />
              Manage Categories
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {(categories ?? []).length === 0 && (
              <p className="text-xs text-muted-foreground">No categories yet. Create one below.</p>
            )}
            {(categories ?? []).map((cat: any) => (
              <div key={cat.id} className="flex items-center gap-2">
                {editingCategoryId === cat.id ? (
                  <>
                    <Input
                      className="h-7 flex-1 text-sm"
                      value={editingCategoryName}
                      onChange={(e) => setEditingCategoryName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter')
                          updateCategory.mutate({ id: cat.id, name: editingCategoryName.trim() });
                        if (e.key === 'Escape') setEditingCategoryId(null);
                      }}
                      autoFocus
                    />
                    <Button
                      size="sm"
                      className="h-7 text-xs"
                      disabled={updateCategory.isLoading}
                      onClick={() =>
                        updateCategory.mutate({ id: cat.id, name: editingCategoryName.trim() })
                      }
                    >
                      Save
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 text-xs"
                      onClick={() => setEditingCategoryId(null)}
                    >
                      Cancel
                    </Button>
                  </>
                ) : (
                  <>
                    <span className="flex-1 text-sm font-medium">{cat.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {cat._count?.cards ?? 0} cards
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 gap-1 text-xs"
                      onClick={() => {
                        setAssignDialogCatId(cat.id);
                        setAssignSelectedIds(new Set());
                        setAssignFilters(emptyFilters());
                      }}
                    >
                      <Tag className="h-3.5 w-3.5" />
                      Assign cards
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0"
                      onClick={() => {
                        setEditingDescCategoryId(cat.id);
                        setEditingDescContent(cat.description ?? '');
                      }}
                    >
                      <AlignLeft className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0"
                      onClick={() => {
                        setEditingCategoryId(cat.id);
                        setEditingCategoryName(cat.name);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                      disabled={deleteCategory.isLoading}
                      onClick={() => {
                        if (
                          confirm(
                            `Delete category "${cat.name}"? Cards will be moved to Uncategorized.`
                          )
                        )
                          deleteCategory.mutate({ id: cat.id });
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </>
                )}
              </div>
            ))}
            {/* Description editor */}
            {editingDescCategoryId && (
              <div className="space-y-2 border-t pt-2">
                <p className="text-xs font-medium text-muted-foreground">
                  Edit description for "
                  {(categories ?? []).find((c: any) => c.id === editingDescCategoryId)?.name}"
                </p>
                <MarkdownEditor
                  value={editingDescContent}
                  onChange={setEditingDescContent}
                  height={140}
                  preview="live"
                />
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    disabled={updateCategory.isLoading}
                    onClick={() =>
                      updateCategory.mutate(
                        {
                          id: editingDescCategoryId,
                          description: editingDescContent.trim() || undefined,
                        },
                        { onSuccess: () => setEditingDescCategoryId(null) }
                      )
                    }
                  >
                    Save
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditingDescCategoryId(null)}>
                    Cancel
                  </Button>
                </div>
              </div>
            )}
            {/* Create new category */}
            <div className="flex items-center gap-2 border-t pt-1">
              <Input
                className="h-7 flex-1 text-sm"
                placeholder="New category name…"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newCategoryName.trim())
                    createCategory.mutate({
                      cubeId: (cube as any).id,
                      name: newCategoryName.trim(),
                      position: categories?.length ?? 0,
                    });
                }}
              />
              <Button
                size="sm"
                className="h-7 text-xs"
                disabled={!newCategoryName.trim() || createCategory.isLoading}
                onClick={() =>
                  createCategory.mutate({
                    cubeId: (cube as any).id,
                    name: newCategoryName.trim(),
                    position: categories?.length ?? 0,
                  })
                }
              >
                <Plus className="mr-1 h-3.5 w-3.5" />
                Add
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  ) : null;

  return (
    <div className="container py-8">
      {/* Two-column layout: main content + referrals sidebar */}
      <div className="flex items-start gap-8">
        {/* ── Main content column ───────────────────────────────────────── */}
        <div className="min-w-0 flex-1">
          {/* Visitor-preview banner */}
          {isActualOwner && previewAsVisitor && (
            <div className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
              <span className="flex items-center gap-2">
                <Eye className="h-4 w-4 shrink-0" />
                Previewing as a visitor — owner controls are hidden.
              </span>
              <Button
                size="sm"
                variant="outline"
                className="h-7 border-amber-400 text-xs text-amber-800 hover:bg-amber-100"
                onClick={() => setPreviewAsVisitor(false)}
              >
                Exit preview
              </Button>
            </div>
          )}
          {/* Edit mode banner */}
          {isEditMode && isOwner && (
            <div className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-blue-300 bg-blue-50 px-4 py-2.5 text-sm text-blue-800">
              <span className="flex items-center gap-2">
                <Edit className="h-4 w-4 shrink-0" />
                Edit mode — card controls and management actions are visible.
              </span>
              <Button
                size="sm"
                variant="outline"
                className="h-7 border-blue-400 text-xs text-blue-800 hover:bg-blue-100"
                onClick={() => setIsEditMode(false)}
              >
                Done editing
              </Button>
            </div>
          )}

          {/* Header */}
          <div className="mb-8">
            {/* Title + owner row */}
            <div className="mb-3">
              <div className="flex items-start justify-between gap-3">
                <h1 className="mb-1.5 text-3xl font-bold leading-tight">{(cube as any).name}</h1>
                {isActualOwner && !previewAsVisitor && (
                  <div className="flex shrink-0 items-center gap-2 pt-1">
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5 text-muted-foreground"
                      title="Preview as a visitor"
                      onClick={() => setPreviewAsVisitor(true)}
                    >
                      <Eye className="h-4 w-4" />
                      Preview
                    </Button>
                    <Button
                      size="sm"
                      variant={isEditMode ? 'default' : 'outline'}
                      className="gap-1.5"
                      onClick={() => setIsEditMode((v) => !v)}
                    >
                      <Edit className="h-4 w-4" />
                      {isEditMode ? 'Editing' : 'Edit'}
                    </Button>
                    {isEditMode && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="outline" size="sm" className="gap-1">
                            More
                            <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-52">
                          <DropdownMenuItem onSelect={() => router.push(`/cubes/${cubeId}/edit`)}>
                            Edit cube details
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onSelect={() => {
                              const name = prompt(
                                'Name for your copy:',
                                `Copy of ${(cube as any).name}`
                              );
                              if (name)
                                forkCubeMutation.mutate({
                                  sourceId: cubeId,
                                  name,
                                  forkType: 'clone',
                                });
                            }}
                          >
                            Duplicate (Clone)
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={() => {
                              const name = prompt(
                                'Name for your fork:',
                                `Fork of ${(cube as any).name}`
                              );
                              if (name)
                                forkCubeMutation.mutate({
                                  sourceId: cubeId,
                                  name,
                                  forkType: 'fork',
                                });
                            }}
                          >
                            Fork (linked copy)
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          {(cube as any).archivedAt ? (
                            <DropdownMenuItem
                              onSelect={() => {
                                if (confirm('Restore this cube?'))
                                  restoreCube.mutate({ id: (cube as any).id });
                              }}
                            >
                              Restore from Archive
                            </DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem
                              className="text-amber-600"
                              onSelect={() => {
                                if (
                                  confirm(
                                    'Archive this cube? It will be hidden from public listings but not deleted.'
                                  )
                                )
                                  archiveCube.mutate({ id: (cube as any).id });
                              }}
                            >
                              Archive Cube
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-destructive"
                            onSelect={() => {
                              if (confirm('Delete this cube? This cannot be undone.'))
                                deleteCube.mutate({ id: (cube as any).id ?? cubeId });
                            }}
                          >
                            Delete Cube
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                )}
              </div>
              {(cube as any).owner && (
                <div className="flex items-center gap-2">
                  <UserAvatar user={(cube as any).owner} size="sm" linkToProfile />
                  <Link
                    href={`/profile/${(cube as any).owner.slug ?? (cube as any).owner.id}`}
                    className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {(cube as any).owner.name ?? 'Unknown'}
                  </Link>
                </div>
              )}
              {(cube as any).description && (
                <MarkdownContent
                  value={(cube as any).description ?? ''}
                  className="mt-2 text-sm text-cr-foreground-secondary"
                />
              )}
            </div>

            {/* Action bar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              {/* Left: social actions */}
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={toggleFavorite.isLoading}
                  onClick={() => toggleFavorite.mutate({ id: cubeId })}
                  title={favData?.favorited ? 'Remove from favorites' : 'Add to favorites'}
                  className="gap-1.5"
                >
                  <Heart
                    className={`h-4 w-4 transition-colors ${favData?.favorited ? 'fill-red-500 text-red-500' : ''}`}
                  />
                  <span className="tabular-nums">
                    {((cube as any)?._count?.favorites ?? 0) + favDelta}
                  </span>
                </Button>
                <SharePopover
                  url={typeof window !== 'undefined' ? window.location.href : ''}
                  title={(cube as any).name}
                />
              </div>

              {/* Right: context-sensitive actions */}
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => setShowPurchaseModal(true)}
                >
                  <ShoppingCart className="h-4 w-4" />
                  Purchase
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => setShowCompareModal(true)}
                >
                  <GitCompare className="h-4 w-4" />
                  Compare
                </Button>

                {/* Non-owner: copy + optional report */}
                {!isActualOwner && (
                  <div className="flex items-center gap-2">
                    {(cube as any).visibility !== 'PRIVATE' && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="outline" size="sm" className="gap-1">
                            Copy
                            <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onSelect={() => {
                              const name = prompt(
                                'Name for your copy:',
                                `Copy of ${(cube as any).name}`
                              );
                              if (name)
                                forkCubeMutation.mutate({
                                  sourceId: cubeId,
                                  name,
                                  forkType: 'clone',
                                });
                            }}
                          >
                            Clone (exact copy)
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={() => {
                              const name = prompt(
                                'Name for your fork:',
                                `Fork of ${(cube as any).name}`
                              );
                              if (name)
                                forkCubeMutation.mutate({
                                  sourceId: cubeId,
                                  name,
                                  forkType: 'fork',
                                });
                            }}
                          >
                            Fork (linked copy)
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                    {authSession?.user && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="gap-1.5 text-muted-foreground hover:text-destructive"
                        title="Report this cube"
                        onClick={() => setShowReportModal(true)}
                      >
                        <Flag className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge>{(cube as any).format}</Badge>
              <Badge variant="outline">{(cube as any).powerLevel}</Badge>
              <Badge variant="outline">{(cube as any).size} cards</Badge>
              <Badge variant={(cube as any).visibility === 'PUBLIC' ? 'default' : 'secondary'}>
                {(cube as any).visibility === 'PUBLIC'
                  ? 'Public'
                  : (cube as any).visibility === 'UNLISTED'
                    ? 'Unlisted'
                    : 'Private'}
              </Badge>
              {/* Status badge */}
              {(cube as any).status && (
                <Badge variant="outline" className="capitalize">
                  {(cube as any).status === 'WORK_IN_PROGRESS'
                    ? '🔧 WIP'
                    : (cube as any).status === 'TESTING'
                      ? '🧪 Testing'
                      : (cube as any).status === 'STABLE'
                        ? '✅ Stable'
                        : '🗄️ Retired'}
                </Badge>
              )}
              {/* Complexity badge */}
              {(cube as any).complexity && (cube as any).complexity !== 'MEDIUM' && (
                <Badge variant="outline" className="capitalize">
                  {(cube as any).complexity === 'LOW'
                    ? '🟢 Low complexity'
                    : (cube as any).complexity === 'HIGH'
                      ? '🔴 High complexity'
                      : '⚫ Expert'}
                </Badge>
              )}
              {/* Archive badge */}
              {(cube as any).archivedAt && <Badge variant="destructive">Archived</Badge>}
              {/* Forked from badge */}
              {(cube as any).forkedFromId && (
                <Badge variant="outline" className="text-xs">
                  🍴 {(cube as any).forkType === 'fork' ? 'Forked' : 'Cloned'}
                </Badge>
              )}
              {/* Password protected */}
              {(cube as any).passwordHash && (
                <Badge variant="outline" className="text-xs">
                  🔒 Password protected
                </Badge>
              )}
              {/* Last updated */}
              {(cube as any).updatedAt && (
                <span className="ml-1 self-center text-xs text-muted-foreground">
                  Updated{' '}
                  {new Date((cube as any).updatedAt).toLocaleDateString(undefined, {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              )}
            </div>
            {/* Duplicate detection warning */}
            {isOwner && duplicates && duplicates.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                <span className="font-medium">⚠️ Duplicate cards detected:</span>
                {duplicates.map((d: any) => (
                  <Badge key={d.name} variant="outline" className="border-amber-400 text-amber-700">
                    {d.name} ×{d.count}
                  </Badge>
                ))}
              </div>
            )}
            {/* House rules banner — visible to everyone if set */}
            {(cube as any).houseRules && (
              <div className="mt-3 rounded-md border bg-muted/40 px-4 py-3 text-sm">
                <p className="mb-1 font-semibold">📜 House Rules</p>
                <p className="whitespace-pre-wrap text-muted-foreground">
                  {(cube as any).houseRules}
                </p>
              </div>
            )}
          </div>

          {/* ── Navigation bar ─────────────────────────────────────────── */}
          <div className="mb-0 space-y-2 border-b pb-0">
            {/* Row 1: content tabs */}
            <div className="flex items-center gap-2">
              <Tabs value={activeTab} onValueChange={(v) => setTab(v as TabValue)}>
                <TabsList className="h-auto flex-wrap gap-px">
                  <TabsTrigger value="cards">Cards</TabsTrigger>
                  <TabsTrigger value="maybeboard">Maybeboard</TabsTrigger>
                  <TabsTrigger value="tokens">Tokens</TabsTrigger>
                  {(cubeLists ?? []).map((list: any) => (
                    <TabsTrigger key={list.id} value={`list-${list.id}`} className="gap-1.5">
                      {canEdit ? (
                        <span
                          role="button"
                          tabIndex={0}
                          title={
                            list.visibility === 'PRIVATE'
                              ? 'Private — click to make public'
                              : 'Public — click to make private'
                          }
                          className="transition-colors hover:text-foreground"
                          onClick={(e) => {
                            e.stopPropagation();
                            updateList.mutate({
                              id: list.id,
                              visibility: list.visibility === 'PRIVATE' ? 'PUBLIC' : 'PRIVATE',
                            });
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.stopPropagation();
                              updateList.mutate({
                                id: list.id,
                                visibility: list.visibility === 'PRIVATE' ? 'PUBLIC' : 'PRIVATE',
                              });
                            }
                          }}
                        >
                          {list.visibility === 'PRIVATE' ? (
                            <Lock className="h-3 w-3 text-amber-500" />
                          ) : (
                            <Globe className="h-3 w-3 text-muted-foreground" />
                          )}
                        </span>
                      ) : list.visibility === 'PRIVATE' ? (
                        <Lock className="h-3 w-3 text-amber-500" />
                      ) : (
                        <Globe className="h-3 w-3 text-muted-foreground" />
                      )}
                      {list.name}
                    </TabsTrigger>
                  ))}
                  {/* Owner in edit mode: New List button */}
                  {canEdit && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 px-2 text-muted-foreground hover:text-foreground"
                      onClick={() => setShowCreateList((v) => !v)}
                      title="Create new list"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </TabsList>
              </Tabs>
            </div>

            {/* Row 2: view/page links */}
            <div className="flex flex-wrap items-center gap-1 pb-2">
              {/* Tab-based views */}
              <Button
                variant={activeTab === 'drafts' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setTab('drafts')}
                className="h-7 gap-1.5 px-2.5 text-xs"
              >
                <Play className="h-3.5 w-3.5" />
                Drafts
              </Button>
              <Button
                variant={activeTab === 'decks' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setTab('decks')}
                className="h-7 gap-1.5 px-2.5 text-xs"
              >
                <Users className="h-3.5 w-3.5" />
                Decks
              </Button>
              {isActualOwner && !previewAsVisitor && (
                <Button
                  variant={activeTab === 'analytics' ? 'default' : 'ghost'}
                  size="sm"
                  className="h-7 gap-1.5 px-2.5 text-xs"
                  onClick={() => setTab('analytics')}
                >
                  <BarChart2 className="h-3.5 w-3.5" />
                  Analytics
                </Button>
              )}

              {/* Separator */}
              <div className="mx-1 h-4 w-px bg-border" />

              {/* Sub-page navigation */}
              <Button variant="ghost" size="sm" asChild className="h-7 gap-1.5 px-2.5 text-xs">
                <Link href={`/cubes/${cubeId}/games`}>🎮 Games</Link>
              </Button>
              <Button variant="ghost" size="sm" asChild className="h-7 gap-1.5 px-2.5 text-xs">
                <Link href={`/cubes/${cubeId}/changelog`}>Changelog</Link>
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-7 gap-1 px-2.5 text-xs">
                    More <ChevronDown className="h-3 w-3 opacity-60" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-56">
                  <DropdownMenuItem asChild>
                    <Link href={`/cubes/${cubeId}/draft-analytics`}>Draft Analytics</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href={`/cubes/${cubeId}/card-performance`}>Card Performance</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href={`/cubes/${cubeId}/archetype-heatmap`}>Archetype Heatmap</Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href={`/cubes/${cubeId}/versions`}>Version History & Snapshots</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href={`/cubes/${cubeId}/buy-missing`}>Buy Missing Cards</Link>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {/* ── Create list inline form ─────────────────────────────────── */}
          {canEdit && showCreateList && (
            <div className="mt-3 flex flex-wrap items-end gap-3 rounded-lg border bg-muted/30 p-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="new-list-name" className="text-xs">
                  List name
                </Label>
                <Input
                  id="new-list-name"
                  className="h-8 w-52 text-sm"
                  placeholder="e.g. Watchlist, Sideboard ideas…"
                  value={newListName}
                  onChange={(e) => setNewListName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && newListName.trim()) {
                      createList.mutate({
                        cubeId,
                        name: newListName.trim(),
                        visibility: newListVisibility,
                      });
                    }
                    if (e.key === 'Escape') setShowCreateList(false);
                  }}
                  autoFocus
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label className="text-xs">Visibility</Label>
                <div className="flex h-8 overflow-hidden rounded-md border">
                  {(['PUBLIC', 'PRIVATE'] as const).map((v) => (
                    <button
                      key={v}
                      onClick={() => setNewListVisibility(v)}
                      className={`flex items-center gap-1 px-3 text-xs font-medium transition-colors ${
                        newListVisibility === v
                          ? 'bg-primary text-primary-foreground'
                          : 'hover:bg-muted'
                      }`}
                    >
                      {v === 'PUBLIC' ? (
                        <Globe className="h-3 w-3" />
                      ) : (
                        <Lock className="h-3 w-3" />
                      )}
                      {v === 'PUBLIC' ? 'Public' : 'Private'}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  className="h-8 text-xs"
                  disabled={!newListName.trim() || createList.isLoading}
                  onClick={() =>
                    createList.mutate({
                      cubeId,
                      name: newListName.trim(),
                      visibility: newListVisibility,
                    })
                  }
                >
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  {createList.isLoading ? 'Creating…' : 'Create'}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-8 text-xs"
                  onClick={() => setShowCreateList(false)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}

          {/* Card board tab content */}
          <Tabs value={activeTab} onValueChange={(v) => setTab(v as TabValue)}>
            <TabsList className="hidden" />

            {/* ── Cards tab ──────────────────────────────────────────────── */}
            <TabsContent value="cards" className="mt-6">
              <CubeCardBoard
                label="Cards"
                cards={allCards}
                isOwner={isOwner}
                categories={isOwner || (categories?.length ?? 0) > 0 ? categories : undefined}
                cardActions={canEdit ? cardsTabActions : () => []}
                massActions={cardsMassActions}
                categoryActions={categoryManagementPanel}
                headerAction={
                  canEdit ? (
                    <Button onClick={() => router.push(`/cubes/${cubeId}/cards/add`)}>
                      <Plus className="mr-2 h-4 w-4" />
                      Add Cards
                    </Button>
                  ) : undefined
                }
                headerExtras={
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5"
                      disabled={allCards.length === 0}
                      onClick={() => setShowDeckReplacer(true)}
                    >
                      <RefreshCw className="h-4 w-4" />
                      Find replacements
                    </Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-1.5"
                          disabled={allCards.length === 0}
                        >
                          <Download className="h-4 w-4" />
                          Export
                          <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={() => {
                            const rows = [
                              [
                                'Name',
                                'Mana Cost',
                                'Type',
                                'Color',
                                'Rarity',
                                'Set',
                                'Collector #',
                              ],
                            ];
                            for (const c of allCards) {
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
                            const csv = rows
                              .map((r) =>
                                r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')
                              )
                              .join('\n');
                            const blob = new Blob([csv], { type: 'text/csv' });
                            const a = document.createElement('a');
                            a.href = URL.createObjectURL(blob);
                            a.download = `${(cube as any).name ?? 'cube'}.csv`;
                            a.click();
                          }}
                        >
                          Download as CSV
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => {
                            const text = allCards.map((c: any) => c.name).join('\n');
                            const blob = new Blob([text], { type: 'text/plain' });
                            const a = document.createElement('a');
                            a.href = URL.createObjectURL(blob);
                            a.download = `${(cube as any).name ?? 'cube'}.txt`;
                            a.click();
                          }}
                        >
                          Card names (.txt)
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => {
                            const lines = allCards.map((c: any) => `1 ${c.name}`).join('\n');
                            const blob = new Blob([lines], { type: 'text/plain' });
                            const a = document.createElement('a');
                            a.href = URL.createObjectURL(blob);
                            a.download = `${(cube as any).name ?? 'cube'}-mtgo.txt`;
                            a.click();
                          }}
                        >
                          MTGO format
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                    {allCards.length > 0 && (
                      <TcgPlayerCubeButton cards={allCards} cubeName={(cube as any).name} />
                    )}
                  </>
                }
                emptyMessage="No cards in this cube yet."
                emptyAction={
                  canEdit ? (
                    <Button onClick={() => router.push(`/cubes/${cubeId}/cards/add`)}>
                      <Plus className="mr-2 h-4 w-4" />
                      Add Your First Card
                    </Button>
                  ) : undefined
                }
              />

              {/* ── Assign cards to category dialog ─────────────────────── */}
              {(() => {
                const assignCat =
                  assignDialogCatId === '__uncategorized__'
                    ? { id: '__uncategorized__', name: 'Uncategorized' }
                    : (categories ?? []).find((c: any) => c.id === assignDialogCatId);
                const toggleAssignCard = (id: string) =>
                  setAssignSelectedIds((prev) => {
                    const next = new Set(prev);
                    next.has(id) ? next.delete(id) : next.add(id);
                    return next;
                  });
                const selectAll = () =>
                  setAssignSelectedIds(new Set(assignFilteredCards.map((c: any) => c.id)));
                const clearSel = () => setAssignSelectedIds(new Set());
                return (
                  <Dialog
                    open={!!assignDialogCatId}
                    onOpenChange={(open) => {
                      if (!open) setAssignDialogCatId(null);
                    }}
                  >
                    <DialogContent className="flex max-h-[90vh] max-w-2xl flex-col gap-0 p-0">
                      <DialogHeader className="shrink-0 px-6 pb-3 pt-6">
                        <DialogTitle className="flex items-center gap-2">
                          <Tag className="h-4 w-4" />
                          Add cards to "{assignCat?.name}"
                        </DialogTitle>
                        <DialogDescription>Select cards to add to this category.</DialogDescription>
                      </DialogHeader>
                      <div className="shrink-0 border-b px-6 pb-3 pt-4">
                        <CubeCardFilter
                          filters={assignFilters}
                          onChange={(f) => {
                            setAssignFilters(f);
                            setAssignSelectedIds(new Set());
                          }}
                          filteredCount={assignFilteredCards.length}
                          totalCount={assignEligibleCards.length}
                          selectionSlot={
                            <div className="flex gap-2">
                              <button
                                className="underline-offset-2 hover:text-foreground hover:underline"
                                onClick={selectAll}
                              >
                                Select all visible
                              </button>
                              {assignSelectedIds.size > 0 && (
                                <button
                                  className="underline-offset-2 hover:text-foreground hover:underline"
                                  onClick={clearSel}
                                >
                                  Clear ({assignSelectedIds.size})
                                </button>
                              )}
                            </div>
                          }
                        />
                      </div>
                      <div className="flex-1 overflow-y-auto px-6 py-4">
                        {assignFilteredCards.length === 0 ? (
                          <p className="py-8 text-center text-sm text-muted-foreground">
                            No cards match these filters.
                          </p>
                        ) : (
                          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
                            {assignFilteredCards.map((card: any) => {
                              const sel = assignSelectedIds.has(card.id);
                              return (
                                <div
                                  key={card.id}
                                  id={`card-${card.scryfallId}`}
                                  className={`relative cursor-pointer select-none scroll-mt-24 rounded-lg transition-all ${sel ? 'ring-2 ring-primary ring-offset-1' : 'hover:opacity-90'}`}
                                  onClick={() => toggleAssignCard(card.id)}
                                >
                                  <MTGCard
                                    name={card.name}
                                    imageUrl={card.imageUrl || undefined}
                                    manaCost={card.manaCost || undefined}
                                    type={card.type || undefined}
                                    colors={card.colors}
                                    rarity={card.rarity || undefined}
                                    showDetails={false}
                                    showHoverPreview={false}
                                  />
                                  {sel && (
                                    <div className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                      <Check className="h-3 w-3" />
                                    </div>
                                  )}
                                  <p className="mt-0.5 line-clamp-1 px-0.5 text-center text-[10px] font-medium leading-tight">
                                    {card.name}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                      {(() => {
                        const isUncatSource = assignDialogCatId === '__uncategorized__';
                        const effectiveCatId = isUncatSource
                          ? assignTargetCatId
                          : assignDialogCatId;
                        return (
                          <div className="flex shrink-0 items-center justify-between gap-3 border-t px-6 py-4">
                            {isUncatSource && (
                              <Select
                                value={assignTargetCatId ?? ''}
                                onValueChange={setAssignTargetCatId}
                              >
                                <SelectTrigger className="h-8 w-52 text-xs">
                                  <SelectValue placeholder="Add to category…" />
                                </SelectTrigger>
                                <SelectContent>
                                  {(categories ?? []).map((cat: any) => (
                                    <SelectItem key={cat.id} value={cat.id}>
                                      {cat.name}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            )}
                            <div className="ml-auto flex gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setAssignDialogCatId(null)}
                              >
                                Cancel
                              </Button>
                              <Button
                                size="sm"
                                disabled={
                                  assignSelectedIds.size === 0 ||
                                  bulkUpdateCardCategory.isLoading ||
                                  !effectiveCatId
                                }
                                onClick={() => {
                                  if (!effectiveCatId) return;
                                  bulkUpdateCardCategory.mutate({
                                    cubeId: (cube as any).id,
                                    cardIds: [...assignSelectedIds],
                                    categoryId: effectiveCatId,
                                    additive: true,
                                  });
                                }}
                              >
                                {bulkUpdateCardCategory.isLoading
                                  ? 'Saving…'
                                  : `Add ${assignSelectedIds.size > 0 ? assignSelectedIds.size + ' ' : ''}card${assignSelectedIds.size !== 1 ? 's' : ''}`}
                              </Button>
                            </div>
                          </div>
                        );
                      })()}
                    </DialogContent>
                  </Dialog>
                );
              })()}

              {/* Remove card dialog */}
              <Dialog
                open={!!removeTarget}
                onOpenChange={(open) => {
                  if (!open) setRemoveTarget(null);
                }}
              >
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Remove "{removeTarget?.name}"?</DialogTitle>
                    <DialogDescription>
                      Choose how to remove this card. Drafts that included it will be affected.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-3 py-2">
                    <div className="rounded-lg border p-3 text-sm">
                      <p className="mb-1 font-medium">Keep draft history</p>
                      <p className="mb-3 text-xs text-muted-foreground">
                        The card is removed from the cube. Any drafts that included it will show it
                        as
                        <span className="font-semibold text-amber-600"> removed from cube</span>.
                      </p>
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full"
                        disabled={removeCard.isLoading || removeCardAndHistory.isLoading}
                        onClick={() => removeTarget && removeCard.mutate({ id: removeTarget.id })}
                      >
                        {removeCard.isLoading ? 'Removing…' : 'Remove from cube'}
                      </Button>
                    </div>
                    <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm">
                      <p className="mb-1 font-medium text-destructive">Delete from all history</p>
                      <p className="mb-3 text-xs text-muted-foreground">
                        Permanently erases the card from all past draft packs. This cannot be
                        undone.
                      </p>
                      <Button
                        variant="destructive"
                        size="sm"
                        className="w-full"
                        disabled={removeCard.isLoading || removeCardAndHistory.isLoading}
                        onClick={() =>
                          removeTarget && removeCardAndHistory.mutate({ id: removeTarget.id })
                        }
                      >
                        {removeCardAndHistory.isLoading
                          ? 'Deleting…'
                          : 'Delete from cube + all drafts'}
                      </Button>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="ghost" size="sm" onClick={() => setRemoveTarget(null)}>
                      Cancel
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              {/* Card version picker */}
              {versionTarget && (
                <CardVersionPicker
                  cubeCardId={versionTarget.id}
                  cardName={versionTarget.name}
                  currentScryfallId={versionTarget.scryfallId}
                  open={!!versionTarget}
                  onOpenChange={(open) => {
                    if (!open) setVersionTarget(null);
                  }}
                  onSwapped={() => utils.cubes.getCards.invalidate({ id: cubeId })}
                />
              )}
            </TabsContent>

            {/* ── Maybeboard tab ─────────────────────────────────────────── */}
            <TabsContent value="maybeboard" className="mt-6">
              <CubeCardBoard
                label="Maybeboard"
                cards={maybeboard ?? []}
                isOwner={isOwner}
                cardActions={maybeboardActions}
                massActions={maybeboardMassActions}
                headerAction={
                  canEdit ? (
                    <Button onClick={() => router.push(`/cubes/${cubeSlug}/maybeboard/add`)}>
                      <Plus className="mr-2 h-4 w-4" />
                      Add Cards
                    </Button>
                  ) : undefined
                }
                emptyMessage="No cards in the maybeboard."
                emptyAction={
                  canEdit ? (
                    <Button onClick={() => router.push(`/cubes/${cubeSlug}/maybeboard/add`)}>
                      <Plus className="mr-2 h-4 w-4" />
                      Add Cards
                    </Button>
                  ) : undefined
                }
              />
            </TabsContent>

            {/* ── Tokens tab ─────────────────────────────────────────────── */}
            <TabsContent value="tokens" className="mt-6">
              <CubeCardBoard
                label="Tokens"
                cards={tokens ?? []}
                isOwner={isOwner}
                cardActions={tokensActions}
                headerAction={
                  canEdit ? (
                    <Button onClick={() => router.push(`/cubes/${cubeId}/tokens/add`)}>
                      <Plus className="mr-2 h-4 w-4" />
                      Add Tokens
                    </Button>
                  ) : undefined
                }
                emptyMessage={
                  canEdit
                    ? 'No tokens yet. Add tokens created by cards in your cube.'
                    : 'No tokens have been added for this cube yet.'
                }
                emptyAction={
                  canEdit ? (
                    <Button onClick={() => router.push(`/cubes/${cubeId}/tokens/add`)}>
                      <Plus className="mr-2 h-4 w-4" />
                      Add Tokens
                    </Button>
                  ) : undefined
                }
              />
            </TabsContent>

            {/* ── Drafts tab ─────────────────────────────────────────────── */}
            <TabsContent value="drafts" className="mt-6">
              <DraftsTab cubeId={cubeId} />
            </TabsContent>

            {/* ── Analytics tab ─────────────────────────────────────────── */}
            <TabsContent value="analytics" className="mt-6">
              <CubeAnalytics cubeId={cubeId} />
            </TabsContent>

            {/* ── Decks tab ──────────────────────────────────────────────── */}
            <TabsContent value="decks" className="mt-6">
              <DecksTab cubeId={cubeId} />
            </TabsContent>

            {/* ── Dynamic list tabs ──────────────────────────────────────── */}
            {(cubeLists ?? []).map((list: any) => (
              <TabsContent key={list.id} value={`list-${list.id}`} className="mt-6">
                <CubeCardBoard
                  label={
                    (
                      <span className="flex items-center gap-2">
                        {list.visibility === 'PRIVATE' ? (
                          <Lock className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <Globe className="h-4 w-4 text-muted-foreground" />
                        )}
                        {list.name}
                      </span>
                    ) as any
                  }
                  cards={activeListId === list.id ? (activeListCards ?? []) : []}
                  isOwner={isOwner}
                  cardActions={
                    canEdit
                      ? (card: any) => [
                          {
                            icon: <Trash2 className="mr-1 h-3.5 w-3.5" />,
                            label: 'Remove',
                            onClick: () =>
                              removeCardFromList.mutate({
                                listId: list.id,
                                scryfallId: card.scryfallId,
                              }),
                            disabled: removeCardFromList.isLoading,
                            variant: 'destructive' as const,
                          },
                        ]
                      : () => []
                  }
                  massActions={listMassActions(list.id)}
                  headerAction={
                    canEdit ? (
                      <Button onClick={() => router.push(`/cubes/${cubeId}/lists/${list.id}/add`)}>
                        <Plus className="mr-2 h-4 w-4" />
                        Add Cards
                      </Button>
                    ) : undefined
                  }
                  headerExtras={
                    canEdit ? (
                      <div className="flex items-center gap-1.5">
                        {/* Rename / toggle visibility */}
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-1"
                          onClick={() =>
                            setEditingList({
                              id: list.id,
                              name: list.name,
                              visibility: list.visibility as 'PUBLIC' | 'PRIVATE',
                            })
                          }
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-1 text-destructive hover:text-destructive"
                          disabled={deleteList.isLoading}
                          onClick={() => {
                            if (confirm(`Delete list "${list.name}"? This cannot be undone.`))
                              deleteList.mutate({ id: list.id });
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete list
                        </Button>
                      </div>
                    ) : undefined
                  }
                  emptyMessage={
                    canEdit ? 'No cards in this list yet. Add some!' : 'No cards in this list yet.'
                  }
                  emptyAction={
                    canEdit ? (
                      <Button onClick={() => router.push(`/cubes/${cubeId}/lists/${list.id}/add`)}>
                        <Plus className="mr-2 h-4 w-4" />
                        Add Cards
                      </Button>
                    ) : undefined
                  }
                />
              </TabsContent>
            ))}
          </Tabs>

          {/* ── Edit list dialog ────────────────────────────────────────── */}
          <Dialog
            open={!!editingList}
            onOpenChange={(open) => {
              if (!open) setEditingList(null);
            }}
          >
            <DialogContent className="sm:max-w-sm">
              <DialogHeader>
                <DialogTitle>Edit List</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-2">
                <div className="space-y-1.5">
                  <Label htmlFor="edit-list-name">Name</Label>
                  <Input
                    id="edit-list-name"
                    value={editingList?.name ?? ''}
                    onChange={(e) =>
                      setEditingList((prev) => (prev ? { ...prev, name: e.target.value } : prev))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && editingList?.name.trim())
                        updateList.mutate({
                          id: editingList.id,
                          name: editingList.name.trim(),
                          visibility: editingList.visibility,
                        });
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Visibility</Label>
                  <div className="flex h-9 overflow-hidden rounded-md border">
                    {(['PUBLIC', 'PRIVATE'] as const).map((v) => (
                      <button
                        key={v}
                        onClick={() =>
                          setEditingList((prev) => (prev ? { ...prev, visibility: v } : prev))
                        }
                        className={`flex flex-1 items-center justify-center gap-1.5 text-sm font-medium transition-colors ${
                          editingList?.visibility === v
                            ? 'bg-primary text-primary-foreground'
                            : 'hover:bg-muted'
                        }`}
                      >
                        {v === 'PUBLIC' ? (
                          <Globe className="h-3.5 w-3.5" />
                        ) : (
                          <Lock className="h-3.5 w-3.5" />
                        )}
                        {v === 'PUBLIC' ? 'Public' : 'Private'}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {editingList?.visibility === 'PRIVATE'
                      ? 'Only you can see this list.'
                      : 'Anyone viewing this cube can see this list.'}
                  </p>
                </div>
              </div>
              <DialogFooter>
                <Button variant="ghost" size="sm" onClick={() => setEditingList(null)}>
                  Cancel
                </Button>
                <Button
                  size="sm"
                  disabled={!editingList?.name.trim() || updateList.isLoading}
                  onClick={() => {
                    if (!editingList) return;
                    updateList.mutate({
                      id: editingList.id,
                      name: editingList.name.trim(),
                      visibility: editingList.visibility,
                    });
                  }}
                >
                  {updateList.isLoading ? 'Saving…' : 'Save'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* ── Move to tab dialog ──────────────────────────────────────── */}
          {(() => {
            const sourceTab = addToListDialog?.sourceTab;
            const card = addToListDialog?.card;
            const isBuiltin = addToListTarget.startsWith('__builtin__:');
            const isBusy =
              moveToMaybeboard.isLoading ||
              moveToMainboard.isLoading ||
              addCardToList.isLoading ||
              addToken.isLoading;

            function handleMove() {
              if (!card || !addToListTarget) return;
              if (addToListTarget === '__builtin__:maybeboard') {
                moveToMaybeboard.mutate(
                  { cubeId, scryfallId: card.scryfallId },
                  {
                    onSuccess: () => {
                      setAddToListDialog(null);
                      setAddToListTarget('');
                    },
                  }
                );
              } else if (addToListTarget === '__builtin__:cards') {
                moveToMainboard.mutate(
                  { cubeId, scryfallId: card.scryfallId },
                  {
                    onSuccess: () => {
                      setAddToListDialog(null);
                      setAddToListTarget('');
                    },
                  }
                );
              } else if (addToListTarget === '__builtin__:tokens') {
                addToken.mutate({ cubeId, scryfallId: card.scryfallId });
              } else {
                addCardToList.mutate({
                  listId: addToListTarget,
                  cubeId,
                  scryfallId: card.scryfallId,
                });
              }
            }

            return (
              <Dialog
                open={!!addToListDialog}
                onOpenChange={(open) => {
                  if (!open) {
                    setAddToListDialog(null);
                    setAddToListTarget('');
                  }
                }}
              >
                <DialogContent className="sm:max-w-sm">
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                      <List className="h-4 w-4" />
                      Move "{card?.name}"
                    </DialogTitle>
                    <DialogDescription>Choose where to move this card.</DialogDescription>
                  </DialogHeader>
                  <div className="py-2">
                    <Select value={addToListTarget} onValueChange={setAddToListTarget}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select destination…" />
                      </SelectTrigger>
                      <SelectContent>
                        {/* Built-in tabs — show all three, exclude the source */}
                        {sourceTab !== 'cards' && (
                          <SelectItem value="__builtin__:cards">
                            <span className="flex items-center gap-1.5">
                              <ArrowUpFromLine className="h-3 w-3 text-muted-foreground" />
                              Cards (Mainboard)
                            </span>
                          </SelectItem>
                        )}
                        {sourceTab !== 'maybeboard' && (
                          <SelectItem value="__builtin__:maybeboard">
                            <span className="flex items-center gap-1.5">
                              <ArrowDownToLine className="h-3 w-3 text-muted-foreground" />
                              Maybeboard
                            </span>
                          </SelectItem>
                        )}
                        {sourceTab !== 'tokens' && (
                          <SelectItem value="__builtin__:tokens">
                            <span className="flex items-center gap-1.5">
                              <Plus className="h-3 w-3 text-muted-foreground" />
                              Tokens
                            </span>
                          </SelectItem>
                        )}
                        {/* Custom list tabs */}
                        {(cubeLists ?? []).map((l: any) => (
                          <SelectItem key={l.id} value={l.id}>
                            <span className="flex items-center gap-1.5">
                              {l.visibility === 'PRIVATE' ? (
                                <Lock className="h-3 w-3 text-muted-foreground" />
                              ) : (
                                <Globe className="h-3 w-3 text-muted-foreground" />
                              )}
                              {l.name}
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <DialogFooter>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setAddToListDialog(null);
                        setAddToListTarget('');
                      }}
                    >
                      Cancel
                    </Button>
                    <Button size="sm" disabled={!addToListTarget || isBusy} onClick={handleMove}>
                      {isBusy ? 'Moving…' : isBuiltin ? 'Move' : 'Add to list'}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            );
          })()}

          {/* ── Bulk move to tab dialog ──────────────────────────────────── */}
          {bulkActionDialog?.type === 'move' &&
            (() => {
              const cards = bulkActionDialog.cards;
              const n = cards.length;
              const isBuiltin = bulkMoveTarget.startsWith('__builtin__:');
              const isBusy =
                bulkMoveToMaybeboard.isLoading ||
                bulkMoveToMainboard.isLoading ||
                bulkAddCardsToList.isLoading ||
                bulkAddTokens.isLoading;

              function handleBulkMove() {
                if (!bulkMoveTarget) return;
                if (bulkMoveTarget === '__builtin__:maybeboard') {
                  bulkMoveToMaybeboard.mutate(
                    { cubeId, cardIds: cards.map((c: any) => c.id).filter(Boolean) },
                    {
                      onSuccess: () => {
                        setBulkActionDialog(null);
                        setBulkMoveTarget('');
                      },
                    }
                  );
                } else if (bulkMoveTarget === '__builtin__:cards') {
                  bulkMoveToMainboard.mutate(
                    { cubeId, scryfallIds: cards.map((c: any) => c.scryfallId) },
                    {
                      onSuccess: () => {
                        setBulkActionDialog(null);
                        setBulkMoveTarget('');
                      },
                    }
                  );
                } else if (bulkMoveTarget === '__builtin__:tokens') {
                  bulkAddTokens.mutate({
                    cubeId,
                    scryfallIds: cards.map((c: any) => c.scryfallId),
                  });
                } else {
                  bulkAddCardsToList.mutate({
                    listId: bulkMoveTarget,
                    cubeId,
                    scryfallIds: cards.map((c: any) => c.scryfallId),
                  });
                }
              }

              return (
                <Dialog
                  open
                  onOpenChange={(open) => {
                    if (!open) {
                      setBulkActionDialog(null);
                      setBulkMoveTarget('');
                    }
                  }}
                >
                  <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                      <DialogTitle className="flex items-center gap-2">
                        <List className="h-4 w-4" />
                        Move {n} card{n !== 1 ? 's' : ''}
                      </DialogTitle>
                      <DialogDescription>
                        Choose where to move the selected cards.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="py-2">
                      <Select value={bulkMoveTarget} onValueChange={setBulkMoveTarget}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select destination…" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__builtin__:cards">
                            <span className="flex items-center gap-1.5">
                              <ArrowUpFromLine className="h-3 w-3 text-muted-foreground" />
                              Cards (Mainboard)
                            </span>
                          </SelectItem>
                          <SelectItem value="__builtin__:maybeboard">
                            <span className="flex items-center gap-1.5">
                              <ArrowDownToLine className="h-3 w-3 text-muted-foreground" />
                              Maybeboard
                            </span>
                          </SelectItem>
                          <SelectItem value="__builtin__:tokens">
                            <span className="flex items-center gap-1.5">
                              <Plus className="h-3 w-3 text-muted-foreground" />
                              Tokens
                            </span>
                          </SelectItem>
                          {(cubeLists ?? []).map((l: any) => (
                            <SelectItem key={l.id} value={l.id}>
                              <span className="flex items-center gap-1.5">
                                {l.visibility === 'PRIVATE' ? (
                                  <Lock className="h-3 w-3 text-muted-foreground" />
                                ) : (
                                  <Globe className="h-3 w-3 text-muted-foreground" />
                                )}
                                {l.name}
                              </span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <DialogFooter>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setBulkActionDialog(null);
                          setBulkMoveTarget('');
                        }}
                      >
                        Cancel
                      </Button>
                      <Button
                        size="sm"
                        disabled={!bulkMoveTarget || isBusy}
                        onClick={handleBulkMove}
                      >
                        {isBusy ? 'Moving…' : isBuiltin ? `Move ${n}` : `Add ${n} to list`}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              );
            })()}

          {/* ── Bulk set category dialog ─────────────────────────────────── */}
          {bulkActionDialog?.type === 'category' &&
            (() => {
              const cards = bulkActionDialog.cards;
              const n = cards.length;
              const isBusy = bulkUpdateCardCategory.isLoading;
              return (
                <Dialog
                  open
                  onOpenChange={(open) => {
                    if (!open) {
                      setBulkActionDialog(null);
                      setBulkCategoryId('');
                    }
                  }}
                >
                  <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                      <DialogTitle className="flex items-center gap-2">
                        <Tag className="h-4 w-4" />
                        Assign category to {n} card{n !== 1 ? 's' : ''}
                      </DialogTitle>
                      <DialogDescription>
                        Pick a category to add to the selected cards.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="py-2">
                      <Select value={bulkCategoryId} onValueChange={setBulkCategoryId}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select category…" />
                        </SelectTrigger>
                        <SelectContent>
                          {(categories ?? []).map((cat: any) => (
                            <SelectItem key={cat.id} value={cat.id}>
                              {cat.name}
                            </SelectItem>
                          ))}
                          <SelectItem value="__remove__">
                            <span className="text-destructive">Remove all categories</span>
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <DialogFooter>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setBulkActionDialog(null);
                          setBulkCategoryId('');
                        }}
                      >
                        Cancel
                      </Button>
                      <Button
                        size="sm"
                        disabled={!bulkCategoryId || isBusy}
                        variant={bulkCategoryId === '__remove__' ? 'destructive' : 'default'}
                        onClick={() => {
                          bulkUpdateCardCategory.mutate({
                            cubeId,
                            cardIds: cards.map((c: any) => c.id),
                            categoryId: bulkCategoryId === '__remove__' ? null : bulkCategoryId,
                            additive: true,
                          });
                        }}
                      >
                        {isBusy
                          ? 'Saving…'
                          : bulkCategoryId === '__remove__'
                            ? 'Remove categories'
                            : `Assign to ${n} card${n !== 1 ? 's' : ''}`}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              );
            })()}

          {/* ── Card Replacer modal ─────────────────────────────────────────── */}
          {replaceTarget && (
            <CardReplacer
              cubeId={cubeId}
              cubeCardId={replaceTarget.id}
              card={replaceTarget}
              open={!!replaceTarget}
              onClose={() => setReplaceTarget(null)}
              isOwner={isOwner}
              cubeLists={(cubeLists ?? []).map((l: any) => ({
                id: l.id,
                name: l.name,
                visibility: l.visibility,
              }))}
              existingCardScryfallIds={new Set((allCards as any[]).map((c) => c.scryfallId))}
              onReplaceApplied={() => {
                utils.cubes.getCards.invalidate({ id: cubeId });
                utils.cubes.getById.invalidate({ id: cubeId });
                setReplaceTarget(null);
              }}
            />
          )}

          {showDeckReplacer && (
            <DeckReplacer
              cubeId={cubeId}
              deckName={(cube as any).name}
              open={showDeckReplacer}
              onClose={() => setShowDeckReplacer(false)}
              isOwner={isOwner}
              onReplacementApplied={() => {
                utils.cubes.getCards.invalidate({ id: cubeId });
                utils.cubes.getById.invalidate({ id: cubeId });
              }}
            />
          )}

          {/* Cube page footer ad slot */}
          <AdSlot
            slotKey="cube_page_footer"
            className="mt-8"
            adClassName="overflow-hidden rounded-lg"
          />
        </div>
        {/* end main content column */}

        {/* ── Right sidebar — referrals panel ──────────────────────────── */}
        <aside className="hidden w-72 shrink-0 lg:block">
          <div className="sticky top-24 space-y-4 pt-0">
            <CubeReferralsPanel cubeId={cubeId} />
            <CubeSimilarityPanel cubeId={cubeId} />
          </div>
        </aside>
      </div>
      {/* end two-column flex */}

      <CompareCubeModal
        open={showCompareModal}
        onClose={() => setShowCompareModal(false)}
        currentCubeId={(cube as any)?.id ?? cubeId}
      />

      <CubePurchaseModal
        open={showPurchaseModal}
        onOpenChange={setShowPurchaseModal}
        cubeId={(cube as any)?.id ?? cubeId}
        cubeName={(cube as any)?.name ?? ''}
      />

      <ReportCubeModal
        open={showReportModal}
        onOpenChange={setShowReportModal}
        cubeId={(cube as any)?.id ?? cubeId}
        cubeName={(cube as any)?.name ?? ''}
      />
    </div>
  );
}
