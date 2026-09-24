'use client';

/**
 * components/cube-health-dashboard.tsx
 * Cube Health Dashboard — analyzes color, curve, archetype, density, and
 * flags problem cards/areas. Computed entirely from the cube's card list.
 */

import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';

interface CubeCard {
  scryfallId: string;
  name: string;
  colors: string[];
  colorIdentity: string[];
  type: string;
  cmc: number;
  oracleText?: string | null;
  rarity: string;
  power?: string | null;
  toughness?: string | null;
}

interface Props {
  cards: CubeCard[];
}

function scoreHealth(checks: { label: string; pass: boolean; weight: number }[]): number {
  const total = checks.reduce((s, c) => s + c.weight, 0);
  const scored = checks.filter((c) => c.pass).reduce((s, c) => s + c.weight, 0);
  return total > 0 ? Math.round((scored / total) * 100) : 0;
}

export function CubeHealthDashboard({ cards }: Props) {
  const analysis = useMemo(() => {
    if (!cards.length) return null;
    const total = cards.length;
    const nonLand = cards.filter((c) => !c.type.toLowerCase().includes('land'));
    const land = cards.filter((c) => c.type.toLowerCase().includes('land'));
    const creatures = cards.filter((c) => c.type.toLowerCase().includes('creature'));

    // Color distribution
    const colorMap: Record<string, number> = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
    for (const card of nonLand) {
      if (card.colors.length === 0) colorMap['C'] = (colorMap['C'] ?? 0) + 1;
      for (const c of card.colors) { if (c in colorMap) colorMap[c] = (colorMap[c] ?? 0) + 1; }
    }
    const colorCounts = Object.entries(colorMap).filter(([, v]) => v > 0);
    const nonColorlessCounts = colorCounts.filter(([k]) => k !== 'C').map(([, v]) => v);
    const maxColor = nonColorlessCounts.length > 0 ? Math.max(...nonColorlessCounts) : 1;
    const minColor = nonColorlessCounts.length > 0 ? Math.min(...nonColorlessCounts) : 1;
    const colorBalance = maxColor > 0 ? minColor / maxColor : 0;

    // Curve
    const curveBuckets: number[] = [0, 0, 0, 0, 0, 0]; // 0, 1, 2, 3, 4, 5+
    for (const card of nonLand) {
      const bucket = Math.min(Math.floor(card.cmc), 5);
      const current = curveBuckets[bucket] ?? 0;
      curveBuckets[bucket] = current + 1;
    }
    const curvePct = curveBuckets.map((n) => Math.round((n / (nonLand.length || 1)) * 100));

    // Density checks
    const creatureDensity = creatures.length / total;
    const landDensity = land.length / total;
    const avgCMC = nonLand.reduce((s, c) => s + c.cmc, 0) / (nonLand.length || 1);

    // Archetype detection (simple keyword heuristics)
    const aggro = cards.filter((c) => (c.oracleText ?? '').match(/\b(haste|first strike|double strike|menace)\b/i)).length;
    const control = cards.filter((c) => (c.oracleText ?? '').match(/\b(counter|destroy|exile|wrath|board clear)\b/i)).length;
    const combo = cards.filter((c) => (c.oracleText ?? '').match(/\b(tutor|infinite|loop|each time|whenever)\b/i)).length;
    const ramp = cards.filter((c) => (c.oracleText ?? '').match(/\b(search.*land|add.*mana|treasure|mana rock)\b/i)).length;

    const checks = [
      { label: 'Color Balance', pass: colorBalance >= 0.7, weight: 2 },
      { label: 'Creature Density 25–45%', pass: creatureDensity >= 0.25 && creatureDensity <= 0.45, weight: 2 },
      { label: 'Land Count 10–20%', pass: landDensity >= 0.10 && landDensity <= 0.20, weight: 1 },
      { label: 'Avg CMC < 3.5', pass: avgCMC < 3.5, weight: 1 },
      { label: 'Has Aggro Support', pass: aggro >= 8, weight: 1 },
      { label: 'Has Control Support', pass: control >= 8, weight: 1 },
    ];
    const healthScore = scoreHealth(checks);

    const alerts: { type: 'warning' | 'info'; text: string }[] = [];
    if (colorBalance < 0.7) alerts.push({ type: 'warning', text: `Color imbalance detected — largest color has ${maxColor} cards vs smallest at ${minColor}` });
    if (creatureDensity < 0.25) alerts.push({ type: 'warning', text: `Low creature density (${Math.round(creatureDensity * 100)}%) — drafters may struggle to build beatdown` });
    if (creatureDensity > 0.5) alerts.push({ type: 'warning', text: `High creature density (${Math.round(creatureDensity * 100)}%) — consider adding more interaction` });
    if (avgCMC > 3.5) alerts.push({ type: 'warning', text: `High average CMC (${avgCMC.toFixed(2)}) — games may stall or become mana-flood heavy` });
    if (land.length < total * 0.10) alerts.push({ type: 'info', text: 'Low land count — drafters will need more fixing sources' });

    return { total, nonLandCount: nonLand.length, landCount: land.length, creatureCount: creatures.length, colorMap, colorBalance, curveBuckets, curvePct, avgCMC, creatureDensity, landDensity, healthScore, checks, alerts, archetypes: { aggro, control, combo, ramp } };
  }, [cards]);

  if (!analysis) return null;

  const COLOR_NAMES: Record<string, string> = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green', C: 'Colorless' };
  const COLOR_BAR: Record<string, string> = { W: 'bg-yellow-200', U: 'bg-blue-400', B: 'bg-zinc-700', R: 'bg-red-500', G: 'bg-green-600', C: 'bg-gray-400' };
  const maxColorCount = Math.max(...Object.values(analysis.colorMap), 1);
  const maxCurveBucket = Math.max(...analysis.curveBuckets, 1);

  const scoreColor = analysis.healthScore >= 80 ? 'text-green-600' : analysis.healthScore >= 60 ? 'text-yellow-600' : 'text-red-600';

  return (
    <div className="space-y-6">
      {/* Overall health score */}
      <Card>
        <CardContent className="pt-5 pb-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-semibold">Overall Cube Health</span>
            <span className={`text-2xl font-bold ${scoreColor}`}>{analysis.healthScore}/100</span>
          </div>
          <Progress value={analysis.healthScore} className="h-3" />
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {analysis.checks.map((check) => (
              <div key={check.label} className="flex items-center gap-1.5 text-xs">
                {check.pass ? <CheckCircle2 className="h-3.5 w-3.5 text-green-500 shrink-0" /> : <AlertTriangle className="h-3.5 w-3.5 text-yellow-500 shrink-0" />}
                <span className={check.pass ? '' : 'text-muted-foreground'}>{check.label}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Alerts */}
      {analysis.alerts.length > 0 && (
        <div className="space-y-2">
          {analysis.alerts.map((a, i) => (
            <Alert key={i} variant={a.type === 'warning' ? 'destructive' : 'default'} className="py-3">
              <AlertDescription className="text-sm">{a.text}</AlertDescription>
            </Alert>
          ))}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {/* Headline stats */}
        <Card>
          <CardHeader><CardTitle className="text-sm">Composition</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {[
              ['Total cards', analysis.total],
              ['Non-lands', analysis.nonLandCount],
              ['Lands / Fixing', analysis.landCount],
              ['Creatures', `${analysis.creatureCount} (${Math.round(analysis.creatureDensity * 100)}%)`],
              ['Avg. CMC', analysis.avgCMC.toFixed(2)],
            ].map(([label, value]) => (
              <div key={String(label)} className="flex justify-between">
                <span className="text-muted-foreground">{label}</span><span className="font-medium">{value}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Archetype density */}
        <Card>
          <CardHeader><CardTitle className="text-sm">Archetype Support</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {[
              { label: 'Aggro', count: analysis.archetypes.aggro },
              { label: 'Control', count: analysis.archetypes.control },
              { label: 'Combo', count: analysis.archetypes.combo },
              { label: 'Ramp', count: analysis.archetypes.ramp },
            ].map(({ label, count }) => {
              const pct = Math.round((count / (analysis.total || 1)) * 100);
              return (
                <div key={label} className="flex items-center gap-3">
                  <span className="w-16 shrink-0 text-xs text-muted-foreground">{label}</span>
                  <div className="h-3 flex-1 bg-muted overflow-hidden rounded">
                    <div className="h-full bg-primary rounded transition-all" style={{ width: `${Math.min(100, pct * 5)}%` }} />
                  </div>
                  <span className="w-6 text-right text-xs text-muted-foreground">{count}</span>
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* Color balance */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm">Color Balance</CardTitle>
              <Badge variant={analysis.colorBalance >= 0.7 ? 'default' : 'destructive'}>
                {Math.round(analysis.colorBalance * 100)}% balance
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {Object.entries(analysis.colorMap).filter(([, v]) => v > 0).map(([color, count]) => (
              <div key={color} className="flex items-center gap-3">
                <span className="w-14 shrink-0 text-xs text-muted-foreground">{COLOR_NAMES[color]}</span>
                <div className="h-3 flex-1 bg-muted overflow-hidden rounded">
                  <div className={`h-full ${COLOR_BAR[color]} rounded transition-all`} style={{ width: `${Math.round((count / maxColorCount) * 100)}%` }} />
                </div>
                <span className="w-6 text-right text-xs text-muted-foreground">{count}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Mana curve */}
        <Card>
          <CardHeader><CardTitle className="text-sm">Mana Curve (non-lands)</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {analysis.curveBuckets.map((count, i) => (
              <div key={i} className="flex items-center gap-3">
                <span className="w-6 shrink-0 text-xs text-muted-foreground text-right">{i === 5 ? '5+' : i}</span>
                <div className="h-3 flex-1 bg-muted overflow-hidden rounded">
                  <div className="h-full bg-primary rounded transition-all" style={{ width: `${Math.round((count / maxCurveBucket) * 100)}%` }} />
                </div>
                <span className="w-8 text-right text-xs text-muted-foreground">{count} <span className="hidden sm:inline">({analysis.curvePct[i]}%)</span></span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
