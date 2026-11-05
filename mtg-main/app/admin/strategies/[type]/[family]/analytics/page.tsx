'use client';

/**
 * Strategy A/B test analytics page.
 * URL: /admin/strategies/[type]/[family]/analytics
 *
 * Shows:
 *  - Per-version summary table (runs, wins, ties, losses, win %, good/bad totals)
 *  - Score-over-time SVG line chart per version
 *  - Per-test detail table with latest run scores and winner
 */

import { useParams } from 'next/navigation';
import Link from 'next/link';
import { trpc } from '@/lib/trpc/client';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ArrowLeft,
  BarChart2,
  FlaskConical,
  ThumbsUp,
  ThumbsDown,
  Trophy,
  Handshake,
  Clock,
} from 'lucide-react';

// ── Colour palette per strategy key index ─────────────────────────────────────

const SERIES_COLORS = [
  '#3b82f6', // blue
  '#10b981', // emerald
  '#f59e0b', // amber
  '#ef4444', // red
  '#8b5cf6', // violet
  '#ec4899', // pink
];

function keyColor(keys: string[], key: string) {
  return SERIES_COLORS[keys.indexOf(key) % SERIES_COLORS.length] ?? '#888';
}

// ── Win-rate bar ───────────────────────────────────────────────────────────────

function WinRateBar({ wins, ties, losses }: { wins: number; ties: number; losses: number }) {
  const total = wins + ties + losses;
  if (total === 0) return <span className="text-xs text-muted-foreground">—</span>;
  const wp = Math.round((wins / total) * 100);
  const tp = Math.round((ties / total) * 100);
  const lp = 100 - wp - tp;
  return (
    <div className="flex items-center gap-2">
      <div className="flex h-2 w-24 rounded-full overflow-hidden bg-muted">
        {wp > 0 && <div style={{ width: `${wp}%`, background: '#f59e0b' }} />}
        {tp > 0 && <div style={{ width: `${tp}%`, background: '#60a5fa' }} />}
        {lp > 0 && <div style={{ width: `${lp}%`, background: '#e5e7eb' }} />}
      </div>
      <span className="text-xs tabular-nums">{wp}%</span>
    </div>
  );
}

// ── SVG score-over-time chart ─────────────────────────────────────────────────

function ScoreChart({
  timeline,
  keys,
}: {
  timeline: { ranAt: string; strategyKey: string; good: number; bad: number }[];
  keys: string[];
}) {
  if (timeline.length === 0) {
    return (
      <div className="flex items-center justify-center h-40 text-xs text-muted-foreground">
        No run data yet.
      </div>
    );
  }

  const W = 600, H = 160, PAD = { t: 12, r: 16, b: 32, l: 36 };
  const innerW = W - PAD.l - PAD.r;
  const innerH = H - PAD.t - PAD.b;

  // Group timeline by key → sorted entries
  const byKey: Record<string, { x: number; y: number }[]> = {};
  for (const k of keys) byKey[k] = [];

  // Map each unique date to an x position
  const dates = [...new Set(timeline.map(e => e.ranAt))].sort();
  const xOf = (d: string) => dates.length === 1 ? innerW / 2 : (dates.indexOf(d) / (dates.length - 1)) * innerW;

  // Use "good" count as y value (higher = better)
  const allY = timeline.map(e => e.good);
  const maxY = Math.max(...allY, 1);

  for (const e of timeline) {
    const x = xOf(e.ranAt);
    const y = innerH - (e.good / maxY) * innerH;
    byKey[e.strategyKey]?.push({ x, y });
  }

  // Y axis labels
  const yTicks = [0, Math.round(maxY / 2), maxY];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" style={{ maxHeight: 200 }}>
      {/* Y-axis grid lines + labels */}
      {yTicks.map(tick => {
        const y = PAD.t + innerH - (tick / maxY) * innerH;
        return (
          <g key={tick}>
            <line x1={PAD.l} y1={y} x2={PAD.l + innerW} y2={y} stroke="#e5e7eb" strokeWidth={0.5} />
            <text x={PAD.l - 4} y={y + 3} textAnchor="end" fontSize={8} fill="#9ca3af">{tick}</text>
          </g>
        );
      })}

      {/* X-axis date labels — show first, middle, last */}
      {[0, Math.floor(dates.length / 2), dates.length - 1].filter((v, i, a) => a.indexOf(v) === i).map(i => {
        const x = PAD.l + xOf(dates[i] ?? '');
        const label = dates[i] ? new Date(dates[i]).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';
        return (
          <text key={i} x={x} y={H - 4} textAnchor="middle" fontSize={7} fill="#9ca3af">{label}</text>
        );
      })}

      {/* Series lines */}
      {keys.map(k => {
        const pts = byKey[k] ?? [];
        if (pts.length < 2) return null;
        const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${PAD.l + p.x},${PAD.t + p.y}`).join(' ');
        return (
          <path key={k} d={d} fill="none" stroke={keyColor(keys, k)} strokeWidth={1.5} strokeLinejoin="round" />
        );
      })}

      {/* Dots for single-point series */}
      {keys.map(k => {
        const pts = byKey[k] ?? [];
        return pts.map((p, i) => (
          <circle key={i} cx={PAD.l + p.x} cy={PAD.t + p.y} r={2.5} fill={keyColor(keys, k)} />
        ));
      })}
    </svg>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function StrategyAnalyticsPage() {
  const params       = useParams<{ type: string; family: string }>();
  const strategyType = decodeURIComponent(params.type);
  const family       = decodeURIComponent(params.family);

  const { data, isLoading } = trpc.admin.getStrategyAnalytics.useQuery(
    { strategyType, family },
  );

  const perKey       = data?.perKey       ?? [];
  const scoreTimeline = data?.scoreTimeline ?? [];
  const testSummaries = data?.testSummaries ?? [];
  const keys          = data?.keys          ?? [];

  return (
    <div className="min-h-screen bg-background">
      {/* Nav */}
      <div className="border-b bg-card sticky top-0 z-10">
        <div className="max-w-[1400px] mx-auto px-4 md:px-8 py-3 flex items-center gap-3">
          <Link
            href={`/admin/strategies/${encodeURIComponent(strategyType)}/${encodeURIComponent(family)}/ab-test`}
            className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to A/B Test
          </Link>
          <span className="text-muted-foreground">/</span>
          <div className="flex items-center gap-2">
            <BarChart2 className="h-4 w-4 text-muted-foreground" />
            <span className="font-semibold text-sm capitalize">{family.replace(/-/g, ' ')} Analytics</span>
            <Badge variant="secondary" className="text-xs capitalize">{strategyType}</Badge>
          </div>
          {data && (
            <span className="ml-auto text-xs text-muted-foreground">
              {data.testCount} test{data.testCount !== 1 ? 's' : ''} · {scoreTimeline.length} runs
            </span>
          )}
        </div>
      </div>

      <div className="max-w-[1400px] mx-auto px-4 md:px-8 py-6 space-y-6">

        {isLoading && (
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-32 w-full rounded-xl" />)}
          </div>
        )}

        {!isLoading && keys.length === 0 && (
          <div className="rounded-xl border border-dashed py-20 text-center text-muted-foreground">
            <FlaskConical className="h-8 w-8 mx-auto mb-3 opacity-30" />
            <p className="text-sm">No test runs found for this family.</p>
            <p className="text-xs mt-1">
              Run some A/B tests and save your results — analytics will appear here.
            </p>
          </div>
        )}

        {!isLoading && keys.length > 0 && (
          <>
            {/* ── Version summary table ── */}
            <div className="rounded-xl border bg-card overflow-hidden">
              <div className="px-5 py-3.5 border-b bg-muted/30 flex items-center gap-2">
                <Trophy className="h-4 w-4 text-muted-foreground" />
                <span className="font-semibold text-sm">Version Performance</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/20">
                      <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">Strategy</th>
                      <th className="px-4 py-2.5 text-right text-xs font-medium text-muted-foreground">Runs</th>
                      <th className="px-4 py-2.5 text-right text-xs font-medium text-muted-foreground">Wins</th>
                      <th className="px-4 py-2.5 text-right text-xs font-medium text-muted-foreground">Ties</th>
                      <th className="px-4 py-2.5 text-right text-xs font-medium text-muted-foreground">Losses</th>
                      <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">Win rate</th>
                      <th className="px-4 py-2.5 text-right text-xs font-medium text-muted-foreground">
                        <ThumbsUp className="h-3 w-3 inline" /> Total
                      </th>
                      <th className="px-4 py-2.5 text-right text-xs font-medium text-muted-foreground">
                        <ThumbsDown className="h-3 w-3 inline" /> Total
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {perKey.map((row: any) => (
                      <tr key={row.key} className="hover:bg-muted/10 transition-colors">
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2">
                            <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: keyColor(keys, row.key) }} />
                            <span className="font-mono text-xs font-medium">{row.key}</span>
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-xs text-muted-foreground">{row.runs}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-xs">
                          <span className="text-yellow-600 font-medium">{row.wins}</span>
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-xs">
                          <span className="text-blue-500 font-medium">{row.ties}</span>
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-xs text-muted-foreground">{row.losses}</td>
                        <td className="px-4 py-2.5">
                          <WinRateBar wins={row.wins} ties={row.ties} losses={row.losses} />
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-xs text-green-600 font-medium">{row.goodTotal}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-xs text-red-500 font-medium">{row.badTotal}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* ── Score over time chart ── */}
            <div className="rounded-xl border bg-card overflow-hidden">
              <div className="px-5 py-3.5 border-b bg-muted/30 flex items-center gap-2">
                <BarChart2 className="h-4 w-4 text-muted-foreground" />
                <span className="font-semibold text-sm">Good Cards Over Time</span>
                <span className="text-xs text-muted-foreground">per run</span>
                {/* Legend */}
                <div className="ml-auto flex items-center gap-3">
                  {keys.map(k => (
                    <div key={k} className="flex items-center gap-1.5">
                      <div className="w-3 h-0.5 rounded" style={{ background: keyColor(keys, k) }} />
                      <span className="text-xs text-muted-foreground font-mono">{k}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="p-4">
                <ScoreChart timeline={scoreTimeline as any} keys={keys} />
              </div>
            </div>

            {/* ── Per-test summary table ── */}
            <div className="rounded-xl border bg-card overflow-hidden">
              <div className="px-5 py-3.5 border-b bg-muted/30 flex items-center gap-2">
                <FlaskConical className="h-4 w-4 text-muted-foreground" />
                <span className="font-semibold text-sm">Test Cases</span>
                <Badge variant="secondary" className="text-xs">{testSummaries.length}</Badge>
              </div>
              {testSummaries.length === 0 && (
                <p className="px-5 py-4 text-xs text-muted-foreground">No saved tests.</p>
              )}
              {testSummaries.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/20">
                        <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">Test</th>
                        <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">Target card</th>
                        <th className="px-4 py-2.5 text-right text-xs font-medium text-muted-foreground">Runs</th>
                        <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">Last winner</th>
                        <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">Last scores</th>
                        <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">Last ran</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {(testSummaries as any[]).map((t: any) => (
                        <tr key={t.testId} className="hover:bg-muted/10 transition-colors">
                          <td className="px-4 py-2.5">
                            <p className="text-xs font-medium leading-tight">{t.testName}</p>
                            {t.description && (
                              <p className="text-[10px] text-muted-foreground mt-0.5 truncate max-w-[160px]">{t.description}</p>
                            )}
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="flex items-center gap-2">
                              {t.targetImage && (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={t.targetImage} alt={t.targetName ?? ''} className="w-6 h-8 object-cover object-top rounded border border-border shrink-0" />
                              )}
                              <span className="text-xs truncate max-w-[120px]">{t.targetName ?? '—'}</span>
                            </div>
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums text-xs text-muted-foreground">{t.runCount}</td>
                          <td className="px-4 py-2.5">
                            {t.lastWinner === 'tie' && (
                              <span className="flex items-center gap-1 text-xs text-blue-500 font-medium"><Handshake className="h-3 w-3" />Tie</span>
                            )}
                            {t.lastWinner && t.lastWinner !== 'tie' && (
                              <span className="flex items-center gap-1 text-xs text-yellow-600 font-medium"><Trophy className="h-3 w-3" />{t.lastWinner}</span>
                            )}
                            {!t.lastWinner && <span className="text-xs text-muted-foreground">—</span>}
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              {Object.entries(t.lastScores as Record<string, { good: number; bad: number }>).map(([k, s]) => (
                                <div key={k} className="flex items-center gap-1 text-[10px]">
                                  <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: keyColor(keys, k) }} />
                                  <span className="font-mono text-muted-foreground">{k.split('-').pop()}</span>
                                  <span className="text-green-600">{s.good}↑</span>
                                  <span className="text-red-500">{s.bad}↓</span>
                                </div>
                              ))}
                              {Object.keys(t.lastScores).length === 0 && <span className="text-xs text-muted-foreground">—</span>}
                            </div>
                          </td>
                          <td className="px-4 py-2.5">
                            {t.lastRanAt ? (
                              <span className="text-xs text-muted-foreground flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {new Date(t.lastRanAt).toLocaleDateString()}
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground">Never</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
