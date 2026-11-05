'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { trpc } from '@/lib/trpc/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { MTGCard } from '@/components/mtg-card';
import { tcgPlayerCardUrl } from '@/lib/tcgplayer';
import {
  TrendingUp,
  BarChart3,
  Layers,
  Zap,
  BookOpen,
  Users,
  DollarSign,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  CheckCircle2,
  Package,
  Sparkles,
  Sword,
} from 'lucide-react';

// ── tiny bar chart rendered as CSS ───────────────────────────────────────────
function MiniBar({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="flex items-center gap-2">
      <span className="w-28 shrink-0 truncate text-xs text-muted-foreground">{label}</span>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
      </div>
      <span className="w-8 text-right text-xs tabular-nums">{value}</span>
    </div>
  );
}

// ── sparkline from monthly inclusion data ────────────────────────────────────
function InclusionSparkline({
  data,
}: {
  data: { month: string; cubeCount: number }[];
}) {
  if (data.length < 2) return null;
  const max = Math.max(...data.map((d) => d.cubeCount), 1);
  const W = 240;
  const H = 40;
  const pts = data.map((d, i) => {
    const x = (i / (data.length - 1)) * W;
    const y = H - (d.cubeCount / max) * H;
    return `${x},${y}`;
  });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" preserveAspectRatio="none">
      <polyline
        points={pts.join(' ')}
        fill="none"
        stroke="hsl(var(--primary))"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// ── stat pill ─────────────────────────────────────────────────────────────────
function StatPill({
  label,
  value,
  sub,
  positive,
}: {
  label: string;
  value: string;
  sub?: string;
  positive?: boolean;
}) {
  return (
    <div className="flex flex-col items-center rounded-lg border bg-card px-4 py-3 text-center">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span
        className={`mt-1 text-xl font-bold tabular-nums ${
          positive === true
            ? 'text-green-600 dark:text-green-400'
            : positive === false
              ? 'text-red-600 dark:text-red-400'
              : ''
        }`}
      >
        {value}
      </span>
      {sub && <span className="mt-0.5 text-[10px] text-muted-foreground">{sub}</span>}
    </div>
  );
}

// ── format / power label helpers ─────────────────────────────────────────────
const FORMAT_LABELS: Record<string, string> = {
  VINTAGE: 'Vintage',
  LEGACY: 'Legacy',
  MODERN: 'Modern',
  PIONEER: 'Pioneer',
  STANDARD: 'Standard',
  PEASANT: 'Peasant',
  PAUPER: 'Pauper',
  CUSTOM: 'Custom',
};
const POWER_LABELS: Record<string, string> = {
  POWERED: 'Powered',
  UNPOWERED: 'Unpowered',
  BUDGET: 'Budget',
  CASUAL: 'Casual',
};

// ─────────────────────────────────────────────────────────────────────────────
// Page
// ─────────────────────────────────────────────────────────────────────────────
export default function CardPage() {
  const { scryfallId } = useParams<{ scryfallId: string }>();
  const [cubesPage, setCubesPage] = useState(1);

  const { data, isLoading, error } = trpc.cards.getCardPage.useQuery(
    { scryfallId, cubesPage },
    { keepPreviousData: true }
  );

  // ── loading skeleton ──────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="container max-w-6xl py-8">
        <div className="grid gap-8 lg:grid-cols-[280px_1fr]">
          <Skeleton className="aspect-[5/7] w-full rounded-xl" />
          <div className="space-y-4">
            <Skeleton className="h-9 w-64" />
            <Skeleton className="h-5 w-40" />
            <div className="grid grid-cols-3 gap-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-20 rounded-lg" />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="container max-w-6xl py-16 text-center">
        <BookOpen className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
        <p className="text-muted-foreground">Card not found or data unavailable.</p>
        <Button asChild variant="outline" className="mt-4">
          <Link href="/cards/popularity">← Back to Popular Cards</Link>
        </Button>
      </div>
    );
  }

  const {
    card,
    rulings,
    oracleTags,
    inclusionStats,
    inclusionOverTime,
    cubeBreakdown,
    highLiftCards,
    similarCards,
    archetypes,
    combos,
    cubes,
    globalDraftStats,
    owned,
  } = data;

  const usdPrice = (card.prices as any)?.usd
    ? parseFloat((card.prices as any).usd)
    : null;
  const buyUrl = tcgPlayerCardUrl(card.name);
  const scryfallUrl = `https://scryfall.com/card/${(card as any).set ?? ''}/${(card as any).collectorNumber ?? ''}`;

  const fmtPct = (v: number | null) =>
    v != null ? `${(v * 100).toFixed(1)}%` : '—';
  const fmtDelta = (v: number | null) => {
    if (v == null) return '—';
    const pct = (v * 100).toFixed(1);
    return v >= 0 ? `+${pct}%` : `${pct}%`;
  };

  const maxFormatCount = Math.max(...cubeBreakdown.formats.map((f) => f.count), 1);
  const maxSizeCount = Math.max(...cubeBreakdown.sizes.map((s) => s.count), 1);
  const maxPowerCount = Math.max(...cubeBreakdown.powerLevels.map((p) => p.count), 1);

  return (
    <div className="container max-w-6xl py-8">
      {/* Breadcrumb */}
      <nav className="mb-6 flex items-center gap-1 text-sm text-muted-foreground">
        <Link href="/cards/popularity" className="hover:text-foreground">
          Popular Cards
        </Link>
        <span>/</span>
        <span className="text-foreground">{card.name}</span>
      </nav>

      {/* ── Hero: card art + headline stats ────────────────────────────────── */}
      <div className="mb-10 grid gap-8 lg:grid-cols-[280px_1fr]">
        {/* Card art */}
        <div className="relative">
          <MTGCard
            name={card.name}
            imageUrl={card.imageUrl}
            previewImageUrl={card.previewImageUrl}
            manaCost={card.manaCost}
            type={card.type}
            colors={card.colors}
            rarity={card.rarity}
            power={card.power}
            toughness={card.toughness}
            oracleText={card.oracleText}
            showHoverPreview={false}
          />
          {/* Owned badge */}
          {owned && (
            <span className="absolute right-2 top-2 flex items-center gap-1 rounded-full bg-green-600 px-2 py-0.5 text-[11px] font-semibold text-white shadow">
              <CheckCircle2 className="h-3 w-3" /> Owned
            </span>
          )}
        </div>

        {/* Right column */}
        <div className="flex flex-col gap-5">
          {/* Card name + type */}
          <div>
            <h1 className="text-3xl font-bold">{card.name}</h1>
            <p className="mt-1 text-muted-foreground">{card.type}</p>
            {oracleTags.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                {oracleTags.slice(0, 8).map((tag) => (
                  <Badge key={tag} variant="secondary" className="text-[10px]">
                    {tag}
                  </Badge>
                ))}
              </div>
            )}
          </div>

          {/* Headline stats */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <StatPill
              label="Cube Inclusion"
              value={`${(inclusionStats.inclusionRate * 100).toFixed(1)}%`}
              sub={`${inclusionStats.cubeCount.toLocaleString()} / ${inclusionStats.totalPublicCubes.toLocaleString()} cubes`}
            />
            <StatPill
              label="Popularity Rank"
              value={`#${inclusionStats.popularityRank.toLocaleString()}`}
              sub="globally"
            />
            <StatPill
              label="Current Price"
              value={usdPrice != null ? `$${usdPrice.toFixed(2)}` : '—'}
              sub="USD (non-foil)"
            />
            <StatPill
              label="Pick Rate"
              value={fmtPct(globalDraftStats.pickRate)}
              sub={
                globalDraftStats.sampleSize > 0
                  ? `${globalDraftStats.sampleSize} picks`
                  : 'no data'
              }
            />
            <StatPill
              label="Maindeck Rate"
              value={fmtPct(globalDraftStats.maindeckRate)}
            />
            <StatPill
              label="Win Delta"
              value={fmtDelta(globalDraftStats.winRateDelta)}
              positive={
                globalDraftStats.winRateDelta == null
                  ? undefined
                  : globalDraftStats.winRateDelta >= 0
              }
            />
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm">
              <a href={buyUrl} target="_blank" rel="noopener noreferrer">
                <DollarSign className="mr-1.5 h-4 w-4" />
                Buy on TCGPlayer
              </a>
            </Button>
            <Button asChild variant="outline" size="sm">
              <a href={scryfallUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="mr-1.5 h-4 w-4" />
                View on Scryfall
              </a>
            </Button>
          </div>
        </div>
      </div>

      {/* ── Inclusion over time ─────────────────────────────────────────────── */}
      {inclusionOverTime.length > 1 && (
        <section className="mb-8">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <TrendingUp className="h-4 w-4 text-primary" />
                Inclusion Over Time
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-end gap-3">
                <div className="flex-1">
                  <InclusionSparkline data={inclusionOverTime} />
                </div>
                <div className="text-right text-xs text-muted-foreground">
                  <div className="font-medium text-foreground">
                    {inclusionOverTime[inclusionOverTime.length - 1]?.cubeCount ?? 0}
                  </div>
                  <div>
                    {inclusionOverTime[inclusionOverTime.length - 1]?.month ?? ''}
                  </div>
                </div>
              </div>
              <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
                <span>{inclusionOverTime[0]?.month}</span>
                <span>{inclusionOverTime[inclusionOverTime.length - 1]?.month}</span>
              </div>
            </CardContent>
          </Card>
        </section>
      )}

      {/* ── Cube profile breakdown ──────────────────────────────────────────── */}
      {(cubeBreakdown.formats.length > 0 ||
        cubeBreakdown.sizes.length > 0 ||
        cubeBreakdown.powerLevels.length > 0) && (
        <section className="mb-8">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <BarChart3 className="h-4 w-4 text-primary" />
                Cube Profiles
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-6 sm:grid-cols-3">
                {cubeBreakdown.formats.length > 0 && (
                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Format
                    </p>
                    <div className="space-y-1.5">
                      {cubeBreakdown.formats.map((f) => (
                        <MiniBar
                          key={f.format}
                          label={FORMAT_LABELS[f.format] ?? f.format}
                          value={f.count}
                          max={maxFormatCount}
                        />
                      ))}
                    </div>
                  </div>
                )}
                {cubeBreakdown.sizes.length > 0 && (
                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Size
                    </p>
                    <div className="space-y-1.5">
                      {cubeBreakdown.sizes.map((s) => (
                        <MiniBar
                          key={s.bucket}
                          label={s.bucket}
                          value={s.count}
                          max={maxSizeCount}
                        />
                      ))}
                    </div>
                  </div>
                )}
                {cubeBreakdown.powerLevels.length > 0 && (
                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Power Level
                    </p>
                    <div className="space-y-1.5">
                      {cubeBreakdown.powerLevels.map((p) => (
                        <MiniBar
                          key={p.powerLevel}
                          label={POWER_LABELS[p.powerLevel] ?? p.powerLevel}
                          value={p.count}
                          max={maxPowerCount}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </section>
      )}

      {/* ── High-lift (co-occurrence) cards ────────────────────────────────── */}
      {highLiftCards.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold">
            <Layers className="h-5 w-5 text-primary" />
            High-Lift Cards
            <span className="text-sm font-normal text-muted-foreground">
              most frequently cubed alongside {card.name}
            </span>
          </h2>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
            {highLiftCards.map((c) => (
              <div key={c.scryfallId} className="relative">
                <Link href={`/cards/${c.scryfallId}`}>
                  <MTGCard
                    name={c.name}
                    imageUrl={c.imageUrl ?? undefined}
                    previewImageUrl={c.previewImageUrl ?? undefined}
                    manaCost={c.manaCost ?? undefined}
                    type={c.type ?? undefined}
                    colors={c.colors ?? []}
                    rarity={c.rarity ?? undefined}
                    showHoverPreview
                  />
                </Link>
                <div className="mt-0.5 text-center text-[10px] text-muted-foreground">
                  {c.coCount} cubes
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── Similar cards ───────────────────────────────────────────────────── */}
      {similarCards.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold">
            <Sparkles className="h-5 w-5 text-primary" />
            Similar Cards
            <span className="text-sm font-normal text-muted-foreground">
              same colour identity, similar cost
            </span>
          </h2>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
            {similarCards.map((c: any) => (
              <Link key={c.scryfallId} href={`/cards/${c.scryfallId}`}>
                <MTGCard
                  name={c.name}
                  imageUrl={c.imageUrl ?? undefined}
                  previewImageUrl={c.previewImageUrl ?? undefined}
                  manaCost={c.manaCost ?? undefined}
                  type={c.type ?? undefined}
                  colors={c.colors ?? []}
                  rarity={c.rarity ?? undefined}
                  showHoverPreview
                />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ── Archetypes & packages ───────────────────────────────────────────── */}
      {archetypes.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold">
            <Package className="h-5 w-5 text-primary" />
            Common Archetypes &amp; Packages
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {archetypes.map((a) => (
              <Link key={a.id} href={`/lists/${a.id}`}>
                <Card className="h-full cursor-pointer transition-colors hover:bg-muted/50">
                  <CardContent className="p-4">
                    <p className="font-medium leading-tight">{a.name}</p>
                    {a.description && (
                      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                        {a.description}
                      </p>
                    )}
                    <div className="mt-2 flex flex-wrap gap-1">
                      {(a.tags ?? []).slice(0, 4).map((tag: string) => (
                        <Badge key={tag} variant="outline" className="text-[10px]">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ── Combos ─────────────────────────────────────────────────────────── */}
      {combos.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold">
            <Zap className="h-5 w-5 text-primary" />
            Combos
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {combos.map((c) => (
              <Link key={c.id} href={`/interactions/${c.id}`}>
                <Card className="h-full cursor-pointer transition-colors hover:bg-muted/50">
                  <CardContent className="p-4">
                    <div className="flex items-start gap-2">
                      <Badge
                        variant="secondary"
                        className="shrink-0 capitalize text-[10px]"
                      >
                        {c.category ?? 'combo'}
                      </Badge>
                      <p className="font-medium leading-tight">{c.name}</p>
                    </div>
                    {c.description && (
                      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                        {c.description}
                      </p>
                    )}
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ── Cubes containing this card ──────────────────────────────────────── */}
      {cubes.total > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold">
            <Users className="h-5 w-5 text-primary" />
            Cubes Containing This Card
            <Badge variant="secondary">{cubes.total.toLocaleString()}</Badge>
          </h2>
          <div className="overflow-hidden rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-4 py-2 text-left font-medium">Cube</th>
                  <th className="px-4 py-2 text-left font-medium">Owner</th>
                  <th className="px-4 py-2 text-left font-medium">Format</th>
                  <th className="px-4 py-2 text-right font-medium">Size</th>
                  <th className="px-4 py-2 text-left font-medium">Power</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {cubes.items.map((c) => (
                  <tr key={c.cubeId} className="hover:bg-muted/30">
                    <td className="px-4 py-2">
                      <Link
                        href={`/cubes/${c.cubeId}`}
                        className="font-medium hover:underline"
                      >
                        {c.cubeName}
                      </Link>
                    </td>
                    <td className="px-4 py-2 text-muted-foreground">
                      {c.ownerSlug ? (
                        <Link href={`/profile/${c.ownerSlug}`} className="hover:underline">
                          {c.ownerName ?? c.ownerSlug}
                        </Link>
                      ) : (
                        c.ownerName ?? '—'
                      )}
                    </td>
                    <td className="px-4 py-2 text-muted-foreground">
                      {FORMAT_LABELS[c.format] ?? c.format}
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums text-muted-foreground">
                      {c.size}
                    </td>
                    <td className="px-4 py-2">
                      <Badge variant="outline" className="text-[10px]">
                        {POWER_LABELS[c.powerLevel] ?? c.powerLevel}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {cubes.totalPages > 1 && (
            <div className="mt-4 flex items-center justify-center gap-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCubesPage((p) => Math.max(1, p - 1))}
                disabled={cubesPage === 1}
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {cubesPage} of {cubes.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCubesPage((p) => Math.min(cubes.totalPages, p + 1))}
                disabled={cubesPage >= cubes.totalPages}
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </section>
      )}

      {/* ── Rulings ─────────────────────────────────────────────────────────── */}
      {rulings.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold">
            <BookOpen className="h-5 w-5 text-primary" />
            Rulings
          </h2>
          <div className="space-y-2">
            {rulings.map((r: any, i: number) => (
              <Card key={i}>
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground">
                    {r.published_at ?? r.date ?? ''}
                    {r.source && ` · ${r.source}`}
                  </p>
                  <p className="mt-1 text-sm">{r.comment ?? r.text ?? ''}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* ── Legalities ──────────────────────────────────────────────────────── */}
      {card.legalities && Object.keys(card.legalities as object).length > 0 && (
        <section className="mb-8">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Sword className="h-4 w-4 text-primary" />
                Legalities
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {Object.entries(card.legalities as Record<string, string>).map(
                  ([format, status]) => (
                    <div key={format} className="flex items-center gap-1">
                      <Badge
                        variant={status === 'legal' ? 'default' : 'outline'}
                        className={`text-[10px] ${
                          status === 'not_legal' || status === 'banned'
                            ? 'opacity-50'
                            : ''
                        }`}
                      >
                        {format.replace(/_/g, ' ')}
                      </Badge>
                    </div>
                  )
                )}
              </div>
            </CardContent>
          </Card>
        </section>
      )}
    </div>
  );
}
