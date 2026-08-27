'use client';

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert } from '@/components/ui/alert';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Star,
  StarOff,
  BookOpen,
  Pin,
  PinOff,
  Users,
  Shield,
  UserCog,
  Search,
  BarChart2,
  Eye,
  MousePointer,
  Clock,
  TrendingUp,
  Globe,
  Monitor,
  Smartphone,
  List,
  Sparkles,
  Plus,
  FolderOpen,
  Lock,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  FlaskConical,
  ExternalLink,
  Zap,
  Repeat2,
  Link2,
  HelpCircle,
  Package,
  Bug,
  AlertCircle,
  CheckCheck,
  XCircle,
  Loader,
  Mail,
  MessageSquare,
  Lightbulb,
  Send,
  MessageCircle,
  Layers,
  MoreVertical,
  Ban,
  EyeOff,
  Flag,
  MessageSquareOff,
  LayoutGrid,
  Cuboid,
  AlertTriangle,
  UserCheck,
  NotebookPen,
  GitCompare,
  RadioTower,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { TooltipProvider } from '@/components/ui/tooltip';

// ── small helpers ─────────────────────────────────────────────────────────────

function cubeHref(cube: { slug?: string | null; id: string }) {
  return `/cubes/${cube.slug ?? cube.id}`;
}

// ── Cubes tab ─────────────────────────────────────────────────────────────────

function CubesTab() {
  const [query, setQuery] = useState('');
  const utils = trpc.useUtils();

  const { data: featuredCubes = [], isLoading: loadingFeatured } =
    trpc.admin.getFeaturedCubes.useQuery();

  const { data: searchResults = [], isFetching: searching } = trpc.admin.searchCubesAdmin.useQuery(
    { query },
    { enabled: query.trim().length > 1 }
  );

  const featureCube = trpc.admin.featureCube.useMutation({
    onSuccess: () => utils.admin.getFeaturedCubes.invalidate(),
  });

  return (
    <div className="space-y-6">
      {/* Search to feature */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Search className="h-4 w-4" /> Feature a cube
          </CardTitle>
          <CardDescription>Search for a public cube and pin it to the homepage.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input
            placeholder="Search cube name…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query.trim().length > 1 && (
            <div className="divide-y rounded-md border">
              {searching && <div className="p-3 text-sm text-muted-foreground">Searching…</div>}
              {!searching && searchResults.length === 0 && (
                <div className="p-3 text-sm text-muted-foreground">No cubes found.</div>
              )}
              {searchResults.map((cube) => (
                <div key={cube.id} className="flex items-center gap-3 p-3">
                  {cube.coverImage ? (
                    <div className="relative h-10 w-10 flex-shrink-0 overflow-hidden rounded bg-muted">
                      <Image
                        src={cube.coverImage}
                        alt=""
                        fill
                        className="object-cover"
                        sizes="40px"
                      />
                    </div>
                  ) : (
                    <div className="h-10 w-10 flex-shrink-0 rounded bg-muted" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-1 text-sm font-medium">{cube.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {cube.format} · {cube.powerLevel} · by {cube.owner?.name ?? 'Unknown'}
                    </p>
                  </div>
                  {cube.featured ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-destructive/30 text-destructive"
                      onClick={() => featureCube.mutate({ id: cube.id, featured: false })}
                      disabled={featureCube.isLoading}
                    >
                      <StarOff className="mr-1 h-3.5 w-3.5" /> Unfeature
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      onClick={() => featureCube.mutate({ id: cube.id, featured: true })}
                      disabled={featureCube.isLoading}
                    >
                      <Star className="mr-1 h-3.5 w-3.5" /> Feature
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Currently featured */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Star className="h-4 w-4 fill-primary text-primary" /> Currently featured
            <Badge variant="secondary" className="ml-1">
              {featuredCubes.length}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loadingFeatured ? (
            <div className="space-y-2">
              {[...Array(3)].map((_, i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))}
            </div>
          ) : featuredCubes.length === 0 ? (
            <p className="text-sm text-muted-foreground">No featured cubes yet.</p>
          ) : (
            <div className="divide-y">
              {featuredCubes.map((cube) => (
                <div key={cube.id} className="flex items-center gap-3 py-3">
                  {cube.coverImage ? (
                    <div className="relative h-10 w-10 flex-shrink-0 overflow-hidden rounded bg-muted">
                      <Image
                        src={cube.coverImage}
                        alt=""
                        fill
                        className="object-cover"
                        sizes="40px"
                      />
                    </div>
                  ) : (
                    <div className="h-10 w-10 flex-shrink-0 rounded bg-muted" />
                  )}
                  <div className="min-w-0 flex-1">
                    <Link
                      href={cubeHref(cube)}
                      className="line-clamp-1 text-sm font-medium hover:underline"
                    >
                      {cube.name}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {cube.format} · {cube.powerLevel} · {cube._count.cards} cards
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="shrink-0 text-destructive hover:text-destructive"
                    onClick={() => featureCube.mutate({ id: cube.id, featured: false })}
                    disabled={featureCube.isLoading}
                  >
                    <StarOff className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ── Articles tab ──────────────────────────────────────────────────────────────

function ArticlesTab() {
  const [strapiId, setStrapiId] = useState('');
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [summary, setSummary] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [formError, setFormError] = useState('');

  const utils = trpc.useUtils();

  const { data: pinned = [], isLoading: loadingPinned } = trpc.admin.getPinnedArticles.useQuery();

  const pinArticle = trpc.admin.pinArticle.useMutation({
    onSuccess: () => {
      utils.admin.getPinnedArticles.invalidate();
      setStrapiId('');
      setTitle('');
      setSlug('');
      setSummary('');
      setCoverImage('');
      setFormError('');
    },
    onError: (e) => setFormError(e.message),
  });

  const unpinArticle = trpc.admin.unpinArticle.useMutation({
    onSuccess: () => utils.admin.getPinnedArticles.invalidate(),
  });

  function handlePin() {
    if (!strapiId || !title || !slug) {
      setFormError('Strapi ID, title, and slug are required.');
      return;
    }
    setFormError('');
    pinArticle.mutate({
      strapiId,
      title,
      slug,
      summary: summary || undefined,
      coverImage: coverImage || undefined,
    });
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Pin className="h-4 w-4" /> Pin an article
          </CardTitle>
          <CardDescription>
            Enter the Strapi article details to pin it to the homepage.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {formError && (
            <Alert variant="destructive">
              <p className="text-sm">{formError}</p>
            </Alert>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Strapi ID *</label>
              <Input
                placeholder="e.g. 42"
                value={strapiId}
                onChange={(e) => setStrapiId(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Slug *</label>
              <Input
                placeholder="my-article-slug"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">Title *</label>
            <Input
              placeholder="Article title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">Summary</label>
            <Input
              placeholder="Short description"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">Cover image URL</label>
            <Input
              placeholder="https://…"
              value={coverImage}
              onChange={(e) => setCoverImage(e.target.value)}
            />
          </div>
          <Button onClick={handlePin} disabled={pinArticle.isLoading} size="sm">
            <Pin className="mr-1.5 h-3.5 w-3.5" />
            {pinArticle.isLoading ? 'Pinning…' : 'Pin article'}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <BookOpen className="h-4 w-4" /> Pinned articles
            <Badge variant="secondary" className="ml-1">
              {pinned.length}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loadingPinned ? (
            <div className="space-y-2">
              {[...Array(2)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : pinned.length === 0 ? (
            <p className="text-sm text-muted-foreground">No pinned articles yet.</p>
          ) : (
            <div className="divide-y">
              {pinned.map((a) => (
                <div key={a.id} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/learn/${a.slug}`}
                      className="line-clamp-1 text-sm font-medium hover:underline"
                    >
                      {a.title}
                    </Link>
                    {a.summary && (
                      <p className="line-clamp-1 text-xs text-muted-foreground">{a.summary}</p>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="shrink-0 text-destructive hover:text-destructive"
                    onClick={() => unpinArticle.mutate({ strapiId: a.strapiId })}
                    disabled={unpinArticle.isLoading}
                  >
                    <PinOff className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ── Users tab ─────────────────────────────────────────────────────────────────

// ── User moderation helpers ────────────────────────────────────────────────────

type UserRow = {
  id: string;
  name: string | null;
  email: string | null;
  role: string;
  createdAt: Date;
  image: string | null;
  bannedAt: Date | null;
  hiddenAt: Date | null;
  commentsHiddenAt: Date | null;
  abuseFlaggedAt: Date | null;
  abuseNotes: string | null;
  _count: {
    cubes: number;
    comments: number;
    bugReports: number;
    draftSessions: number;
    inspirationBoards: number;
  };
  abuseSignals?: Array<{ code: string; label: string; severity: 'low' | 'medium' | 'high' }>;
};

const SEVERITY_COLOR: Record<string, string> = {
  high: 'bg-red-100 text-red-700 border-red-200',
  medium: 'bg-amber-100 text-amber-700 border-amber-200',
  low: 'bg-blue-100 text-blue-600 border-blue-200',
};

function ModStatusBadges({ user }: { user: UserRow }) {
  return (
    <div className="flex flex-wrap gap-1">
      {user.bannedAt && (
        <span className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-100 px-1.5 py-0.5 text-[10px] font-medium text-red-700">
          <Ban className="h-2.5 w-2.5" /> Banned
        </span>
      )}
      {user.hiddenAt && (
        <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
          <EyeOff className="h-2.5 w-2.5" /> Hidden
        </span>
      )}
      {user.commentsHiddenAt && (
        <span className="inline-flex items-center gap-1 rounded border border-orange-200 bg-orange-100 px-1.5 py-0.5 text-[10px] font-medium text-orange-700">
          <MessageSquareOff className="h-2.5 w-2.5" /> Muted
        </span>
      )}
      {user.abuseFlaggedAt && !user.bannedAt && (
        <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">
          <Flag className="h-2.5 w-2.5" /> Flagged
        </span>
      )}
    </div>
  );
}

function UserActionsMenu({ user, onDone }: { user: UserRow; onDone: () => void }) {
  const utils = trpc.useUtils();
  const invalidate = () => {
    utils.admin.listUsers.invalidate();
    utils.admin.listFlaggedUsers.invalidate();
    onDone();
  };
  const mod = trpc.admin.modAction.useMutation({ onSuccess: invalidate });
  const setRole = trpc.admin.setUserRole.useMutation({ onSuccess: invalidate });

  const [notesOpen, setNotesOpen] = useState(false);
  const [notesVal, setNotesVal] = useState(user.abuseNotes ?? '');
  const [cubesOpen, setCubesOpen] = useState(false);
  const { data: userStats } = trpc.admin.getUserWithStats.useQuery(
    { userId: user.id },
    { enabled: cubesOpen }
  );

  function act(
    action: Parameters<typeof mod.mutate>[0]['action'],
    extra?: { cubeId?: string; notes?: string }
  ) {
    mod.mutate({ userId: user.id, action, ...extra });
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
            <MoreVertical className="h-3.5 w-3.5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel className="text-xs text-muted-foreground">
            Change role
          </DropdownMenuLabel>
          {(['USER', 'MODERATOR', 'ADMIN'] as const).map((role) => (
            <DropdownMenuItem
              key={role}
              disabled={user.role === role || setRole.isLoading}
              onSelect={() => setRole.mutate({ userId: user.id, role })}
              className="text-xs"
            >
              <UserCog className="mr-2 h-3.5 w-3.5" />
              {role} {user.role === role && '(current)'}
            </DropdownMenuItem>
          ))}

          <DropdownMenuLabel className="text-xs text-muted-foreground">
            Visibility
          </DropdownMenuLabel>
          {!user.hiddenAt ? (
            <DropdownMenuItem className="text-xs" onSelect={() => act('hide')}>
              <EyeOff className="mr-2 h-3.5 w-3.5" /> Hide profile
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem className="text-xs" onSelect={() => act('unhide')}>
              <Eye className="mr-2 h-3.5 w-3.5" /> Unhide profile
            </DropdownMenuItem>
          )}

          <DropdownMenuSeparator />
          <DropdownMenuLabel className="text-xs text-muted-foreground">Cubes</DropdownMenuLabel>
          <DropdownMenuItem
            className="text-xs"
            onSelect={() => {
              setCubesOpen(true);
            }}
          >
            <Cuboid className="mr-2 h-3.5 w-3.5" /> Hide a specific cube…
          </DropdownMenuItem>
          <DropdownMenuItem className="text-xs" onSelect={() => act('hide-all-cubes')}>
            <LayoutGrid className="mr-2 h-3.5 w-3.5" /> Hide all cubes
          </DropdownMenuItem>
          <DropdownMenuItem className="text-xs" onSelect={() => act('unhide-all-cubes')}>
            <Eye className="mr-2 h-3.5 w-3.5" /> Unhide all cubes
          </DropdownMenuItem>

          <DropdownMenuSeparator />
          <DropdownMenuLabel className="text-xs text-muted-foreground">Comments</DropdownMenuLabel>
          {!user.commentsHiddenAt ? (
            <DropdownMenuItem className="text-xs" onSelect={() => act('hide-comments')}>
              <MessageSquareOff className="mr-2 h-3.5 w-3.5" /> Mute comments
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem className="text-xs" onSelect={() => act('unhide-comments')}>
              <MessageSquare className="mr-2 h-3.5 w-3.5" /> Unmute comments
            </DropdownMenuItem>
          )}

          <DropdownMenuSeparator />
          <DropdownMenuLabel className="text-xs text-muted-foreground">
            Moderation
          </DropdownMenuLabel>
          {!user.abuseFlaggedAt ? (
            <DropdownMenuItem className="text-xs" onSelect={() => act('flag')}>
              <Flag className="mr-2 h-3.5 w-3.5" /> Flag for review
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem className="text-xs" onSelect={() => act('unflag')}>
              <Flag className="mr-2 h-3.5 w-3.5" /> Unflag
            </DropdownMenuItem>
          )}
          <DropdownMenuItem className="text-xs" onSelect={() => setNotesOpen(true)}>
            <NotebookPen className="mr-2 h-3.5 w-3.5" /> Edit notes…
          </DropdownMenuItem>

          <DropdownMenuSeparator />
          {!user.bannedAt ? (
            <DropdownMenuItem
              className="text-xs text-red-600 focus:text-red-600"
              onSelect={() => {
                if (confirm(`Ban ${user.name ?? user.email}? They will be unable to log in.`))
                  act('ban');
              }}
            >
              <Ban className="mr-2 h-3.5 w-3.5" /> Ban user
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem
              className="text-xs text-green-700 focus:text-green-700"
              onSelect={() => act('unban')}
            >
              <UserCheck className="mr-2 h-3.5 w-3.5" /> Unban user
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Notes dialog */}
      <Dialog open={notesOpen} onOpenChange={setNotesOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">Abuse notes — {user.name ?? user.email}</DialogTitle>
            <DialogDescription className="text-xs">
              Internal admin notes. Not visible to the user.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            rows={5}
            value={notesVal}
            onChange={(e) => setNotesVal(e.target.value)}
            placeholder="Notes about suspicious behaviour, actions taken, etc."
          />
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setNotesOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={() => {
                act('update-notes', { notes: notesVal });
                setNotesOpen(false);
              }}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Pick-a-cube dialog */}
      <Dialog open={cubesOpen} onOpenChange={setCubesOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">Hide a cube — {user.name ?? user.email}</DialogTitle>
            <DialogDescription className="text-xs">
              Select a cube to remove from public listings.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-72 divide-y overflow-y-auto rounded-md border">
            {!userStats && <p className="p-3 text-sm text-muted-foreground">Loading cubes…</p>}
            {userStats &&
              (userStats as any).cubes?.map((c: any) => (
                <div key={c.id} className="flex items-center justify-between gap-2 p-2">
                  <span className="truncate text-sm">{c.name}</span>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-6 flex-shrink-0 text-xs"
                    onClick={() => {
                      act('hide-cube', { cubeId: c.id });
                      setCubesOpen(false);
                    }}
                  >
                    Hide
                  </Button>
                </div>
              ))}
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setCubesOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function UserRow({ user, showSignals }: { user: UserRow; showSignals?: boolean }) {
  const utils = trpc.useUtils();
  const setRole = trpc.admin.setUserRole.useMutation({
    onSuccess: () => {
      utils.admin.listUsers.invalidate();
      utils.admin.listFlaggedUsers.invalidate();
    },
  });
  const ROLES = ['USER', 'MODERATOR', 'ADMIN'] as const;

  return (
    <div className={`flex items-start gap-3 p-3 ${user.bannedAt ? 'opacity-60' : ''}`}>
      {/* Avatar placeholder */}
      <div className="flex h-8 w-8 flex-shrink-0 select-none items-center justify-center rounded-full bg-muted text-xs font-bold text-muted-foreground">
        {((user.name ?? user.email ?? '?')[0] ?? '?').toUpperCase()}
      </div>

      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium">{user.name ?? '—'}</span>
          <ModStatusBadges user={user} />
        </div>
        <p className="text-xs text-muted-foreground">{user.email ?? 'no email'}</p>
        <div className="flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground">
          <span title="Cubes">
            <Cuboid className="mr-0.5 inline h-3 w-3" />
            {user._count.cubes}
          </span>
          <span title="Comments">
            <MessageSquare className="mr-0.5 inline h-3 w-3" />
            {user._count.comments}
          </span>
          <span title="Bug reports">
            <Bug className="mr-0.5 inline h-3 w-3" />
            {user._count.bugReports}
          </span>
          <span title="Joined" className="text-[10px]">
            Joined {new Date(user.createdAt).toLocaleDateString()}
          </span>
        </div>
        {showSignals && user.abuseSignals && user.abuseSignals.length > 0 && (
          <div className="flex flex-wrap gap-1 pt-1">
            {user.abuseSignals.map((sig) => (
              <span
                key={sig.code}
                className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium ${SEVERITY_COLOR[sig.severity]}`}
              >
                <AlertTriangle className="h-2.5 w-2.5" /> {sig.label}
              </span>
            ))}
          </div>
        )}
        {user.abuseNotes && (
          <p className="mt-0.5 line-clamp-1 text-[10px] italic text-muted-foreground">
            📝 {user.abuseNotes}
          </p>
        )}
      </div>

      <div className="flex flex-shrink-0 items-center gap-1">
        {ROLES.map((role) => (
          <Button
            key={role}
            size="sm"
            variant={user.role === role ? 'default' : 'outline'}
            className="h-6 px-2 py-0 text-xs"
            onClick={() => user.role !== role && setRole.mutate({ userId: user.id, role })}
            disabled={setRole.isLoading || user.role === role}
          >
            {role}
          </Button>
        ))}
        <UserActionsMenu user={user} onDone={() => {}} />
      </div>
    </div>
  );
}

// ── Users stat panels ─────────────────────────────────────────────────────────

function UsersOverviewPanels({ users }: { users: UserRow[] }) {
  const total = users.length;
  const banned = users.filter((u) => u.bannedAt).length;
  const flagged = users.filter((u) => u.abuseFlaggedAt).length;
  const recentDays = 7;
  const cutoff = new Date(Date.now() - recentDays * 86_400_000);
  const newUsers = users.filter((u) => new Date(u.createdAt) > cutoff).length;

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {[
        { label: 'Total users', value: total, icon: Users },
        { label: `New (${recentDays}d)`, value: newUsers, icon: UserCheck },
        { label: 'Flagged', value: flagged, icon: Flag },
        { label: 'Banned', value: banned, icon: Ban },
      ].map(({ label, value, icon: Icon }) => (
        <Card key={label}>
          <CardContent className="pb-3 pt-3">
            <div className="mb-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
              <Icon className="h-3.5 w-3.5" /> {label}
            </div>
            <div className="text-2xl font-bold">{value}</div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

// ── Main UsersTab ─────────────────────────────────────────────────────────────

function UsersTab() {
  const [query, setQuery] = useState('');
  const [userSubTab, setUserSubTab] = useState<'all' | 'flagged' | 'banned' | 'new'>('all');
  const { data: users = [], isFetching } = trpc.admin.listUsers.useQuery({
    query: query || undefined,
  });
  const { data: flaggedUsers = [], isFetching: isFetchingFlagged } =
    trpc.admin.listFlaggedUsers.useQuery();

  const recentCutoff = new Date(Date.now() - 7 * 86_400_000);

  const displayedUsers =
    userSubTab === 'all'
      ? users
      : userSubTab === 'flagged'
        ? (flaggedUsers as UserRow[]).filter((u) => !u.bannedAt)
        : userSubTab === 'banned'
          ? (flaggedUsers as UserRow[]).filter((u) => !!u.bannedAt)
          : users.filter((u) => new Date(u.createdAt) > recentCutoff);

  const isLoading =
    userSubTab === 'flagged' || userSubTab === 'banned' ? isFetchingFlagged : isFetching;

  return (
    <TooltipProvider>
      <div className="space-y-4">
        <UsersOverviewPanels users={users as UserRow[]} />

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <UserCog className="h-4 w-4" /> Manage users
            </CardTitle>
            <CardDescription>Search, categorise, and take action on users.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {/* Sub-tab selector */}
            <div className="flex flex-wrap gap-1">
              {(
                [
                  { id: 'all', label: 'All', icon: Users },
                  { id: 'flagged', label: 'Troublesome', icon: AlertTriangle },
                  { id: 'new', label: 'New (7d)', icon: UserCheck },
                  { id: 'banned', label: 'Banned', icon: Ban },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <Button
                  key={id}
                  size="sm"
                  variant={userSubTab === id ? 'default' : 'outline'}
                  className="h-7 gap-1 text-xs"
                  onClick={() => setUserSubTab(id)}
                >
                  <Icon className="h-3 w-3" /> {label}
                  {id === 'flagged' && flaggedUsers.filter((u) => !u.bannedAt).length > 0 && (
                    <span className="ml-1 rounded-full bg-amber-500 px-1.5 py-0 text-[9px] text-white">
                      {flaggedUsers.filter((u) => !u.bannedAt).length}
                    </span>
                  )}
                  {id === 'banned' && flaggedUsers.filter((u) => u.bannedAt).length > 0 && (
                    <span className="ml-1 rounded-full bg-red-500 px-1.5 py-0 text-[9px] text-white">
                      {flaggedUsers.filter((u) => u.bannedAt).length}
                    </span>
                  )}
                </Button>
              ))}
            </div>

            {/* Search — only on All tab */}
            {userSubTab === 'all' && (
              <Input
                placeholder="Search by name or email…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            )}

            {/* Troublesome tab explainer */}
            {userSubTab === 'flagged' && (
              <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
                <span>
                  Users are shown here when abuse-detection strategies flag their activity (high
                  cube/comment creation rate, new-account bursts, ghost accounts, etc.) or when you
                  manually flag them. These are signals — not violations. Review and take action or
                  dismiss as needed.
                </span>
              </div>
            )}

            {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}

            <div className="divide-y rounded-md border">
              {displayedUsers.map((user) => (
                <UserRow
                  key={user.id}
                  user={user as UserRow}
                  showSignals={userSubTab === 'flagged' || userSubTab === 'banned'}
                />
              ))}
              {!isLoading && displayedUsers.length === 0 && (
                <p className="p-3 text-sm text-muted-foreground">
                  {userSubTab === 'flagged'
                    ? 'No troublesome users detected. 🎉'
                    : 'No users found.'}
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </TooltipProvider>
  );
}

// ── Analytics tab ─────────────────────────────────────────────────────────────

const RANGE_OPTIONS = [
  { label: 'Last 7 days', value: '7' },
  { label: 'Last 30 days', value: '30' },
  { label: 'Last 90 days', value: '90' },
];

function StatPill({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: React.ElementType;
  label: string;
  value: React.ReactNode;
  sub?: string;
}) {
  return (
    <Card>
      <CardContent className="pb-4 pt-4">
        <div className="mb-1 flex items-center gap-2 text-xs text-muted-foreground">
          <Icon className="h-3.5 w-3.5" />
          {label}
        </div>
        <div className="text-2xl font-bold">{value}</div>
        {sub && <div className="mt-0.5 text-xs text-muted-foreground">{sub}</div>}
      </CardContent>
    </Card>
  );
}

function MetricList({ items }: { items: Array<{ x: string; y: number }> | undefined | null }) {
  if (!items || items.length === 0) {
    return <p className="py-2 text-sm text-muted-foreground">No data yet.</p>;
  }
  const max = Math.max(...items.map((i) => i.y), 1);
  return (
    <div className="space-y-2">
      {items.map((item) => (
        <div key={item.x} className="space-y-0.5">
          <div className="flex items-center justify-between text-sm">
            <span className="max-w-[70%] truncate text-muted-foreground">
              {item.x || '(direct)'}
            </span>
            <span className="font-medium tabular-nums">{item.y.toLocaleString()}</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${(item.y / max) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function PageviewsChart({
  data,
}: {
  data:
    | { pageviews: Array<{ x: string; y: number }>; sessions: Array<{ x: string; y: number }> }
    | null
    | undefined;
}) {
  if (!data || data.pageviews.length === 0) {
    return <p className="py-4 text-center text-sm text-muted-foreground">No pageview data yet.</p>;
  }
  const max = Math.max(...data.pageviews.map((d) => d.y), 1);
  return (
    <div className="space-y-1">
      <div className="flex h-24 items-end gap-0.5">
        {data.pageviews.map((point) => (
          <div
            key={point.x}
            className="flex-1 rounded-t bg-primary/80"
            style={{ height: `${Math.max((point.y / max) * 100, 2)}%` }}
            title={`${point.x}: ${point.y} views`}
          />
        ))}
      </div>
      <div className="flex justify-between text-[10px] text-muted-foreground">
        <span>{data.pageviews[0]?.x?.slice(0, 10)}</span>
        <span>{data.pageviews[data.pageviews.length - 1]?.x?.slice(0, 10)}</span>
      </div>
    </div>
  );
}

function AnalyticsTab() {
  const [days, setDays] = useState('30');
  const d = parseInt(days, 10);

  const { data: stats, isLoading: loadingStats } = trpc.analytics.getStats.useQuery({ days: d });
  const { data: pageviews, isLoading: loadingPv } = trpc.analytics.getPageviews.useQuery({
    days: d,
  });
  const { data: active } = trpc.analytics.getActiveVisitors.useQuery(undefined, {
    refetchInterval: 30_000,
  });
  const { data: pages } = trpc.analytics.getTopPages.useQuery({ days: d });
  const { data: referrers } = trpc.analytics.getReferrers.useQuery({ days: d });
  const { data: browsers } = trpc.analytics.getBrowsers.useQuery({ days: d });
  const { data: devices } = trpc.analytics.getDevices.useQuery({ days: d });
  const { data: os } = trpc.analytics.getOS.useQuery({ days: d });
  const { data: countries } = trpc.analytics.getCountries.useQuery({ days: d });

  const fmtTime = (s: number) => {
    if (!s) return '0s';
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return m > 0 ? `${m}m ${sec}s` : `${sec}s`;
  };

  return (
    <div className="space-y-6">
      {/* Range picker + live badge */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-full border border-green-200 bg-green-50 px-2.5 py-0.5 text-xs font-medium text-green-600">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-green-500" />
            </span>
            {active?.visitors ?? 0} online now
          </div>
        </div>
        <Select value={days} onValueChange={setDays}>
          <SelectTrigger className="h-8 w-[140px] text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {RANGE_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Headline stats */}
      {loadingStats ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-lg" />
          ))}
        </div>
      ) : stats ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <StatPill icon={Eye} label="Page Views" value={stats.pageviews.toLocaleString()} />
          <StatPill icon={Users} label="Visitors" value={stats.visitors.toLocaleString()} />
          <StatPill icon={MousePointer} label="Visits" value={stats.visits.toLocaleString()} />
          <StatPill
            icon={Clock}
            label="Avg. Duration"
            value={fmtTime(Math.round(stats.totaltime / Math.max(stats.visits, 1)))}
          />
        </div>
      ) : (
        <Card>
          <CardContent className="py-6 text-center text-sm text-muted-foreground">
            Umami is not configured. Set{' '}
            <code className="rounded bg-muted px-1 text-xs">UMAMI_API_URL</code> and related env
            vars.
          </CardContent>
        </Card>
      )}

      {/* Pageviews chart */}
      {stats && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              <TrendingUp className="h-4 w-4" /> Pageviews over time
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loadingPv ? <Skeleton className="h-24 w-full" /> : <PageviewsChart data={pageviews} />}
          </CardContent>
        </Card>
      )}

      {/* Two-column breakdown */}
      {stats && (
        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Top Pages</CardTitle>
            </CardHeader>
            <CardContent>
              <MetricList items={pages} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Referrers</CardTitle>
            </CardHeader>
            <CardContent>
              <MetricList items={referrers} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-sm font-medium">
                <Monitor className="h-3.5 w-3.5" /> Browsers
              </CardTitle>
            </CardHeader>
            <CardContent>
              <MetricList items={browsers} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-sm font-medium">
                <Smartphone className="h-3.5 w-3.5" /> Devices
              </CardTitle>
            </CardHeader>
            <CardContent>
              <MetricList items={devices} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Operating Systems</CardTitle>
            </CardHeader>
            <CardContent>
              <MetricList items={os} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-sm font-medium">
                <Globe className="h-3.5 w-3.5" /> Countries
              </CardTitle>
            </CardHeader>
            <CardContent>
              <MetricList items={countries} />
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function AdminPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (status === 'loading') return;
    if (!session) {
      router.push('/auth/signin');
      return;
    }
    if ((session.user as any).role !== 'ADMIN') router.push('/');
  }, [session, status, router]);

  if (status === 'loading' || !session || (session.user as any).role !== 'ADMIN') {
    return (
      <div className="container max-w-3xl space-y-4 py-8">
        {[...Array(3)].map((_, i) => (
          <Skeleton key={i} className="h-40 rounded-lg" />
        ))}
      </div>
    );
  }

  const tabParam = searchParams.get('tab') ?? 'analytics';
  const validTabs = [
    'analytics',
    'cubes',
    'articles',
    'users',
    'lists',
    'strategies',
    'bugs',
    'features',
    'email',
  ];
  const defaultTab = validTabs.includes(tabParam) ? tabParam : 'analytics';

  return (
    <div className="container max-w-5xl py-8">
      <div className="mb-8 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Shield className="h-7 w-7 text-primary" />
          <div>
            <h1 className="text-3xl font-bold">Admin</h1>
            <p className="text-sm text-muted-foreground">
              Manage featured content, users, analytics, lists, packages, and interactions.
            </p>
          </div>
        </div>
        <a
          href="http://localhost:6006"
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <Layers className="h-3.5 w-3.5" /> Storybook
        </a>
      </div>

      <Tabs defaultValue={defaultTab}>
        <TabsList className="mb-6 h-auto flex-wrap gap-1">
          <TabsTrigger value="analytics" className="gap-1.5">
            <BarChart2 className="h-3.5 w-3.5" /> Analytics
          </TabsTrigger>
          <TabsTrigger value="cubes" className="gap-1.5">
            <Star className="h-3.5 w-3.5" /> Featured Cubes
          </TabsTrigger>
          <TabsTrigger value="articles" className="gap-1.5">
            <BookOpen className="h-3.5 w-3.5" /> Featured Articles
          </TabsTrigger>
          <TabsTrigger value="users" className="gap-1.5">
            <Users className="h-3.5 w-3.5" /> Users
          </TabsTrigger>
          <TabsTrigger value="lists" className="gap-1.5">
            <List className="h-3.5 w-3.5" /> Lists
          </TabsTrigger>
          <TabsTrigger value="strategies" className="gap-1.5">
            <GitCompare className="h-3.5 w-3.5" /> Strategies
          </TabsTrigger>
          <TabsTrigger value="bugs" className="gap-1.5">
            <Bug className="h-3.5 w-3.5" /> Bug Reports
          </TabsTrigger>
          <TabsTrigger value="features" className="gap-1.5">
            <Lightbulb className="h-3.5 w-3.5" /> Feature Requests
          </TabsTrigger>
          <TabsTrigger value="email" className="gap-1.5">
            <Mail className="h-3.5 w-3.5" /> Email
          </TabsTrigger>
        </TabsList>

        <TabsContent value="analytics">
          <AnalyticsTab />
        </TabsContent>
        <TabsContent value="cubes">
          <CubesTab />
        </TabsContent>
        <TabsContent value="articles">
          <ArticlesTab />
        </TabsContent>
        <TabsContent value="users">
          <UsersTab />
        </TabsContent>
        <TabsContent value="lists">
          <ListsTab />
        </TabsContent>
        <TabsContent value="strategies">
          <StrategiesTab />
        </TabsContent>
        <TabsContent value="bugs">
          <BugsTab />
        </TabsContent>
        <TabsContent value="features">
          <FeatureRequestsTab />
        </TabsContent>
        <TabsContent value="email">
          <EmailTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ── Lists tab ─────────────────────────────────────────────────────────────────

const KNOWN_FOLDERS = [
  'all',
  'shared',
  'tribal',
  'format',
  'staples',
  'packages',
  'interactions',
  'custom',
];

function FolderPill({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-3 py-1.5 text-sm font-medium capitalize transition-colors
        ${active ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground hover:bg-muted'}`}
    >
      {label}
    </button>
  );
}

function VisibilityBadge({ visibility }: { visibility: string }) {
  if (visibility === 'PRIVATE')
    return (
      <Badge variant="outline" className="gap-1 text-xs">
        <Lock className="h-3 w-3" />
        Private
      </Badge>
    );
  if (visibility === 'UNLISTED')
    return (
      <Badge variant="outline" className="gap-1 text-xs">
        <Eye className="h-3 w-3" />
        Unlisted
      </Badge>
    );
  return (
    <Badge variant="outline" className="gap-1 text-xs">
      <Globe className="h-3 w-3" />
      Public
    </Badge>
  );
}

// ── Interaction helpers ───────────────────────────────────────────────────────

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

// ── Lists tab (browse only) ───────────────────────────────────────────────────

function ListsTab() {
  const [folder, setFolder] = useState('all');
  const [search, setSearch] = useState('');

  const { data, isLoading } = trpc.lists.browse.useQuery({
    folder: folder === 'all' ? undefined : folder,
    limit: 50,
  });

  const lists = data?.items ?? [];
  const filtered = search.trim()
    ? lists.filter((l: any) => l.name.toLowerCase().includes(search.toLowerCase()))
    : lists;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Curated and auto-generated card lists, packages, and interactions.
        </p>
        <Button asChild size="sm">
          <Link href="/lists/create">
            <Plus className="mr-2 h-4 w-4" />
            New List
          </Link>
        </Button>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {KNOWN_FOLDERS.map((f) => (
          <FolderPill key={f} label={f} active={folder === f} onClick={() => setFolder(f)} />
        ))}
      </div>
      <div className="relative mb-4 max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search lists & packages…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-36" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <List className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
            <h3 className="mb-2 text-lg font-semibold">No lists found</h3>
            <p className="mb-6 text-muted-foreground">
              {search
                ? 'No lists match your search.'
                : 'Create your first list or package to get started.'}
            </p>
            <Button asChild size="sm">
              <Link href="/lists/create">
                <Plus className="mr-2 h-4 w-4" />
                New List
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((list: any) => (
            <Link key={list.id} href={`/lists/${list.id}`}>
              <Card className="h-full cursor-pointer transition-colors hover:border-primary/60">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-base leading-snug">{list.name}</CardTitle>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {list.listType === 'package' && (
                        <Badge variant="secondary" className="gap-1 text-xs">
                          <Package className="h-3 w-3" />
                          Package
                        </Badge>
                      )}
                      {list.listType === 'interaction' && list.category && (
                        <CategoryBadge category={list.category} />
                      )}
                      <VisibilityBadge visibility={list.visibility} />
                    </div>
                  </div>
                  {list.description && (
                    <CardDescription className="line-clamp-2">{list.description}</CardDescription>
                  )}
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="flex items-center justify-between text-sm text-muted-foreground">
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1">
                        <FolderOpen className="h-3.5 w-3.5" />
                        {list.folder}
                      </span>
                      <span>{list._count.items} cards</span>
                    </div>
                    {list.source === 'generated' && (
                      <span className="flex items-center gap-1 text-xs">
                        <Sparkles className="h-3 w-3" />
                        Generated
                      </span>
                    )}
                  </div>
                  {list.owner && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      by {list.owner.name ?? 'Unknown'}
                    </p>
                  )}
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Strategies tab ────────────────────────────────────────────────────────────
// 4 sub-tabs, one per strategy type (draft, deck, cube, replacement).
// Within each type: one accordion/section per archetype family.
// Within each family: version cards + a compare panel when ≥ 2 versions exist.

const TYPE_LABELS: Record<string, { label: string; icon: React.ReactNode; description: string }> = {
  draft: {
    label: 'Draft',
    icon: <Sparkles className="h-3.5 w-3.5" />,
    description: 'AI pick order during a draft.',
  },
  deck: {
    label: 'Deck',
    icon: <LayoutGrid className="h-3.5 w-3.5" />,
    description: 'Build a deck from a drafted pool.',
  },
  cube: {
    label: 'Cube',
    icon: <Cuboid className="h-3.5 w-3.5" />,
    description: 'Select cards for a new cube.',
  },
  replacement: {
    label: 'Replacement',
    icon: <Repeat2 className="h-3.5 w-3.5" />,
    description: 'Suggest replacement cards in a cube.',
  },
};

// ── Full family panel ─────────────────────────────────────────────────────────

function StrategyFamilyPanel({
  family,
  versions,
  strategyType,
}: {
  family: string;
  versions: any[];
  strategyType: string;
}) {
  const utils = trpc.useUtils();

  const setDefault = trpc.admin.setStrategyDefault.useMutation({
    onSuccess: () => utils.admin.listAllStrategies.invalidate(),
  });
  const setEnabled = trpc.admin.setStrategyEnabled.useMutation({
    onSuccess: () => utils.admin.listAllStrategies.invalidate(),
  });

  const defaultVersion = versions.find((v: any) => v.isDefault);
  const hasMultiple = versions.length >= 2;

  return (
    <div className="rounded-lg border">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-2 border-b bg-muted/30 px-4 py-3">
        <RadioTower className="h-4 w-4 text-muted-foreground" />
        <span className="text-sm font-medium capitalize">{family.replace(/-/g, ' ')}</span>
        {defaultVersion && (
          <Badge className="ml-1 gap-1 border-primary/30 bg-primary/10 text-xs text-primary">
            <CheckCircle2 className="h-3 w-3" />
            default: {defaultVersion.version}
          </Badge>
        )}
        <Badge variant="secondary" className="ml-auto text-xs">
          {versions.length} version{versions.length !== 1 ? 's' : ''}
        </Badge>
      </div>

      {/* Version rows */}
      <div className="divide-y">
        {versions.map((v: any) => {
          const isDefault = !!v.isDefault;
          const isEnabled = v.isEnabled !== false; // default true if missing
          return (
            <div
              key={v.key}
              className={`flex items-center gap-3 px-4 py-3 transition-colors ${!isEnabled ? 'opacity-50' : ''} ${isDefault ? 'bg-primary/5' : ''}`}
            >
              {/* Status dot */}
              <div className="w-2 shrink-0">
                {isDefault && <div className="h-2 w-2 rounded-full bg-primary" title="Default" />}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium">{v.label}</span>
                  <Badge variant="outline" className="font-mono text-xs">
                    {v.version}
                  </Badge>
                  {isDefault && (
                    <Badge className="border-primary/30 bg-primary/10 text-xs text-primary">
                      Default
                    </Badge>
                  )}
                  {!isEnabled && (
                    <Badge variant="outline" className="text-xs text-muted-foreground">
                      Disabled
                    </Badge>
                  )}
                  <span className="text-xs text-muted-foreground">created {v.createdAt}</span>
                  {v.updatedAt !== v.createdAt && (
                    <span className="text-xs text-muted-foreground">· updated {v.updatedAt}</span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">{v.description}</p>
              </div>

              {/* Controls */}
              <div className="flex shrink-0 items-center gap-3">
                {/* Enabled toggle — can't disable the current default */}
                <div className="flex items-center gap-1.5">
                  <Switch
                    id={`enabled-${v.key}`}
                    checked={isEnabled}
                    disabled={isDefault || setEnabled.isLoading}
                    onCheckedChange={(checked: boolean) =>
                      setEnabled.mutate({ key: v.key, strategyType, family, isEnabled: checked })
                    }
                  />
                  <Label
                    htmlFor={`enabled-${v.key}`}
                    className="cursor-pointer text-xs text-muted-foreground"
                  >
                    {isEnabled ? 'Enabled' : 'Disabled'}
                  </Label>
                </div>
                {/* Set as default */}
                {!isDefault && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={setDefault.isLoading || !isEnabled}
                    onClick={() => setDefault.mutate({ key: v.key, strategyType, family })}
                    className="gap-1.5 text-xs"
                    title={!isEnabled ? 'Enable version first' : undefined}
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    Set default
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* A/B Test link — replacement strategies only */}
      {strategyType === 'replacement' && hasMultiple && (
        <div className="flex items-center gap-3 border-t bg-muted/10 px-4 py-3">
          <FlaskConical className="h-4 w-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">Visual A/B Test</p>
            <p className="text-xs text-muted-foreground">
              Pick a card and see each strategy version's output side-by-side — identical to the
              real user UI.
            </p>
          </div>
          <Link
            href={`/admin/strategies/${encodeURIComponent(strategyType)}/${encodeURIComponent(family)}/ab-test`}
          >
            <Button size="sm" variant="outline" className="shrink-0 gap-1.5 text-xs">
              <FlaskConical className="h-3 w-3" />
              Open
            </Button>
          </Link>
        </div>
      )}

      {/* Compare panel — only with ≥ 2 versions */}
      {hasMultiple && <StrategyComparePanel versions={versions} />}
    </div>
  );
}

// ── Meta-only compare accordion ───────────────────────────────────────────────

function StrategyComparePanel({ versions }: { versions: any[] }) {
  const [open, setOpen] = useState(false);
  const [selectedA, setSelectedA] = useState<string>(versions[0]?.key ?? '');
  const [selectedB, setSelectedB] = useState<string>(versions[1]?.key ?? versions[0]?.key ?? '');
  const vA = versions.find((v) => v.key === selectedA);
  const vB = versions.find((v) => v.key === selectedB);
  const canCompare = selectedA && selectedB && selectedA !== selectedB;

  return (
    <div className="border-t">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted/30 hover:text-foreground"
      >
        <GitCompare className="h-3.5 w-3.5" />
        Compare version descriptions
        {open ? (
          <ChevronUp className="ml-auto h-3.5 w-3.5" />
        ) : (
          <ChevronDown className="ml-auto h-3.5 w-3.5" />
        )}
      </button>
      {open && (
        <div className="space-y-3 border-t bg-muted/10 px-4 pb-4">
          <div className="grid grid-cols-1 gap-3 pt-3 sm:grid-cols-2">
            {[
              { label: 'Version A', val: selectedA, set: setSelectedA },
              { label: 'Version B', val: selectedB, set: setSelectedB },
            ].map((s) => (
              <div key={s.label} className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">{s.label}</label>
                <Select value={s.val} onValueChange={s.set}>
                  <SelectTrigger className="text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {versions.map((v: any) => (
                      <SelectItem key={v.key} value={v.key}>
                        {v.label}{' '}
                        <span className="ml-1 font-mono text-xs text-muted-foreground">
                          {v.version}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ))}
          </div>
          {canCompare && vA && vB && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                { v: vA, tag: 'A' },
                { v: vB, tag: 'B' },
              ].map(({ v, tag }) => (
                <div key={v.key} className="space-y-1.5 rounded-md border bg-card p-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-muted-foreground">{tag}</span>
                    <span className="text-sm font-medium">{v.label}</span>
                    <Badge variant="outline" className="font-mono text-xs">
                      {v.version}
                    </Badge>
                    {v.isDefault && (
                      <Badge className="border-primary/30 bg-primary/10 text-xs text-primary">
                        Default
                      </Badge>
                    )}
                    {!v.isEnabled && (
                      <Badge variant="outline" className="text-xs text-muted-foreground">
                        Disabled
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">{v.description}</p>
                  <div className="flex gap-3 text-xs text-muted-foreground">
                    <span>Created: {v.createdAt}</span>
                    {v.updatedAt !== v.createdAt && <span>Updated: {v.updatedAt}</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
          {!canCompare && selectedA === selectedB && (
            <p className="text-xs text-destructive">Select two different versions.</p>
          )}
        </div>
      )}
    </div>
  );
}

// ── Per-type content ──────────────────────────────────────────────────────────

function StrategyTypeContent({
  type,
  families,
}: {
  type: string;
  families: { family: string; versions: any[] }[];
}) {
  if (families.length === 0) {
    return (
      <div className="rounded-lg border py-12 text-center text-sm text-muted-foreground">
        No strategies registered for this type.
      </div>
    );
  }
  return (
    <div className="space-y-4">
      {families.map(({ family, versions }) => (
        <StrategyFamilyPanel key={family} family={family} versions={versions} strategyType={type} />
      ))}
    </div>
  );
}

// ── Strategies tab ────────────────────────────────────────────────────────────

function StrategiesTab() {
  const { data: byType = [], isLoading } = trpc.admin.listAllStrategies.useQuery();

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[...Array(3)].map((_, i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
    );
  }

  return (
    <div>
      <p className="mb-5 text-sm text-muted-foreground">
        Manage strategy versions: set the default, enable/disable versions, save test cases, and
        compare outputs.
      </p>
      <Tabs defaultValue="draft">
        <TabsList className="mb-5 h-auto flex-wrap gap-1">
          {(byType as any[]).map((group: any) => {
            const meta = TYPE_LABELS[group.type] ?? {
              label: group.type,
              icon: null,
              description: '',
            };
            const total = group.families.reduce((n: number, f: any) => n + f.versions.length, 0);
            return (
              <TabsTrigger key={group.type} value={group.type} className="gap-1.5">
                {meta.icon}
                {meta.label}
                <Badge variant="secondary" className="ml-1 text-xs">
                  {total}
                </Badge>
              </TabsTrigger>
            );
          })}
        </TabsList>
        {(byType as any[]).map((group: any) => {
          const meta = TYPE_LABELS[group.type] ?? {
            label: group.type,
            icon: null,
            description: '',
          };
          return (
            <TabsContent key={group.type} value={group.type}>
              <p className="mb-4 text-xs text-muted-foreground">{meta.description}</p>
              <StrategyTypeContent type={group.type} families={group.families} />
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
}

// ── Bugs tab ─────────────────────────────────────────────────────────────────

type BugReport = {
  id: string;
  title: string;
  description: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'WONT_FIX';
  reporterUserId: string | null;
  reporterName: string | null;
  reporterEmail: string | null;
  url: string | null;
  pathname: string | null;
  sessionSnapshot: any;
  contactMethod: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  createdAt: Date;
  updatedAt: Date;
};

type BugStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'WONT_FIX';

const STATUS_META: Record<BugStatus, { label: string; icon: React.ReactNode; color: string }> = {
  OPEN: {
    label: 'Open',
    icon: <AlertCircle className="h-3.5 w-3.5" />,
    color: 'text-orange-500 bg-orange-50 border-orange-200',
  },
  IN_PROGRESS: {
    label: 'In Progress',
    icon: <Loader className="h-3.5 w-3.5" />,
    color: 'text-blue-600  bg-blue-50   border-blue-200',
  },
  RESOLVED: {
    label: 'Resolved',
    icon: <CheckCheck className="h-3.5 w-3.5" />,
    color: 'text-green-600 bg-green-50  border-green-200',
  },
  WONT_FIX: {
    label: "Won't Fix",
    icon: <XCircle className="h-3.5 w-3.5" />,
    color: 'text-muted-foreground bg-muted border-border',
  },
};

/** Naïve similarity: percentage of shared words between two strings (≥3 chars). */
function wordSimilarity(a: string, b: string): number {
  const words = (s: string) => new Set(s.toLowerCase().match(/\b\w{3,}\b/g) ?? []);
  const wa = words(a);
  const wb = words(b);
  if (wa.size === 0 || wb.size === 0) return 0;
  let shared = 0;
  wa.forEach((w) => {
    if (wb.has(w)) shared++;
  });
  return (shared * 2) / (wa.size + wb.size);
}

function findSimilar(current: BugReport, all: BugReport[]): BugReport[] {
  return all
    .filter((r) => r.id !== current.id)
    .map((r) => ({
      report: r,
      score: wordSimilarity(
        current.title + ' ' + current.description,
        r.title + ' ' + r.description
      ),
    }))
    .filter(({ score }) => score >= 0.15)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ report }) => report);
}

function StatusBadge({ status }: { status: BugStatus }) {
  const m = STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium ${m.color}`}
    >
      {m.icon} {m.label}
    </span>
  );
}

type BugMessage = {
  id: string;
  bugReportId: string;
  body: string;
  fromAdmin: boolean;
  sentAt: Date;
};

function BugMessageThread({
  reportId,
  recipientEmail,
}: {
  reportId: string;
  recipientEmail: string | null;
}) {
  const utils = trpc.useUtils();
  const { data: messages = [], isLoading } = trpc.admin.getBugReportMessages.useQuery(
    { bugReportId: reportId },
    { refetchOnWindowFocus: false }
  );

  const sendMessage = trpc.admin.sendBugReportMessage.useMutation({
    onSuccess: () => {
      utils.admin.getBugReportMessages.invalidate({ bugReportId: reportId });
      setDraft('');
      setSending(false);
    },
    onError: () => setSending(false),
  });

  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  async function handleSend() {
    if (!draft.trim()) return;
    setSending(true);
    // Persist via tRPC (saves to DB)
    await sendMessage.mutateAsync({ bugReportId: reportId, body: draft.trim() });
    // Fire-and-forget email via API route
    if (recipientEmail) {
      fetch('/api/bug-report/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bugReportId: reportId, body: draft.trim() }),
      }).catch(() => {});
    }
  }

  return (
    <div>
      <p className="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        <MessageCircle className="h-3.5 w-3.5" />
        Messages
        {!recipientEmail && (
          <span className="ml-1 font-normal normal-case text-muted-foreground/70">
            (no email on file — message saved but not sent)
          </span>
        )}
      </p>

      {/* Thread */}
      {isLoading ? (
        <Skeleton className="h-12 rounded" />
      ) : (messages as BugMessage[]).length === 0 ? (
        <p className="mb-3 text-xs italic text-muted-foreground">No messages yet.</p>
      ) : (
        <div className="mb-3 space-y-2">
          {(messages as BugMessage[]).map((m) => (
            <div
              key={m.id}
              className={`rounded-md px-3 py-2 text-sm ${m.fromAdmin ? 'ml-4 border border-blue-100 bg-blue-50' : 'mr-4 border border-border bg-muted/40'}`}
            >
              <p className="whitespace-pre-wrap leading-relaxed">{m.body}</p>
              <p className="mt-1 text-[10px] text-muted-foreground">
                {m.fromAdmin ? 'Admin' : 'Reporter'} ·{' '}
                {new Date(m.sentAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Compose */}
      <div className="flex items-end gap-2">
        <Textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Write a message to the reporter…"
          className="min-h-[72px] flex-1 resize-none text-sm"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) handleSend();
          }}
        />
        <Button
          size="sm"
          onClick={handleSend}
          disabled={!draft.trim() || sending}
          className="shrink-0"
        >
          <Send className="mr-1.5 h-3.5 w-3.5" />
          {sending ? 'Sending…' : 'Send'}
        </Button>
      </div>
    </div>
  );
}

function BugCard({
  report,
  all,
  onStatusChange,
}: {
  report: BugReport;
  all: BugReport[];
  onStatusChange: (id: string, status: BugStatus, message?: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [closeDialogOpen, setCloseDialogOpen] = useState(false);
  const [pendingStatus, setPendingStatus] = useState<BugStatus | null>(null);
  const [closeMessage, setCloseMessage] = useState('');
  const similar = findSimilar(report, all);
  const snap = report.sessionSnapshot as any;
  const recipientEmail = report.contactEmail || report.reporterEmail;

  const CLOSING_STATUSES: BugStatus[] = ['RESOLVED', 'WONT_FIX'];

  function handleStatusChange(newStatus: BugStatus) {
    if (CLOSING_STATUSES.includes(newStatus)) {
      setPendingStatus(newStatus);
      setCloseMessage(
        newStatus === 'RESOLVED'
          ? `Hi${report.reporterName ? ` ${report.reporterName.split(' ')[0]}` : ''},\n\nWe've resolved the bug you reported ("${report.title}"). Thanks for taking the time to let us know!\n\n– CubeRec Team`
          : `Hi${report.reporterName ? ` ${report.reporterName.split(' ')[0]}` : ''},\n\nAfter reviewing your report ("${report.title}"), we've decided not to fix this at this time. Thank you for the feedback!\n\n– CubeRec Team`
      );
      setCloseDialogOpen(true);
    } else {
      onStatusChange(report.id, newStatus);
    }
  }

  function confirmClose(sendMsg: boolean) {
    if (!pendingStatus) return;
    onStatusChange(report.id, pendingStatus, sendMsg ? closeMessage : undefined);
    setCloseDialogOpen(false);
    setPendingStatus(null);
    setCloseMessage('');
  }

  return (
    <div className="overflow-hidden rounded-lg border bg-card">
      {/* Header row */}
      <button
        type="button"
        className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40"
        onClick={() => setOpen((v) => !v)}
      >
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <StatusBadge status={report.status} />
            {report.contactMethod && (
              <span className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs text-blue-600">
                {report.contactMethod === 'email' ? (
                  <Mail className="h-3 w-3" />
                ) : (
                  <MessageSquare className="h-3 w-3" />
                )}
                {report.contactMethod === 'sms' ? 'text' : 'email'}
              </span>
            )}
            {similar.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded border border-yellow-200 bg-yellow-50 px-2 py-0.5 text-xs text-yellow-600">
                <AlertCircle className="h-3 w-3" />
                {similar.length} similar
              </span>
            )}
            <span className="ml-auto shrink-0 text-xs text-muted-foreground">
              {new Date(report.createdAt).toLocaleDateString()}{' '}
              {new Date(report.createdAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </div>
          <p className="truncate text-sm font-medium">{report.title}</p>
          {!open && (
            <p className="mt-0.5 truncate text-xs text-muted-foreground">{report.description}</p>
          )}
        </div>
        <div className="shrink-0 pt-0.5">
          {open ? (
            <ChevronUp className="h-4 w-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          )}
        </div>
      </button>

      {/* Close-with-message dialog */}
      <Dialog open={closeDialogOpen} onOpenChange={setCloseDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              Mark as {pendingStatus === 'RESOLVED' ? 'Resolved' : "Won't Fix"}
            </DialogTitle>
            <DialogDescription>
              {recipientEmail
                ? 'Optionally send a note to the reporter explaining what was done.'
                : 'No email on file — a message will be saved to the report but not emailed.'}
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={closeMessage}
            onChange={(e) => setCloseMessage(e.target.value)}
            className="min-h-[140px] resize-none text-sm"
            placeholder="Leave blank to close without a message…"
          />
          <DialogFooter className="flex-wrap gap-2 sm:gap-2">
            <Button variant="outline" onClick={() => confirmClose(false)}>
              Close without message
            </Button>
            <Button onClick={() => confirmClose(true)} disabled={!closeMessage.trim()}>
              <Send className="mr-1.5 h-3.5 w-3.5" />
              {recipientEmail ? 'Send & close' : 'Save & close'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {open && (
        <div className="space-y-4 border-t bg-muted/10 px-4 py-4">
          {/* Description */}
          <div>
            <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Description
            </p>
            <p className="whitespace-pre-wrap text-sm leading-relaxed">{report.description}</p>
          </div>

          {/* Reporter + URL */}
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Reporter
              </p>
              <p>
                {report.reporterName ?? (
                  <span className="italic text-muted-foreground">Anonymous</span>
                )}
              </p>
              {report.reporterEmail && (
                <p className="text-xs text-muted-foreground">{report.reporterEmail}</p>
              )}
              {report.reporterUserId && (
                <p className="font-mono text-xs text-muted-foreground">{report.reporterUserId}</p>
              )}
            </div>
            <div>
              <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Page
              </p>
              {report.url ? (
                <a
                  href={report.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-start gap-1 break-all text-xs text-primary hover:underline"
                >
                  {report.pathname ?? report.url}
                  <ExternalLink className="mt-0.5 h-3 w-3 shrink-0" />
                </a>
              ) : (
                <span className="text-xs italic text-muted-foreground">—</span>
              )}
            </div>
          </div>

          {/* Contact request */}
          {report.contactMethod && (
            <div className="flex items-start gap-2.5 rounded-md border border-blue-200 bg-blue-50/50 px-3 py-2.5">
              {report.contactMethod === 'email' ? (
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" />
              ) : (
                <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" />
              )}
              <div className="text-sm">
                <p className="font-medium text-blue-700">
                  Wants to be contacted via {report.contactMethod === 'sms' ? 'text' : 'email'}
                </p>
                {report.contactEmail && (
                  <a
                    href={`mailto:${report.contactEmail}`}
                    className="text-xs text-blue-600 hover:underline"
                  >
                    {report.contactEmail}
                  </a>
                )}
                {report.contactPhone && (
                  <a
                    href={`tel:${report.contactPhone}`}
                    className="text-xs text-blue-600 hover:underline"
                  >
                    {report.contactPhone}
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Session snapshot */}
          {snap && (
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Session
              </p>
              <div className="space-y-0.5 rounded border bg-muted/20 p-3 font-mono text-xs">
                <p>
                  <span className="text-muted-foreground">id</span> {snap.sessionId}
                </p>
                <p>
                  <span className="text-muted-foreground">started</span> {snap.startedAt}
                </p>
                <p>
                  <span className="text-muted-foreground">viewport</span> {snap.viewport} &nbsp;{' '}
                  <span className="text-muted-foreground">locale</span> {snap.locale} /{' '}
                  {snap.timezone}
                </p>
              </div>
              {(snap.events ?? []).length > 0 && (
                <div className="mt-2 max-h-48 overflow-hidden overflow-y-auto rounded border bg-muted/10">
                  <table className="w-full font-mono text-xs">
                    <thead>
                      <tr className="border-b bg-muted/30">
                        <th className="px-2 py-1 text-left font-normal text-muted-foreground">
                          Time
                        </th>
                        <th className="px-2 py-1 text-left font-normal text-muted-foreground">
                          Type
                        </th>
                        <th className="px-2 py-1 text-left font-normal text-muted-foreground">
                          Path
                        </th>
                        <th className="px-2 py-1 text-left font-normal text-muted-foreground">
                          Detail
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...(snap.events as any[])].reverse().map((ev: any, i: number) => (
                        <tr key={i} className="border-b last:border-0">
                          <td className="px-2 py-1 text-muted-foreground">
                            {new Date(ev.timestamp).toLocaleTimeString()}
                          </td>
                          <td
                            className={`px-2 py-1 ${ev.type === 'error' ? 'text-red-500' : 'text-blue-500'}`}
                          >
                            {ev.type}
                          </td>
                          <td className="px-2 py-1">{ev.path}</td>
                          <td className="px-2 py-1 text-muted-foreground">{ev.detail ?? ''}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Similar reports */}
          {similar.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Similar Reports
              </p>
              <div className="space-y-1.5">
                {similar.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-start gap-2 rounded border bg-yellow-50/50 px-3 py-2 text-sm"
                  >
                    <StatusBadge status={s.status} />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium">{s.title}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {s.description.slice(0, 100)}
                      </p>
                    </div>
                    <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                      {new Date(s.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Messages */}
          <BugMessageThread reportId={report.id} recipientEmail={recipientEmail ?? null} />

          {/* Status update */}
          <div className="flex items-center gap-3 border-t pt-1">
            <p className="text-xs text-muted-foreground">Update status:</p>
            <Select value={report.status} onValueChange={(v) => handleStatusChange(v as BugStatus)}>
              <SelectTrigger className="h-7 w-36 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(STATUS_META) as BugStatus[]).map((s) => (
                  <SelectItem key={s} value={s} className="text-xs">
                    {STATUS_META[s].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}
    </div>
  );
}

function BugsTab() {
  const [statusFilter, setStatusFilter] = useState<BugStatus | 'ALL'>('ALL');

  const { data: reports = [], isLoading } = trpc.admin.listBugReports.useQuery(
    { status: statusFilter === 'ALL' ? undefined : statusFilter },
    { refetchOnWindowFocus: false }
  );

  const utils = trpc.useUtils();
  const updateStatus = trpc.admin.updateBugReportStatus.useMutation({
    onSuccess: () => utils.admin.listBugReports.invalidate(),
  });

  const counts = (reports as BugReport[]).reduce<Record<string, number>>((acc, r) => {
    acc[r.status] = (acc[r.status] ?? 0) + 1;
    return acc;
  }, {});

  const filtered =
    statusFilter === 'ALL'
      ? (reports as BugReport[])
      : (reports as BugReport[]).filter((r) => r.status === statusFilter);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Bug Reports</h2>
          <p className="text-sm text-muted-foreground">
            {(reports as BugReport[]).length} total — {counts['OPEN'] ?? 0} open
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => utils.admin.listBugReports.invalidate()}>
          <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Refresh
        </Button>
      </div>

      {/* Filter pills */}
      <div className="flex flex-wrap gap-2">
        {(['ALL', 'OPEN', 'IN_PROGRESS', 'RESOLVED', 'WONT_FIX'] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatusFilter(s)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
              statusFilter === s
                ? 'border-primary bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted'
            }`}
          >
            {s === 'ALL' ? 'All' : STATUS_META[s as BugStatus].label}
            <span className="opacity-70">
              {s === 'ALL' ? (reports as BugReport[]).length : (counts[s] ?? 0)}
            </span>
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-16 rounded-lg" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border bg-muted/20 py-16 text-center">
          <Bug className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
          <p className="text-muted-foreground">
            No bug reports
            {statusFilter !== 'ALL'
              ? ` with status "${STATUS_META[statusFilter as BugStatus].label}"`
              : ''}
            .
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((r) => (
            <BugCard
              key={r.id}
              report={r}
              all={reports as BugReport[]}
              onStatusChange={(id, status, message) => {
                updateStatus.mutate({ id, status, message });
                // If a closing message was provided, email it via the API route
                if (message) {
                  fetch('/api/bug-report/message', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      bugReportId: id,
                      body: message,
                      isStatusUpdate: true,
                      newStatus: status,
                    }),
                  }).catch(() => {});
                }
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ── Feature Requests tab ──────────────────────────────────────────────────────

type FeatureRequest = {
  id: string;
  summary: string;
  messages: any;
  status: FRStatus;
  requesterName: string | null;
  requesterEmail: string | null;
  createdAt: Date;
  updatedAt: Date;
};

type FRStatus = 'NEW' | 'UNDER_REVIEW' | 'PLANNED' | 'DONE' | 'WONT_DO';

const FR_STATUS_META: Record<FRStatus, { label: string; icon: React.ReactNode; color: string }> = {
  NEW: {
    label: 'New',
    icon: <Lightbulb className="h-3.5 w-3.5" />,
    color: 'text-blue-600   bg-blue-50   border-blue-200',
  },
  UNDER_REVIEW: {
    label: 'Under Review',
    icon: <Loader className="h-3.5 w-3.5" />,
    color: 'text-orange-500 bg-orange-50 border-orange-200',
  },
  PLANNED: {
    label: 'Planned',
    icon: <CheckCircle2 className="h-3.5 w-3.5" />,
    color: 'text-purple-600 bg-purple-50 border-purple-200',
  },
  DONE: {
    label: 'Done',
    icon: <CheckCheck className="h-3.5 w-3.5" />,
    color: 'text-green-600  bg-green-50  border-green-200',
  },
  WONT_DO: {
    label: "Won't Do",
    icon: <XCircle className="h-3.5 w-3.5" />,
    color: 'text-muted-foreground bg-muted border-border',
  },
};

function FRStatusBadge({ status }: { status: FRStatus }) {
  const m = FR_STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium ${m.color}`}
    >
      {m.icon} {m.label}
    </span>
  );
}

function FeatureRequestCard({
  request,
  onStatusChange,
}: {
  request: FeatureRequest;
  onStatusChange: (id: string, status: FRStatus) => void;
}) {
  const [open, setOpen] = useState(false);
  const msgs: Array<{ role: string; content: string }> = Array.isArray(request.messages)
    ? request.messages
    : [];

  return (
    <div className="overflow-hidden rounded-lg border bg-card">
      {/* Header row */}
      <button
        type="button"
        className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40"
        onClick={() => setOpen((v) => !v)}
      >
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <FRStatusBadge status={request.status} />
            <span className="ml-auto shrink-0 text-xs text-muted-foreground">
              {new Date(request.createdAt).toLocaleDateString()}{' '}
              {new Date(request.createdAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </div>
          <p className="truncate text-sm leading-snug">{request.summary}</p>
        </div>
        <div className="shrink-0 pt-0.5">
          {open ? (
            <ChevronUp className="h-4 w-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          )}
        </div>
      </button>

      {open && (
        <div className="space-y-4 border-t bg-muted/10 px-4 py-4">
          {/* Summary */}
          <div>
            <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Summary
            </p>
            <p className="whitespace-pre-wrap text-sm leading-relaxed">{request.summary}</p>
          </div>

          {/* Requester */}
          {(request.requesterName || request.requesterEmail) && (
            <div>
              <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                From
              </p>
              {request.requesterName && <p className="text-sm">{request.requesterName}</p>}
              {request.requesterEmail && (
                <a
                  href={`mailto:${request.requesterEmail}`}
                  className="text-xs text-primary hover:underline"
                >
                  {request.requesterEmail}
                </a>
              )}
            </div>
          )}

          {/* Conversation transcript */}
          {msgs.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Conversation ({msgs.length} messages)
              </p>
              <div className="max-h-64 space-y-1.5 overflow-y-auto rounded border bg-muted/10 p-3">
                {msgs.map((m, i) => (
                  <div key={i} className="text-sm">
                    <span
                      className={`mr-1 text-xs font-medium ${m.role === 'assistant' ? 'text-muted-foreground' : ''}`}
                    >
                      {m.role === 'user' ? 'User:' : 'AI:'}
                    </span>
                    <span className={m.role === 'assistant' ? 'text-muted-foreground' : ''}>
                      {m.content}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Status update */}
          <div className="flex items-center gap-3 pt-1">
            <p className="text-xs text-muted-foreground">Update status:</p>
            <Select
              value={request.status}
              onValueChange={(v) => onStatusChange(request.id, v as FRStatus)}
            >
              <SelectTrigger className="h-7 w-36 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(FR_STATUS_META) as FRStatus[]).map((s) => (
                  <SelectItem key={s} value={s} className="text-xs">
                    {FR_STATUS_META[s].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}
    </div>
  );
}

function FeatureRequestsTab() {
  const [statusFilter, setStatusFilter] = useState<FRStatus | 'ALL'>('ALL');

  const { data: requests = [], isLoading } = trpc.admin.listFeatureRequests.useQuery(
    { status: statusFilter === 'ALL' ? undefined : statusFilter },
    { refetchOnWindowFocus: false }
  );

  const utils = trpc.useUtils();
  const updateStatus = trpc.admin.updateFeatureRequestStatus.useMutation({
    onSuccess: () => utils.admin.listFeatureRequests.invalidate(),
  });

  const counts = (requests as FeatureRequest[]).reduce<Record<string, number>>((acc, r) => {
    acc[r.status] = (acc[r.status] ?? 0) + 1;
    return acc;
  }, {});

  const filtered =
    statusFilter === 'ALL'
      ? (requests as FeatureRequest[])
      : (requests as FeatureRequest[]).filter((r) => r.status === statusFilter);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Feature Requests</h2>
          <p className="text-sm text-muted-foreground">
            {(requests as FeatureRequest[]).length} total — {counts['NEW'] ?? 0} new
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => utils.admin.listFeatureRequests.invalidate()}
        >
          <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Refresh
        </Button>
      </div>

      {/* Filter pills */}
      <div className="flex flex-wrap gap-2">
        {(['ALL', 'NEW', 'UNDER_REVIEW', 'PLANNED', 'DONE', 'WONT_DO'] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatusFilter(s)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
              statusFilter === s
                ? 'border-primary bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted'
            }`}
          >
            {s === 'ALL' ? 'All' : FR_STATUS_META[s as FRStatus].label}
            <span className="opacity-70">
              {s === 'ALL' ? (requests as FeatureRequest[]).length : (counts[s] ?? 0)}
            </span>
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-16 rounded-lg" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border bg-muted/20 py-16 text-center">
          <Lightbulb className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
          <p className="text-muted-foreground">
            No feature requests
            {statusFilter !== 'ALL'
              ? ` with status "${FR_STATUS_META[statusFilter as FRStatus].label}"`
              : ''}
            .
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((r) => (
            <FeatureRequestCard
              key={r.id}
              request={r}
              onStatusChange={(id, status) => updateStatus.mutate({ id, status })}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ── Email tab (Plunk) ─────────────────────────────────────────────────────────

const PLUNK_URL =
  typeof process !== 'undefined' && process.env.NEXT_PUBLIC_PLUNK_URL
    ? process.env.NEXT_PUBLIC_PLUNK_URL
    : 'http://localhost:8080';

/** Small stat card reused across sub-tabs */
function EmailStatCard({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: React.ElementType;
  label: string;
  value: React.ReactNode;
  sub?: string;
}) {
  return (
    <Card>
      <CardContent className="pb-4 pt-4">
        <div className="mb-1 flex items-center gap-2 text-xs text-muted-foreground">
          <Icon className="h-3.5 w-3.5" />
          {label}
        </div>
        <div className="text-2xl font-bold">{value}</div>
        {sub && <div className="mt-0.5 text-xs text-muted-foreground">{sub}</div>}
      </CardContent>
    </Card>
  );
}

// ── Email overview sub-tab ────────────────────────────────────────────────────

function EmailOverviewSubTab() {
  const { data: contacts, isLoading } = trpc.email.listContacts.useQuery(undefined, { retry: false });
  const total = contacts?.length ?? 0;
  const subscribed = contacts?.filter((c) => c.subscribed).length ?? 0;

  return (
    <div className="space-y-6">
      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-20 rounded-lg" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          <EmailStatCard icon={Users} label="Total contacts" value={total} />
          <EmailStatCard icon={CheckCircle2} label="Subscribed" value={subscribed} />
          <EmailStatCard icon={Users} label="Unsubscribed" value={total - subscribed} />
        </div>
      )}

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-sm font-medium">
            <ExternalLink className="h-4 w-4" /> Plunk Dashboard
          </CardTitle>
          <CardDescription>
            Build campaigns, create automations, and view detailed email logs in the Plunk UI.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <a href={PLUNK_URL} target="_blank" rel="noreferrer">
            <Button variant="outline" size="sm" className="gap-1.5">
              <ExternalLink className="h-3.5 w-3.5" /> Open Plunk
            </Button>
          </a>
        </CardContent>
      </Card>
    </div>
  );
}

// ── Contacts sub-tab ──────────────────────────────────────────────────────────

function ContactsSubTab() {
  const utils = trpc.useUtils();
  const [addEmail, setAddEmail] = useState('');
  const [addError, setAddError] = useState('');

  const { data: contacts = [], isLoading, error } = trpc.email.listContacts.useQuery(undefined, { retry: false });

  const upsert = trpc.email.upsertContact.useMutation({
    onSuccess: () => {
      utils.email.listContacts.invalidate();
      setAddEmail('');
      setAddError('');
    },
    onError: (e) => setAddError(e.message),
  });

  const unsub = trpc.email.unsubscribeContact.useMutation({
    onSuccess: () => utils.email.listContacts.invalidate(),
  });

  const sub = trpc.email.subscribeContact.useMutation({
    onSuccess: () => utils.email.listContacts.invalidate(),
  });

  const del = trpc.email.deleteContact.useMutation({
    onSuccess: () => utils.email.listContacts.invalidate(),
  });

  const total = contacts.length;

  if (error) {
    return (
      <p className="text-sm text-muted-foreground">
        Could not load contacts — Plunk may be offline.
      </p>
    );
  }

  return (
    <div className="space-y-5">
      {/* Add contact */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="h-4 w-4" /> Add contact
          </CardTitle>
        </CardHeader>
        <CardContent>
          {addError && (
            <Alert variant="destructive" className="mb-3">
              <p className="text-sm">{addError}</p>
            </Alert>
          )}
          <div className="flex gap-2">
            <Input
              placeholder="email@example.com"
              value={addEmail}
              onChange={(e) => setAddEmail(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && addEmail) upsert.mutate({ email: addEmail });
              }}
            />
            <Button
              size="sm"
              disabled={!addEmail || upsert.isLoading}
              onClick={() => upsert.mutate({ email: addEmail })}
            >
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              Add
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Contact list */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="h-4 w-4" /> Contacts
            <Badge variant="secondary" className="ml-1">
              {total}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : contacts.length === 0 ? (
            <p className="text-sm text-muted-foreground">No contacts yet.</p>
          ) : (
            <>
              <div className="divide-y rounded-md border">
                {contacts.map((c) => (
                  <div key={c.id} className="flex items-center gap-3 px-3 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">{c.email}</p>
                      <p className="text-xs text-muted-foreground">
                        Added {new Date(c.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <Badge
                      variant={c.subscribed ? 'default' : 'outline'}
                      className="shrink-0 text-xs"
                    >
                      {c.subscribed ? 'Subscribed' : 'Unsubscribed'}
                    </Badge>
                    <div className="flex shrink-0 items-center gap-1">
                      {c.subscribed ? (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-6 px-2 text-xs"
                          disabled={unsub.isLoading}
                          onClick={() => unsub.mutate({ id: c.id })}
                        >
                          Unsub
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-6 px-2 text-xs"
                          disabled={sub.isLoading}
                          onClick={() => sub.mutate({ id: c.id })}
                        >
                          Re-sub
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 w-6 p-0 text-destructive hover:text-destructive"
                        disabled={del.isLoading}
                        onClick={() => {
                          if (confirm(`Delete contact ${c.email}?`)) del.mutate({ id: c.id });
                        }}
                      >
                        <XCircle className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ── Send email sub-tab ────────────────────────────────────────────────────────

function SendEmailSubTab() {
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [sent, setSent] = useState(false);
  const [sendError, setSendError] = useState('');

  const send = trpc.email.sendEmail.useMutation({
    onSuccess: () => {
      setSent(true);
      setTo('');
      setSubject('');
      setBody('');
      setSendError('');
    },
    onError: (e) => setSendError(e.message),
  });

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Send className="h-4 w-4" /> Send transactional email
          </CardTitle>
          <CardDescription>
            Send a one-off email to any address. For bulk campaigns, use the{' '}
            <a
              href={PLUNK_URL}
              target="_blank"
              rel="noreferrer"
              className="text-primary hover:underline"
            >
              Plunk campaign builder
            </a>
            .
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {sent && (
            <div className="flex items-center gap-2 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
              <CheckCircle2 className="h-4 w-4" /> Email sent successfully.
            </div>
          )}
          {sendError && (
            <Alert variant="destructive">
              <p className="text-sm">{sendError}</p>
            </Alert>
          )}
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">To *</label>
            <Input
              placeholder="recipient@example.com"
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setSent(false);
              }}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">Subject *</label>
            <Input
              placeholder="Email subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">Body (HTML or plain) *</label>
            <Textarea
              rows={8}
              placeholder="<p>Hello!</p>"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="font-mono text-sm"
            />
          </div>
          <Button
            size="sm"
            disabled={!to || !subject || !body || send.isLoading}
            onClick={() => send.mutate({ to, subject, body })}
          >
            <Send className="mr-1.5 h-3.5 w-3.5" />
            {send.isLoading ? 'Sending…' : 'Send email'}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

// ── Triggered events sub-tab ──────────────────────────────────────────────────

const KNOWN_EVENTS = [
  { event: 'new-user', label: 'New user signup', description: 'Fires when a new account is created.' },
  { event: 'cube-favorited', label: 'Cube favorited', description: 'Fires when a user favorites a cube.' },
  { event: 'draft-started', label: 'Draft started', description: 'Fires when a draft session begins.' },
  { event: 'cube-created', label: 'Cube created', description: 'Fires when a user publishes a new cube.' },
  { event: 'welcome-back', label: 'Welcome back', description: 'Manual re-engagement event.' },
];

function TriggeredEventsSubTab() {
  const [selectedEvent, setSelectedEvent] = useState(KNOWN_EVENTS[0]!.event);
  const [targetEmail, setTargetEmail] = useState('');
  const [fired, setFired] = useState(false);
  const [fireError, setFireError] = useState('');

  const fire = trpc.email.trackEvent.useMutation({
    onSuccess: () => {
      setFired(true);
      setTargetEmail('');
      setFireError('');
    },
    onError: (e) => setFireError(e.message),
  });

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Zap className="h-4 w-4" /> Fire a triggered event
          </CardTitle>
          <CardDescription>
            Manually trigger a Plunk event for a contact. Plunk will execute any automation attached
            to that event (e.g. a welcome email, re-engagement sequence, etc.).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {fired && (
            <div className="flex items-center gap-2 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
              <CheckCircle2 className="h-4 w-4" /> Event fired.
            </div>
          )}
          {fireError && (
            <Alert variant="destructive">
              <p className="text-sm">{fireError}</p>
            </Alert>
          )}
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">Event</label>
            <Select
              value={selectedEvent}
              onValueChange={(v) => {
                setSelectedEvent(v);
                setFired(false);
              }}
            >
              <SelectTrigger className="text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {KNOWN_EVENTS.map((e) => (
                  <SelectItem key={e.event} value={e.event}>
                    {e.label}
                    <span className="ml-1 font-mono text-xs text-muted-foreground">({e.event})</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {KNOWN_EVENTS.find((e) => e.event === selectedEvent)?.description && (
              <p className="text-xs text-muted-foreground">
                {KNOWN_EVENTS.find((e) => e.event === selectedEvent)?.description}
              </p>
            )}
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">Target email *</label>
            <Input
              placeholder="user@example.com"
              value={targetEmail}
              onChange={(e) => {
                setTargetEmail(e.target.value);
                setFired(false);
              }}
            />
          </div>
          <Button
            size="sm"
            disabled={!targetEmail || fire.isLoading}
            onClick={() => fire.mutate({ event: selectedEvent, email: targetEmail })}
          >
            <Zap className="mr-1.5 h-3.5 w-3.5" />
            {fire.isLoading ? 'Firing…' : 'Fire event'}
          </Button>
        </CardContent>
      </Card>

      {/* Reference table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium">All tracked app events</CardTitle>
          <CardDescription className="text-xs">
            These events are fired automatically by the app on user actions. Wire them to automations
            in the{' '}
            <a href={PLUNK_URL} target="_blank" rel="noreferrer" className="text-primary hover:underline">
              Plunk automation builder
            </a>
            .
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="divide-y rounded-md border text-sm">
            {KNOWN_EVENTS.map((e) => (
              <div key={e.event} className="flex items-start gap-3 px-3 py-2">
                <code className="mt-0.5 shrink-0 rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
                  {e.event}
                </code>
                <div>
                  <p className="font-medium">{e.label}</p>
                  <p className="text-xs text-muted-foreground">{e.description}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ── Main EmailTab ─────────────────────────────────────────────────────────────

function EmailTab() {
  const [subTab, setSubTab] = useState<'overview' | 'contacts' | 'send' | 'events'>('overview');
  const { data: health } = trpc.email.health.useQuery(undefined, { retry: false });

  return (
    <div className="space-y-5">
      {/* Header + health badge */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Email — Plunk</h2>
          <p className="text-sm text-muted-foreground">
            Manage contacts, send emails, and configure triggered automations via Plunk.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {health && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                health.ok
                  ? 'border-green-200 bg-green-50 text-green-600'
                  : 'border-red-200 bg-red-50 text-red-600'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${health.ok ? 'bg-green-500' : 'bg-red-500'}`}
              />
              {health.ok ? 'Plunk connected' : 'Plunk offline'}
            </span>
          )}
          <a href={PLUNK_URL} target="_blank" rel="noreferrer">
            <Button variant="outline" size="sm" className="gap-1.5">
              <ExternalLink className="h-3.5 w-3.5" /> Open Plunk
            </Button>
          </a>
        </div>
      </div>

      {/* Sub-tab pills */}
      <div className="flex flex-wrap gap-1">
        {(
          [
            { id: 'overview', label: 'Overview', icon: BarChart2 },
            { id: 'contacts', label: 'Contacts', icon: Users },
            { id: 'send', label: 'Send Email', icon: Send },
            { id: 'events', label: 'Triggered Events', icon: Zap },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <Button
            key={id}
            size="sm"
            variant={subTab === id ? 'default' : 'outline'}
            className="h-8 gap-1.5 text-xs"
            onClick={() => setSubTab(id)}
          >
            <Icon className="h-3 w-3" /> {label}
          </Button>
        ))}
      </div>

      {/* Sub-tab content */}
      {subTab === 'overview' && <EmailOverviewSubTab />}
      {subTab === 'contacts' && <ContactsSubTab />}
      {subTab === 'send' && <SendEmailSubTab />}
      {subTab === 'events' && <TriggeredEventsSubTab />}
    </div>
  );
}
