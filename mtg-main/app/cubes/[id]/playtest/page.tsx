'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import {
  ArrowLeft,
  Plus,
  FileText,
  Calendar,
  Users,
  AlertCircle,
  Trophy,
  Trash2,
  X,
} from 'lucide-react';

// ── Types ────────────────────────────────────────────────────────────────────

interface DeckEntry {
  player: string;
  colors: string;
  archetype: string;
  record: string;
}

interface ResultEntry {
  player1: string;
  player2: string;
  winner: string;
  notes: string;
}

const COLOR_SYMBOLS = ['W', 'U', 'B', 'R', 'G'];

// ── Report card ──────────────────────────────────────────────────────────────

function ReportCard({
  report,
  isOwner,
  onDelete,
}: {
  report: any;
  isOwner: boolean;
  onDelete: (id: string) => void;
}) {
  const decks: any[] = Array.isArray(report.decks) ? report.decks : [];
  const results: any[] = Array.isArray(report.results) ? report.results : [];

  // Derive top winner (most wins)
  const winCounts: Record<string, number> = {};
  for (const r of results) {
    if (r.winner) winCounts[r.winner] = (winCounts[r.winner] ?? 0) + 1;
  }
  const topWinner = Object.entries(winCounts).sort((a, b) => b[1] - a[1])[0]?.[0];

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1">
            <CardTitle className="text-lg">{report.title}</CardTitle>
            <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                {new Date(report.date).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                })}
              </span>
              <span className="flex items-center gap-1">
                <Users className="h-3.5 w-3.5" />
                {report.participants.length} players
              </span>
              {topWinner && (
                <span className="flex items-center gap-1 font-medium text-foreground">
                  <Trophy className="h-3.5 w-3.5 text-yellow-500" />
                  {topWinner}
                </span>
              )}
            </div>
          </div>
          {isOwner && (
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
              onClick={() => {
                if (confirm('Delete this playtest report? This cannot be undone.'))
                  onDelete(report.id);
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Decks table */}
        {decks.length > 0 && (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Decks
            </p>
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">Player</th>
                    <th className="px-3 py-2 text-left font-medium">Colors</th>
                    <th className="px-3 py-2 text-left font-medium">Archetype</th>
                    <th className="px-3 py-2 text-left font-medium">Record</th>
                  </tr>
                </thead>
                <tbody>
                  {decks.map((d: any, i: number) => (
                    <tr key={i} className="border-t">
                      <td className="px-3 py-2 font-medium">{d.player}</td>
                      <td className="px-3 py-2">
                        <span className="flex flex-wrap gap-0.5">
                          {(d.colors ?? []).map((c: string) => (
                            <Badge key={c} variant="outline" className="h-4 px-1 text-[10px]">
                              {c}
                            </Badge>
                          ))}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">{d.archetype || '—'}</td>
                      <td className="px-3 py-2">
                        {d.record ? (
                          <Badge variant="secondary" className="text-xs">
                            {d.record}
                          </Badge>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Match results */}
        {results.length > 0 && (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Match Results
            </p>
            <div className="space-y-1.5">
              {results.map((r: any, i: number) => (
                <div key={i} className="flex flex-wrap items-center gap-2 text-sm">
                  <span
                    className={r.winner === r.player1 ? 'font-semibold' : 'text-muted-foreground'}
                  >
                    {r.player1}
                  </span>
                  <span className="text-muted-foreground">vs</span>
                  <span
                    className={r.winner === r.player2 ? 'font-semibold' : 'text-muted-foreground'}
                  >
                    {r.player2}
                  </span>
                  {r.winner && (
                    <Badge variant="outline" className="text-xs">
                      🏆 {r.winner}
                    </Badge>
                  )}
                  {r.notes && (
                    <span className="text-xs text-muted-foreground">— {r.notes}</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Notes */}
        {report.notes && (
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Notes
            </p>
            <p className="whitespace-pre-wrap text-sm text-muted-foreground">{report.notes}</p>
          </div>
        )}

        {/* Participant pills */}
        <div className="flex flex-wrap gap-1.5">
          {report.participants.map((p: string) => (
            <Badge key={p} variant="secondary" className="text-xs">
              {p}
            </Badge>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

// ── Create dialog ─────────────────────────────────────────────────────────────

function CreateReportDialog({
  cubeId,
  open,
  onOpenChange,
}: {
  cubeId: string;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { toast } = useToast();
  const utils = trpc.useContext();

  const [title, setTitle] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]!);
  const [notes, setNotes] = useState('');
  const [participants, setParticipants] = useState<string[]>(['', '']);
  const [decks, setDecks] = useState<DeckEntry[]>([
    { player: '', colors: '', archetype: '', record: '' },
    { player: '', colors: '', archetype: '', record: '' },
  ]);
  const [results, setResults] = useState<ResultEntry[]>([
    { player1: '', player2: '', winner: '', notes: '' },
  ]);

  const createReport = trpc.community.blog.playtest.create.useMutation({
    onSuccess: () => {
      utils.community.blog.playtest.getAll.invalidate({ cubeId });
      toast({ title: 'Playtest report saved' });
      onOpenChange(false);
      setTitle('');
      setDate(new Date().toISOString().split('T')[0]!);
      setNotes('');
      setParticipants(['', '']);
      setDecks([
        { player: '', colors: '', archetype: '', record: '' },
        { player: '', colors: '', archetype: '', record: '' },
      ]);
      setResults([{ player1: '', player2: '', winner: '', notes: '' }]);
    },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validParticipants = participants.filter((p) => p.trim());
    if (validParticipants.length < 2) {
      toast({ title: 'At least 2 players required', variant: 'destructive' });
      return;
    }
    createReport.mutate({
      cubeId,
      title: title.trim(),
      date: new Date(date),
      participants: validParticipants,
      decks: decks
        .filter((d) => d.player.trim())
        .map((d) => ({
          player: d.player.trim(),
          colors: d.colors
            .toUpperCase()
            .split(/[\s,]+/)
            .filter((c) => COLOR_SYMBOLS.includes(c)),
          archetype: d.archetype.trim() || undefined,
          record: d.record.trim() || undefined,
        })),
      results: results
        .filter((r) => r.player1.trim() && r.player2.trim())
        .map((r) => ({
          player1: r.player1.trim(),
          player2: r.player2.trim(),
          winner: r.winner.trim(),
          notes: r.notes.trim() || undefined,
        })),
      notes: notes.trim() || undefined,
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>New Playtest Report</DialogTitle>
            <DialogDescription>
              Record the results of a draft or playtest session.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 py-4">
            {/* Title + Date */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="pt-title">Title *</Label>
                <Input
                  id="pt-title"
                  placeholder="e.g. Friday Night Draft"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="pt-date">Date *</Label>
                <Input
                  id="pt-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* Participants */}
            <div>
              <Label className="mb-2 block">Players *</Label>
              <div className="space-y-2">
                {participants.map((p, i) => (
                  <div key={i} className="flex gap-2">
                    <Input
                      placeholder={`Player ${i + 1}`}
                      value={p}
                      onChange={(e) => {
                        const next = [...participants];
                        next[i] = e.target.value;
                        setParticipants(next);
                      }}
                    />
                    {participants.length > 2 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setParticipants(participants.filter((_, j) => j !== i))}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setParticipants([...participants, ''])}
                >
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  Add player
                </Button>
              </div>
            </div>

            {/* Decks */}
            <div>
              <Label className="mb-2 block">Decks (optional)</Label>
              <div className="space-y-2">
                <div className="hidden grid-cols-4 gap-2 sm:grid">
                  {['Player', 'Colors (W U B R G)', 'Archetype', 'Record'].map((h) => (
                    <p key={h} className="text-xs font-medium text-muted-foreground">
                      {h}
                    </p>
                  ))}
                </div>
                {decks.map((d, i) => (
                  <div key={i} className="grid grid-cols-4 gap-2">
                    <Input
                      placeholder="Player"
                      value={d.player}
                      onChange={(e) => {
                        const next = [...decks];
                        next[i] = { ...next[i]!, player: e.target.value };
                        setDecks(next);
                      }}
                    />
                    <Input
                      placeholder="W U B R G"
                      value={d.colors}
                      onChange={(e) => {
                        const next = [...decks];
                        next[i] = { ...next[i]!, colors: e.target.value };
                        setDecks(next);
                      }}
                    />
                    <Input
                      placeholder="Archetype"
                      value={d.archetype}
                      onChange={(e) => {
                        const next = [...decks];
                        next[i] = { ...next[i]!, archetype: e.target.value };
                        setDecks(next);
                      }}
                    />
                    <div className="flex gap-1">
                      <Input
                        placeholder="3-1"
                        value={d.record}
                        onChange={(e) => {
                          const next = [...decks];
                          next[i] = { ...next[i]!, record: e.target.value };
                          setDecks(next);
                        }}
                      />
                      {decks.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="shrink-0"
                          onClick={() => setDecks(decks.filter((_, j) => j !== i))}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setDecks([...decks, { player: '', colors: '', archetype: '', record: '' }])
                  }
                >
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  Add deck
                </Button>
              </div>
            </div>

            {/* Match results */}
            <div>
              <Label className="mb-2 block">Match Results (optional)</Label>
              <div className="space-y-2">
                <div className="hidden grid-cols-4 gap-2 sm:grid">
                  {['Player 1', 'Player 2', 'Winner', 'Notes'].map((h) => (
                    <p key={h} className="text-xs font-medium text-muted-foreground">
                      {h}
                    </p>
                  ))}
                </div>
                {results.map((r, i) => (
                  <div key={i} className="grid grid-cols-4 gap-2">
                    <Input
                      placeholder="Player 1"
                      value={r.player1}
                      onChange={(e) => {
                        const next = [...results];
                        next[i] = { ...next[i]!, player1: e.target.value };
                        setResults(next);
                      }}
                    />
                    <Input
                      placeholder="Player 2"
                      value={r.player2}
                      onChange={(e) => {
                        const next = [...results];
                        next[i] = { ...next[i]!, player2: e.target.value };
                        setResults(next);
                      }}
                    />
                    <Input
                      placeholder="Winner"
                      value={r.winner}
                      onChange={(e) => {
                        const next = [...results];
                        next[i] = { ...next[i]!, winner: e.target.value };
                        setResults(next);
                      }}
                    />
                    <div className="flex gap-1">
                      <Input
                        placeholder="Notes"
                        value={r.notes}
                        onChange={(e) => {
                          const next = [...results];
                          next[i] = { ...next[i]!, notes: e.target.value };
                          setResults(next);
                        }}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="shrink-0"
                        onClick={() => setResults(results.filter((_, j) => j !== i))}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setResults([
                      ...results,
                      { player1: '', player2: '', winner: '', notes: '' },
                    ])
                  }
                >
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  Add match
                </Button>
              </div>
            </div>

            {/* Notes */}
            <div>
              <Label htmlFor="pt-notes">General Notes (optional)</Label>
              <Textarea
                id="pt-notes"
                placeholder="How did the cube play? Any balance issues? Standout cards?"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={4}
              />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createReport.isLoading || !title.trim()}>
              {createReport.isLoading ? 'Saving…' : 'Save Report'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function PlaytestReportsPage() {
  const params = useParams();
  // `urlId` may be a slug or a CUID — used only for getById and navigation links.
  const urlId = params.id as string;
  const { data: authSession } = useSession();
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);

  const { data: cube, isLoading: cubeLoading } = trpc.cubes.getById.useQuery({ id: urlId });

  // Use the canonical CUID from the loaded cube for all mutations/queries that
  // require a strict CUID — the URL param may be a human-readable slug.
  const resolvedCubeId: string | undefined = (cube as any)?.id;

  const { data: reports, isLoading: reportsLoading } = trpc.community.blog.playtest.getAll.useQuery(
    { cubeId: resolvedCubeId! },
    { enabled: !!resolvedCubeId }
  );

  const utils = trpc.useContext();
  const deleteReport = trpc.community.blog.playtest.delete.useMutation({
    onSuccess: () => {
      utils.community.blog.playtest.getAll.invalidate({ cubeId: resolvedCubeId! });
      toast({ title: 'Report deleted' });
    },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const isOwner =
    !!(cube as any)?.ownerId && (cube as any).ownerId === (authSession?.user as any)?.id;

  if (cubeLoading) {
    return (
      <div className="container py-8">
        <Skeleton className="mb-6 h-10 w-64" />
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-48" />
          ))}
        </div>
      </div>
    );
  }

  if (!cube) {
    return (
      <div className="container py-8">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>Cube not found</AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="container max-w-4xl py-8">
      {/* Back nav */}
      <Button variant="ghost" size="sm" asChild className="mb-6">
        <Link href={`/cubes/${urlId}`}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to {(cube as any).name}
        </Link>
      </Button>

      {/* Header */}
      <div className="mb-8 flex items-start justify-between gap-4">
        <div>
          <h1 className="mb-1 text-3xl font-bold">Playtest Reports</h1>
          <p className="text-sm text-muted-foreground">
            Draft and game session notes for{' '}
            <Link href={`/cubes/${urlId}`} className="underline underline-offset-2">
              {(cube as any).name}
            </Link>
          </p>
        </div>
        <Button onClick={() => setDialogOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          New Report
        </Button>
      </div>

      {/* Summary stats */}
      {reports && reports.length > 0 && (
        <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            { label: 'Total Reports', value: reports.length },
            {
              label: 'Unique Players',
              value: new Set(reports.flatMap((r: any) => r.participants as string[])).size,
            },
            {
              label: 'Total Matches',
              value: reports.reduce(
                (s: number, r: any) =>
                  s + (Array.isArray(r.results) ? (r.results as any[]).length : 0),
                0
              ),
            },
            {
              label: 'Latest Session',
              value: new Date(reports[0]!.date).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
              }),
            },
          ].map(({ label, value }) => (
            <Card key={label}>
              <CardContent className="pb-4 pt-4">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="mt-0.5 text-2xl font-bold">{value}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Reports list */}
      {reportsLoading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-48" />
          ))}
        </div>
      ) : reports && reports.length > 0 ? (
        <div className="space-y-6">
          {reports.map((report: any) => (
            <ReportCard
              key={report.id}
              report={report}
              isOwner={isOwner}
              onDelete={(id) => deleteReport.mutate({ id })}
            />
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="py-16 text-center">
            <FileText className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
            <h3 className="mb-2 text-lg font-semibold">No reports yet</h3>
            <p className="mb-6 text-sm text-muted-foreground">
              Record draft sessions to track how the cube plays over time.
            </p>
            <Button onClick={() => setDialogOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Create First Report
            </Button>
          </CardContent>
        </Card>
      )}

      {resolvedCubeId && (
        <CreateReportDialog cubeId={resolvedCubeId} open={dialogOpen} onOpenChange={setDialogOpen} />
      )}
    </div>
  );
}
