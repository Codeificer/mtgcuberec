'use client';

/**
 * components/mana-base-analysis.tsx
 * Mana Base Analysis — counts land types, fixing sources, rocks/dorks, and
 * scores fixing quality.
 */

import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface CubeCard {
  scryfallId: string;
  name: string;
  type: string;
  oracleText?: string | null;
  colors: string[];
  colorIdentity: string[];
  cmc: number;
}

interface Props { cards: CubeCard[] }

const FETCH_LANDS = ['Flooded Strand', 'Polluted Delta', 'Bloodstained Mire', 'Wooded Foothills', 'Windswept Heath', 'Scalding Tarn', 'Verdant Catacombs', 'Arid Mesa', 'Misty Rainforest', 'Marsh Flats', 'Fabled Passage', 'Evolving Wilds', 'Terramorphic Expanse'];
const SHOCK_LANDS = ['Steam Vents', 'Sacred Foundry', 'Overgrown Tomb', 'Temple Garden', 'Godless Shrine', 'Breeding Pool', 'Blood Crypt', 'Stomping Ground', 'Hallowed Fountain', 'Watery Grave'];

export function ManaBaseAnalysis({ cards }: Props) {
  const analysis = useMemo(() => {
    const all = cards;
    const isLand = (c: CubeCard) => c.type.toLowerCase().includes('land');
    const isCreature = (c: CubeCard) => c.type.toLowerCase().includes('creature');
    const text = (c: CubeCard) => c.oracleText?.toLowerCase() ?? '';

    const lands = all.filter(isLand);
    const basics = lands.filter((c) => c.type.toLowerCase().includes('basic'));
    const utilityLands = lands.filter((c) => !c.type.toLowerCase().includes('basic') && !text(c).match(/add {[wubrgc]}/));
    const fixingLands = lands.filter((c) => text(c).match(/add (\{[wubrgc]\}.*){2,}|choose a color|any color|add one mana of any color/));
    const fetches = lands.filter((c) => FETCH_LANDS.includes(c.name) || text(c).match(/search your library for a.*land card/));
    const shocks = lands.filter((c) => SHOCK_LANDS.includes(c.name));
    const duals = lands.filter((c) => !basics.includes(c) && text(c).match(/enters.*untapped|doesn't enter.*tapped/i) && fixingLands.includes(c));
    const tappedLands = fixingLands.filter((c) => text(c).match(/enters.*tapped|comes into play tapped/i) && !text(c).match(/enters.*untapped/i));

    const rocks = all.filter((c) => !isLand(c) && !isCreature(c) && text(c).match(/add \{[wubrgc]\}|add.*mana|mana rock/));
    const dorks = all.filter((c) => isCreature(c) && text(c).match(/tap.*add \{[wubrgc]\}|tap.*add.*mana/));
    const treasures = all.filter((c) => text(c).match(/treasure token|create.*treasure/));

    // Color source analysis
    const colorSources: Record<string, number> = { W: 0, U: 0, B: 0, R: 0, G: 0 };
    for (const card of [...fixingLands, ...rocks, ...dorks]) {
      for (const color of card.colorIdentity) {
        if (color in colorSources) colorSources[color] = (colorSources[color] ?? 0) + 1;
      }
    }

    // Fixing score: 0-100
    const totalFixing = fixingLands.length + rocks.length + dorks.length;
    const fixingPct = all.length > 0 ? totalFixing / all.length : 0;
    const untappedRatio = fixingLands.length > 0 ? (fixingLands.length - tappedLands.length) / fixingLands.length : 1;
    const fixingScore = Math.round((fixingPct * 60 + untappedRatio * 40) * 100);
    const quality = fixingScore >= 80 ? 'Excellent' : fixingScore >= 60 ? 'Good' : fixingScore >= 40 ? 'Fair' : 'Poor';

    // Recommendations
    const recs: string[] = [];
    if (fixingLands.length < 10) recs.push('Add more dual or fixing lands (target: 10+)');
    if (fetches.length < 3) recs.push('Consider more fetchlands for improved consistency');
    if (tappedLands.length > fixingLands.length * 0.5) recs.push('Too many tapped lands can slow the format — add untapped duals');
    if (rocks.length + dorks.length < 5) recs.push('Low ramp count — consider mana rocks/dorks for midrange/control support');

    return { lands: lands.length, basics: basics.length, fixingLands: fixingLands.length, utilityLands: utilityLands.length, fetches: fetches.length, shocks: shocks.length, duals: duals.length, tappedLands: tappedLands.length, rocks: rocks.length, dorks: dorks.length, treasures: treasures.length, colorSources, fixingScore, quality, recs, totalFixing };
  }, [cards]);

  const COLOR_LABELS: Record<string, string> = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green' };
  const COLOR_BAR: Record<string, string> = { W: 'bg-yellow-200', U: 'bg-blue-400', B: 'bg-zinc-700', R: 'bg-red-500', G: 'bg-green-600' };
  const maxColorSrc = Math.max(...Object.values(analysis.colorSources), 1);

  const scoreColor = analysis.fixingScore >= 80 ? 'text-green-600' : analysis.fixingScore >= 60 ? 'text-yellow-600' : 'text-red-600';

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="pt-5 pb-4">
          <div className="flex items-center justify-between mb-2">
            <span className="font-semibold">Fixing Quality Score</span>
            <div className="flex items-center gap-2">
              <span className={`text-2xl font-bold ${scoreColor}`}>{analysis.fixingScore}</span>
              <Badge variant="outline">{analysis.quality}</Badge>
            </div>
          </div>
          <Progress value={analysis.fixingScore} className="h-2" />
        </CardContent>
      </Card>

      {analysis.recs.length > 0 && (
        <div className="space-y-2">
          {analysis.recs.map((rec, i) => (
            <Alert key={i}><AlertDescription className="text-sm">💡 {rec}</AlertDescription></Alert>
          ))}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-sm">Land Breakdown</CardTitle></CardHeader>
          <CardContent className="text-sm space-y-1.5">
            {[
              ['Total lands', analysis.lands],
              ['Basic lands', analysis.basics],
              ['Fixing lands', analysis.fixingLands],
              ['Fetchlands', analysis.fetches],
              ['Shocklands', analysis.shocks],
              ['Tapped sources', analysis.tappedLands],
              ['Utility lands', analysis.utilityLands],
            ].map(([l, v]) => (
              <div key={String(l)} className="flex justify-between">
                <span className="text-muted-foreground">{l}</span><span className="font-medium">{v}</span>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm">Mana Production</CardTitle></CardHeader>
          <CardContent className="text-sm space-y-1.5">
            {[
              ['Mana rocks', analysis.rocks],
              ['Mana dorks', analysis.dorks],
              ['Treasure sources', analysis.treasures],
              ['Total fixing sources', analysis.totalFixing],
            ].map(([l, v]) => (
              <div key={String(l)} className="flex justify-between">
                <span className="text-muted-foreground">{l}</span><span className="font-medium">{v}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader><CardTitle className="text-sm">Colored Source Analysis</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {Object.entries(analysis.colorSources).filter(([, v]) => v > 0).map(([color, count]) => (
              <div key={color} className="flex items-center gap-3">
                <span className="w-14 shrink-0 text-xs text-muted-foreground">{COLOR_LABELS[color]}</span>
                <div className="h-3 flex-1 bg-muted overflow-hidden rounded">
                  <div className={`h-full ${COLOR_BAR[color]} rounded`} style={{ width: `${Math.round((count / maxColorSrc) * 100)}%` }} />
                </div>
                <span className="w-6 text-right text-xs text-muted-foreground">{count}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
