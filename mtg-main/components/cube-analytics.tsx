'use client';

/**
 * components/cube-analytics.tsx — Enhanced Analytics
 *
 * Two sections:
 *  1. Card composition stats (derived from the already-fetched card list):
 *       - Headline numbers (total, non-land, lands, avg CMC)
 *       - Full mana curve, Creature curve, Non-creature curve
 *       - Color identity (colour-coded), Card types, Rarity split
 *       - Avg. CMC by color, Top oracle-text keywords
 *       - Power/Toughness distribution, Top sets, Release-year breakdown
 *  2. Page traffic — Umami pageview data via AnalyticsDashboard (existing).
 */

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { trpc } from '@/lib/trpc/client';
import { AnalyticsDashboard } from '@/components/analytics-dashboard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { ExternalLink, BarChart2, PieChart, TrendingUp } from 'lucide-react';

const RARITY_STYLES: Record<string, string> = {
  common: 'bg-gray-400',
  uncommon: 'bg-slate-500',
  rare: 'bg-yellow-500',
  mythic: 'bg-orange-500',
};

const COLOR_LABEL: Record<string, string> = {
  W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green', C: 'Colorless',
};

const COLOR_BAR: Record<string, string> = {
  W: 'bg-yellow-200', U: 'bg-blue-400', B: 'bg-zinc-700',
  R: 'bg-red-500', G: 'bg-green-600', C: 'bg-gray-400',
};

// Tailwind fill colours mapped for SVG (must use inline style hex, not class)
const COLOR_HEX: Record<string, string> = {
  W: '#fef08a', U: '#60a5fa', B: '#3f3f46',
  R: '#ef4444', G: '#16a34a', C: '#9ca3af',
};

const RARITY_HEX: Record<string, string> = {
  common: '#9ca3af', uncommon: '#64748b', rare: '#eab308', mythic: '#f97316',
};

// Palette for charts without a pre-assigned colour
const CHART_PALETTE = [
  '#6366f1', '#ec4899', '#14b8a6', '#f59e0b', '#10b981',
  '#3b82f6', '#8b5cf6', '#ef4444', '#06b6d4', '#84cc16',
  '#f97316', '#a855f7', '#0ea5e9', '#22d3ee', '#e879f9',
];

// ── MTG rules definitions ─────────────────────────────────────────────────────

const MTG_DEFINITIONS: Record<string, string> = {
  creature:     'A permanent type. Creatures attack and block. They have power (damage dealt) and toughness (damage to destroy). Creatures with summoning sickness can\'t attack or use tap abilities until your next turn.',
  instant:      'A spell you can cast at any time, including during an opponent\'s turn or in response to another spell or ability. Goes to the graveyard after resolving.',
  sorcery:      'A spell you can only cast during your main phase when the stack is empty. Goes to the graveyard after resolving.',
  enchantment:  'A permanent type that represents persistent magical effects. Auras attach to other permanents; other enchantments have global or triggered effects.',
  artifact:     'A permanent type representing magical objects. Most artifacts are colorless and can be played in any deck. Equipment is a subtype that attaches to creatures.',
  planeswalker: 'A permanent type representing powerful allies. They enter with loyalty counters; you can activate one loyalty ability per turn. Opponents can attack them directly.',
  land:         'A permanent type that produces mana. You may play one land per turn. Basic lands (Plains, Island, Swamp, Mountain, Forest) produce a single color of mana.',
  battle:       'A permanent type introduced in March of the Machine. Battles enter defended by an opponent and are attacked by its controller. Defeating a battle exiles it and lets you cast its back face.',
  tribal:       'A card subtype (not a permanent type) that grants a card type to a non-creature spell, allowing it to interact with creature subtypes.',
  common:       'The most frequently printed rarity, indicated by a black set symbol. Common cards form the foundation of limited formats and are easy to obtain.',
  uncommon:     'The second most frequent rarity, indicated by a silver set symbol. Uncommons provide stronger effects than commons and appear roughly 1-in-3 in booster packs.',
  rare:         'A high-impact rarity, indicated by a gold set symbol. Rares appear once per booster pack and include many powerful or build-around cards.',
  mythic:       'The rarest rarity in a standard set, indicated by an orange/red set symbol. Approximately 1-in-8 rares are replaced by a mythic rare in booster packs.',
  white:        'White mana (Plains). White excels at small efficient creatures, removal, life gain, and weenie strategies. Represents order, law, and community.',
  blue:         'Blue mana (Island). Blue excels at card draw, counterspells, and manipulation. Represents knowledge, control, and perfection.',
  black:        'Black mana (Swamp). Black excels at removal, discard, and reanimation at a cost. Represents power, ambition, and death.',
  red:          'Red mana (Mountain). Red excels at fast creatures, burn spells, and aggression. Represents chaos, freedom, and emotion.',
  green:        'Green mana (Forest). Green excels at mana ramp, large creatures, and fighting. Represents nature, growth, and interdependence.',
  colorless:    'Cards with no colored mana symbols in their cost. Includes Wastes (colorless land), Eldrazi, and many artifacts. Colorless mana {C} can only be paid with colorless sources.',
  flying:         'This creature can only be blocked by creatures with flying or reach.',
  trample:        'If this creature would deal enough damage to destroy all blockers, excess damage is dealt to the defending player or planeswalker.',
  lifelink:       'Damage dealt by this creature also causes its controller to gain that much life.',
  deathtouch:     'Any amount of damage this creature deals to another creature is enough to destroy it.',
  haste:          'This creature can attack and use tap abilities the turn it enters the battlefield, ignoring summoning sickness.',
  vigilance:      'Attacking with this creature does not cause it to tap.',
  reach:          'This creature can block creatures with flying.',
  'first strike':   'This creature deals its combat damage before creatures without first strike.',
  'double strike':  'This creature deals both first-strike and regular combat damage, hitting twice per combat.',
  menace:         'This creature can only be blocked by two or more creatures.',
  flash:          'You may cast this spell any time you could cast an instant.',
  hexproof:       'This permanent cannot be the target of spells or abilities your opponents control.',
  indestructible: 'This permanent cannot be destroyed by damage or effects that say "destroy." It can still be exiled, sacrificed, or bounced.',
  ward:           'Whenever this permanent becomes the target of a spell or ability an opponent controls, that player must pay an additional cost or the spell/ability is countered.',
  protection:     'This permanent can\'t be Damaged, Enchanted/Equipped, Blocked, or Targeted by the specified quality. Acronym: DEBT.',
  shroud:         'This permanent cannot be the target of any spells or abilities (including your own).',
  defender:       'This creature cannot attack.',
  prowess:        'Whenever you cast a noncreature spell, this creature gets +1/+1 until end of turn.',
  convoke:        'Your creatures can help cast this spell. Each creature you tap while casting pays for {1} or one mana of that creature\'s color.',
  delve:          'Each card you exile from your graveyard while casting this spell pays for {1}.',
  scry:           'Look at the top N cards of your library. Put any number of them on the bottom in any order, and the rest on top in any order.',
  surveil:        'Look at the top N cards of your library. Put any number into your graveyard and the rest on top in any order.',
  draw:           'Card draw moves the top card of your library to your hand. "Draw a card" is a fundamental effect that generates card advantage.',
  discard:        'Move a card from your hand to your graveyard. Some discard is random ("discard at random"), some is chosen by you, and some by an opponent.',
  exile:          'Move a card to the exile zone (outside the game). Exiled cards are generally inaccessible unless a specific effect retrieves them.',
  destroy:        'Move a permanent from the battlefield to its owner\'s graveyard. Indestructible permanents cannot be destroyed.',
  counter:        'A countered spell or ability is removed from the stack and put into its owner\'s graveyard (or exile for abilities) without resolving.',
  token:          'A permanent created by a spell or ability that isn\'t represented by a card from a player\'s deck. Tokens cease to exist when they leave the battlefield.',
  treasure:       'A colorless artifact token with "{T}, Sacrifice this artifact: Add one mana of any color." Used for temporary mana fixing and ramp.',
  clue:           'A colorless artifact token with "{2}, Sacrifice this artifact: Draw a card." Produced by Investigate effects.',
  food:           'A colorless artifact token with "{2}, {T}, Sacrifice this artifact: You gain 3 life." Produced by various green and white cards.',
  energy:         'A resource tracked with energy counters ({E}). Gained from certain cards and spent on other effects. Not tied to the stack or phases.',
};

// ── MTG set info ──────────────────────────────────────────────────────────────

const SET_INFO: Record<string, { name: string; type: string; year: string }> = {
  sld:  { name: 'Secret Lair Drop',                                  type: 'Box Set',            year: '2019' },
  plst: { name: 'The List',                                          type: 'Reprint Set',         year: '2020' },
  prm:  { name: 'Magic Online Promos',                               type: 'Promo',               year: '2002' },
  clb:  { name: 'Commander Legends: Battle for Baldur\'s Gate',      type: 'Draft Innovation',    year: '2022' },
  hbg:  { name: 'Alchemy Horizons: Baldur\'s Gate',                  type: 'Alchemy',             year: '2022' },
  khm:  { name: 'Kaldheim',                                          type: 'Expansion',           year: '2021' },
  tdm:  { name: 'Tarkir: Dragonstorm',                               type: 'Expansion',           year: '2025' },
  ltc:  { name: 'Tales of Middle-earth Commander',                   type: 'Commander',           year: '2023' },
  afr:  { name: 'Adventures in the Forgotten Realms',               type: 'Expansion',           year: '2021' },
  ecl:  { name: 'Lorwyn Eclipsed',                                   type: 'Expansion',           year: '2026' },
  ltr:  { name: 'The Lord of the Rings: Tales of Middle-earth',      type: 'Draft Innovation',    year: '2023' },
  dmu:  { name: 'Dominaria United',                                  type: 'Expansion',           year: '2022' },
  unk:  { name: 'Unknown Event',                                     type: 'Funny',               year: '2023' },
  '40k':{ name: 'Warhammer 40,000 Commander',                        type: 'Commander',           year: '2022' },
  snc:  { name: 'Streets of New Capenna',                            type: 'Expansion',           year: '2022' },
  dtk:  { name: 'Dragons of Tarkir',                                 type: 'Expansion',           year: '2015' },
  fic:  { name: 'Final Fantasy Commander',                           type: 'Commander',           year: '2025' },
  fdn:  { name: 'Foundations',                                       type: 'Core Set',            year: '2024' },
  unf:  { name: 'Unfinity',                                          type: 'Funny/Acorn',         year: '2022' },
  moc:  { name: 'March of the Machine Commander',                    type: 'Commander',           year: '2023' },
  one:  { name: 'Phyrexia: All Will Be One',                         type: 'Expansion',           year: '2023' },
  ala:  { name: 'Shards of Alara',                                   type: 'Expansion',           year: '2008' },
  mh3:  { name: 'Modern Horizons 3',                                 type: 'Draft Innovation',    year: '2024' },
  arb:  { name: 'Alara Reborn',                                      type: 'Expansion',           year: '2009' },
  ons:  { name: 'Onslaught',                                         type: 'Expansion',           year: '2002' },
  tdc:  { name: 'Tarkir: Dragonstorm Commander',                     type: 'Commander',           year: '2025' },
  drc:  { name: 'Aetherdrift Commander',                             type: 'Commander',           year: '2025' },
  grn:  { name: 'Guilds of Ravnica',                                 type: 'Expansion',           year: '2018' },
  mkc:  { name: 'Murders at Karlov Manor Commander',                 type: 'Commander',           year: '2024' },
  mom:  { name: 'March of the Machine',                              type: 'Expansion',           year: '2023' },
  cmm:  { name: 'Commander Masters',                                 type: 'Masters',             year: '2023' },
  bro:  { name: "The Brothers' War",                                 type: 'Expansion',           year: '2022' },
  rvr:  { name: 'Ravnica Remastered',                                type: 'Masters',             year: '2024' },
  scg:  { name: 'Scourge',                                           type: 'Expansion',           year: '2003' },
  znr:  { name: 'Zendikar Rising',                                   type: 'Expansion',           year: '2020' },
  dmc:  { name: 'Dominaria United Commander',                        type: 'Commander',           year: '2022' },
  khc:  { name: 'Kaldheim Commander',                                type: 'Commander',           year: '2021' },
  pip:  { name: 'Fallout',                                           type: 'Commander',           year: '2024' },
  '2x2':{ name: 'Double Masters 2022',                               type: 'Masters',             year: '2022' },
  afc:  { name: 'Forgotten Realms Commander',                        type: 'Commander',           year: '2021' },
  lgn:  { name: 'Legions',                                           type: 'Expansion',           year: '2003' },
  ktk:  { name: 'Khans of Tarkir',                                   type: 'Expansion',           year: '2014' },
  trk:  { name: 'Star Trek',                                         type: 'Expansion',           year: '2026' },
  j25:  { name: 'Foundations Jumpstart',                             type: 'Draft Innovation',    year: '2024' },
  me2:  { name: 'Masters Edition II',                                type: 'Masters (MTGO)',      year: '2008' },
  mat:  { name: 'March of the Machine: The Aftermath',               type: 'Expansion',           year: '2023' },
  cmr:  { name: 'Commander Legends',                                 type: 'Draft Innovation',    year: '2020' },
  pafr: { name: 'Adventures in the Forgotten Realms Promos',         type: 'Promo',               year: '2021' },
  jmp:  { name: 'Jumpstart',                                         type: 'Draft Innovation',    year: '2020' },
  neo:  { name: 'Kamigawa: Neon Dynasty',                            type: 'Expansion',           year: '2022' },
};

// ── View-mode types ───────────────────────────────────────────────────────────

type ViewMode = 'bar' | 'pie' | 'line';

// ── Chart data shape ──────────────────────────────────────────────────────────

interface ChartEntry {
  label: string;
  value: number;
  color?: string;        // hex for pie/line
  tooltip?: React.ReactNode;
}

// ── Bar row ───────────────────────────────────────────────────────────────────

function BarRow({
  label, value, max, barClass, badge, tooltip,
}: {
  label: string; value: number; max: number; barClass?: string; badge?: string;
  tooltip?: React.ReactNode;
}) {
  const width = max > 0 ? Math.round((value / max) * 100) : 0;
  const definition = tooltip ?? MTG_DEFINITIONS[label.toLowerCase()];

  const labelEl = (
    <span className={`w-20 shrink-0 truncate text-right text-xs text-muted-foreground ${definition ? 'cursor-help underline decoration-dotted underline-offset-2' : ''}`}>
      {label}
    </span>
  );

  return (
    <div className="flex items-center gap-3">
      {definition ? (
        <Tooltip>
          <TooltipTrigger asChild>{labelEl}</TooltipTrigger>
          <TooltipContent side="right" className="max-w-64 text-xs leading-snug">
            {definition}
          </TooltipContent>
        </Tooltip>
      ) : labelEl}
      <div className="h-4 flex-1 overflow-hidden rounded-sm bg-muted">
        <div className={`h-full rounded-sm transition-all ${barClass ?? 'bg-primary'}`} style={{ width: `${width}%` }} />
      </div>
      <span className="w-8 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{value}</span>
      {badge && (
        <span className="hidden w-10 shrink-0 text-right text-xs tabular-nums text-muted-foreground sm:inline">{badge}</span>
      )}
    </div>
  );
}

// ── SVG Donut chart ───────────────────────────────────────────────────────────

function DonutChart({ entries }: { entries: ChartEntry[] }) {
  const [hovered, setHovered] = useState<number | null>(null);
  const total = entries.reduce((s, e) => s + e.value, 0);
  if (total === 0) return <p className="py-4 text-center text-xs text-muted-foreground">No data</p>;

  const cx = 80, cy = 80, r = 60, inner = 36;
  let angle = -Math.PI / 2; // start at 12 o'clock

  const slices = entries
    .filter((e) => e.value > 0)
    .map((e, i) => {
      const sweep = (e.value / total) * 2 * Math.PI;
      const x1 = cx + r * Math.cos(angle);
      const y1 = cy + r * Math.sin(angle);
      angle += sweep;
      const x2 = cx + r * Math.cos(angle);
      const y2 = cy + r * Math.sin(angle);
      const ix1 = cx + inner * Math.cos(angle - sweep);
      const iy1 = cy + inner * Math.sin(angle - sweep);
      const ix2 = cx + inner * Math.cos(angle);
      const iy2 = cy + inner * Math.sin(angle);
      const large = sweep > Math.PI ? 1 : 0;
      const midAngle = angle - sweep / 2;
      const fill = e.color ?? CHART_PALETTE[i % CHART_PALETTE.length]!;
      return { ...e, x1, y1, x2, y2, ix1, iy1, ix2, iy2, large, midAngle, sweep, fill, i };
    });

  const hov = hovered !== null ? slices[hovered] : null;

  return (
    <div className="flex flex-wrap items-center gap-4">
      <svg viewBox="0 0 160 160" className="w-36 shrink-0" aria-hidden>
        {slices.map((s) => {
          const isHov = hovered === s.i;
          const scale = isHov ? 1.04 : 1;
          const path = [
            `M ${s.x1} ${s.y1}`,
            `A ${r} ${r} 0 ${s.large} 1 ${s.x2} ${s.y2}`,
            `L ${s.ix2} ${s.iy2}`,
            `A ${inner} ${inner} 0 ${s.large} 0 ${s.ix1} ${s.iy1}`,
            'Z',
          ].join(' ');
          return (
            <Tooltip key={s.label}>
              <TooltipTrigger asChild>
                <path
                  d={path}
                  fill={s.fill}
                  opacity={hovered !== null && !isHov ? 0.45 : 1}
                  style={{ transform: isHov ? `scale(${scale})` : undefined, transformOrigin: `${cx}px ${cy}px`, transition: 'opacity 0.15s, transform 0.15s', cursor: 'pointer' }}
                  onMouseEnter={() => setHovered(s.i)}
                  onMouseLeave={() => setHovered(null)}
                />
              </TooltipTrigger>
              <TooltipContent side="right" className="text-xs">
                {s.tooltip ?? MTG_DEFINITIONS[s.label.toLowerCase()] ? (
                  <span>
                    <span className="font-medium">{s.label}</span>: {s.value}{' '}
                    <span className="text-muted-foreground">({Math.round((s.value / total) * 100)}%)</span>
                    {(s.tooltip ?? MTG_DEFINITIONS[s.label.toLowerCase()]) && (
                      <><br /><span className="text-muted-foreground">{s.tooltip ?? MTG_DEFINITIONS[s.label.toLowerCase()]}</span></>
                    )}
                  </span>
                ) : (
                  <span>
                    <span className="font-medium">{s.label}</span>: {s.value}{' '}
                    <span className="text-muted-foreground">({Math.round((s.value / total) * 100)}%)</span>
                  </span>
                )}
              </TooltipContent>
            </Tooltip>
          );
        })}
        {/* Centre label */}
        <text x={cx} y={cy - 6} textAnchor="middle" fontSize="13" fontWeight="700" fill="currentColor">
          {hov ? hov.value : total}
        </text>
        <text x={cx} y={cy + 10} textAnchor="middle" fontSize="8" fill="currentColor" opacity="0.5">
          {hov ? `${Math.round((hov.value / total) * 100)}%` : 'total'}
        </text>
      </svg>

      {/* Legend */}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {slices.map((s) => {
          const def = s.tooltip ?? MTG_DEFINITIONS[s.label.toLowerCase()];
          const row = (
            <div
              key={s.label}
              className="flex cursor-default items-center gap-1.5"
              onMouseEnter={() => setHovered(s.i)}
              onMouseLeave={() => setHovered(null)}
            >
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: s.fill }} />
              <span className={`truncate text-xs text-muted-foreground ${def ? 'cursor-help underline decoration-dotted underline-offset-2' : ''}`}>
                {s.label}
              </span>
              <span className="ml-auto shrink-0 text-xs tabular-nums text-muted-foreground">{s.value}</span>
            </div>
          );
          return def ? (
            <Tooltip key={s.label}>
              <TooltipTrigger asChild>{row}</TooltipTrigger>
              <TooltipContent side="right" className="max-w-64 text-xs leading-snug">{def}</TooltipContent>
            </Tooltip>
          ) : row;
        })}
      </div>
    </div>
  );
}

// ── SVG Line chart ────────────────────────────────────────────────────────────

function LineChart({ entries, lineColor }: { entries: ChartEntry[]; lineColor?: string }) {
  const [hovered, setHovered] = useState<number | null>(null);
  const active = entries.filter((e) => e.value > 0 || entries.some((x) => x.value > 0));
  if (active.length === 0) return <p className="py-4 text-center text-xs text-muted-foreground">No data</p>;

  const W = 240, H = 100, padL = 24, padR = 8, padT = 10, padB = 24;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxVal = Math.max(...entries.map((e) => e.value), 1);
  const color = lineColor ?? '#6366f1';

  const pts = entries.map((e, i) => ({
    x: padL + (i / Math.max(entries.length - 1, 1)) * plotW,
    y: padT + (1 - e.value / maxVal) * plotH,
    ...e,
    i,
  }));

  const polyline = pts.map((p) => `${p.x},${p.y}`).join(' ');
  // Fill path: down to baseline and back
  const fillPath = `M ${pts[0]!.x} ${pts[0]!.y} ${pts.slice(1).map((p) => `L ${p.x} ${p.y}`).join(' ')} L ${pts[pts.length - 1]!.x} ${padT + plotH} L ${pts[0]!.x} ${padT + plotH} Z`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" aria-hidden>
      {/* Subtle fill under line */}
      <path d={fillPath} fill={color} opacity="0.12" />
      {/* Line */}
      <polyline points={polyline} fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
      {/* X-axis labels + dots share the same Tooltip so hovering the label OR the dot shows the definition */}
      {pts.map((p) => {
        const def = p.tooltip ?? MTG_DEFINITIONS[p.label.toLowerCase()];
        return (
          <Tooltip key={p.label}>
            <TooltipTrigger asChild>
              {/* Invisible wide hit-area rect behind the label so it's hoverable */}
              <g style={{ cursor: def ? 'help' : 'pointer' }}>
                <rect
                  x={p.x - 10} y={H - 16}
                  width={20} height={16}
                  fill="transparent"
                  onMouseEnter={() => setHovered(p.i)}
                  onMouseLeave={() => setHovered(null)}
                />
                <text
                  x={p.x} y={H - 4}
                  textAnchor="middle" fontSize="7" fill="currentColor"
                  opacity={def ? 1 : 0.5}
                  style={{ textDecoration: def ? 'underline' : undefined, textDecorationStyle: def ? 'dotted' : undefined }}
                >
                  {p.label}
                </text>
                <circle
                  cx={p.x} cy={p.y} r={hovered === p.i ? 4 : 3}
                  fill={hovered === p.i ? color : 'var(--background)'}
                  stroke={color} strokeWidth="1.5"
                  style={{ transition: 'r 0.1s' }}
                  onMouseEnter={() => setHovered(p.i)}
                  onMouseLeave={() => setHovered(null)}
                />
              </g>
            </TooltipTrigger>
            <TooltipContent side="top" className="max-w-64 text-xs leading-snug">
              <span className="font-medium">{p.label}</span>: {p.value}
              {def && <><br /><span className="text-muted-foreground">{def}</span></>}
            </TooltipContent>
          </Tooltip>
        );
      })}
    </svg>
  );
}

// ── View toggle button group ──────────────────────────────────────────────────

function ViewToggle({
  mode, onChange, allowLine = false,
}: {
  mode: ViewMode; onChange: (m: ViewMode) => void; allowLine?: boolean;
}) {
  const btn = (m: ViewMode, Icon: React.ElementType, label: string) => (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          onClick={() => onChange(m)}
          aria-label={label}
          className={`rounded p-1 transition-colors ${mode === m ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
        >
          <Icon className="h-3.5 w-3.5" />
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="text-xs">{label}</TooltipContent>
    </Tooltip>
  );

  return (
    <div className="flex items-center gap-0.5">
      {btn('bar',  BarChart2,   'Bar chart')}
      {btn('pie',  PieChart,    'Pie chart')}
      {allowLine && btn('line', TrendingUp, 'Line chart')}
    </div>
  );
}

// ── StatCard with built-in view toggle ───────────────────────────────────────

function StatCard({
  title,
  children,
  entries,
  lineColor,
  allowLine = false,
  footer,
}: {
  title: string;
  /** Bar-view content (existing BarRow children) */
  children: React.ReactNode;
  /** Data used for pie/line views */
  entries: ChartEntry[];
  lineColor?: string;
  allowLine?: boolean;
  footer?: React.ReactNode;
}) {
  const [mode, setMode] = useState<ViewMode>('bar');

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-3 pt-4">
        <CardTitle className="text-sm font-semibold">{title}</CardTitle>
        <ViewToggle mode={mode} onChange={setMode} allowLine={allowLine} />
      </CardHeader>
      <CardContent className="pb-4">
        {mode === 'bar' && <div className="space-y-2">{children}</div>}
        {mode === 'pie' && <DonutChart entries={entries} />}
        {mode === 'line' && <LineChart entries={entries} lineColor={lineColor} />}
        {footer && mode === 'bar' && <div className="mt-2">{footer}</div>}
      </CardContent>
    </Card>
  );
}

// ── computeStats ──────────────────────────────────────────────────────────────

function computeStats(cards: any[]) {
  const CMC_MAX = 7;
  const manaCurve: Record<number, number> = {};
  const creatureCurve: Record<number, number> = {};
  const nonCreatureCurve: Record<number, number> = {};
  for (let i = 0; i <= CMC_MAX; i++) { manaCurve[i] = 0; creatureCurve[i] = 0; nonCreatureCurve[i] = 0; }

  const colorCounts: Record<string, number> = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
  const cmcByColor: Record<string, number[]> = { W: [], U: [], B: [], R: [], G: [], C: [] };
  const typeCounts: Record<string, number> = {};
  const rarityCounts: Record<string, number> = { common: 0, uncommon: 0, rare: 0, mythic: 0 };
  const setCounts: Record<string, number> = {};
  const yearCounts: Record<string, number> = {};
  const PT_MAX = 10;
  const powerDist: Record<string, number> = {};
  const toughnessDist: Record<string, number> = {};
  const keywordCounts: Record<string, number> = {};

  const KEYWORDS = [
    'flying', 'trample', 'lifelink', 'deathtouch', 'haste', 'vigilance', 'reach',
    'first strike', 'double strike', 'menace', 'flash', 'hexproof', 'indestructible',
    'ward', 'protection', 'shroud', 'defender', 'prowess', 'convoke', 'delve',
    'scry', 'surveil', 'draw', 'discard', 'exile', 'destroy', 'counter',
    'token', 'treasure', 'clue', 'food', 'energy',
  ];

  let cmcSum = 0;
  let nonLandCount = 0;

  for (const card of cards) {
    const type: string = card.type ?? card.cardData?.type ?? '';
    const isLand = /\bland\b/i.test(type);
    const isCreature = /\bcreature\b/i.test(type);
    const cmc = card.cmc ?? card.cardData?.cmc ?? 0;

    if (!isLand) {
      const bucket = Math.min(Math.round(cmc), CMC_MAX);
      manaCurve[bucket] = (manaCurve[bucket] ?? 0) + 1;
      cmcSum += cmc;
      nonLandCount++;
      if (isCreature) creatureCurve[bucket] = (creatureCurve[bucket] ?? 0) + 1;
      else nonCreatureCurve[bucket] = (nonCreatureCurve[bucket] ?? 0) + 1;
    }

    const ci: string[] = card.colorIdentity ?? card.cardData?.colorIdentity ?? card.colors ?? card.cardData?.colors ?? [];
    if (ci.length === 0) { colorCounts['C']!++; cmcByColor['C']!.push(cmc); }
    else { for (const c of ci) { if (c in colorCounts) { colorCounts[c]!++; cmcByColor[c]!.push(cmc); } } }

    const baseType = type.replace(/\s*[—–-].*$/, '').trim();
    const primaryType = baseType.split(/\s+/).pop() ?? baseType;
    if (primaryType) typeCounts[primaryType] = (typeCounts[primaryType] ?? 0) + 1;

    const rarity = (card.rarity ?? card.cardData?.rarity ?? '').toLowerCase();
    if (rarity in rarityCounts) rarityCounts[rarity]!++;

    const setCode = (card.set ?? card.cardData?.set ?? '').toUpperCase();
    if (setCode) setCounts[setCode] = (setCounts[setCode] ?? 0) + 1;

    const releasedAt: string = card.releasedAt ?? card.cardData?.releasedAt ?? '';
    const year = releasedAt ? releasedAt.slice(0, 4) : null;
    if (year && /^\d{4}$/.test(year)) yearCounts[year] = (yearCounts[year] ?? 0) + 1;

    const power = card.power ?? card.cardData?.power;
    const toughness = card.toughness ?? card.cardData?.toughness;
    if (power !== null && power !== undefined && power !== '*') {
      const p = Math.min(parseInt(String(power), 10) || 0, PT_MAX);
      const key = p >= PT_MAX ? `${PT_MAX}+` : String(p);
      powerDist[key] = (powerDist[key] ?? 0) + 1;
    }
    if (toughness !== null && toughness !== undefined && toughness !== '*') {
      const t = Math.min(parseInt(String(toughness), 10) || 0, PT_MAX);
      const key = t >= PT_MAX ? `${PT_MAX}+` : String(t);
      toughnessDist[key] = (toughnessDist[key] ?? 0) + 1;
    }

    const oracle = (card.oracleText ?? card.cardData?.oracleText ?? '').toLowerCase();
    for (const kw of KEYWORDS) {
      if (oracle.includes(kw)) keywordCounts[kw] = (keywordCounts[kw] ?? 0) + 1;
    }
  }

  const sortedTypes = Object.entries(typeCounts).sort((a, b) => b[1] - a[1]);

  const avgCmcByColor: Record<string, number> = {};
  for (const c of Object.keys(cmcByColor)) {
    const arr = cmcByColor[c]!;
    avgCmcByColor[c] = arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
  }

  const sortedSets = Object.entries(setCounts).sort((a, b) => b[1] - a[1]).slice(0, 15);
  const sortedYears = Object.entries(yearCounts).sort((a, b) => a[0].localeCompare(b[0]));
  const sortedKeywords = Object.entries(keywordCounts).sort((a, b) => b[1] - a[1]).slice(0, 15);

  const ptLabels = [...Array.from({ length: PT_MAX }, (_, i) => String(i)), `${PT_MAX}+`];
  const orderedPowerDist = Object.fromEntries(ptLabels.map((l) => [l, powerDist[l] ?? 0]));
  const orderedToughnessDist = Object.fromEntries(ptLabels.map((l) => [l, toughnessDist[l] ?? 0]));

  return {
    manaCurve, creatureCurve, nonCreatureCurve, colorCounts, avgCmcByColor,
    sortedTypes, rarityCounts, sortedSets, sortedYears, sortedKeywords,
    powerDist: orderedPowerDist, toughnessDist: orderedToughnessDist,
    avgCmc: nonLandCount > 0 ? cmcSum / nonLandCount : 0,
    totalCards: cards.length, nonLandCount, landCount: cards.length - nonLandCount,
  };
}

// ── CardStats ─────────────────────────────────────────────────────────────────

function CardStats({ cubeId }: { cubeId: string }) {
  const { data: cards, isLoading } = trpc.cubes.getCards.useQuery({ id: cubeId });
  const stats = useMemo(() => (Array.isArray(cards) ? computeStats(cards as any[]) : null), [cards]);

  if (isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        {[...Array(8)].map((_, i) => <Skeleton key={i} className="h-52" />)}
      </div>
    );
  }
  if (!stats) return null;

  const maxCurve      = Math.max(...Object.values(stats.manaCurve), 1);
  const maxCreature   = Math.max(...Object.values(stats.creatureCurve), 1);
  const maxNonCreature= Math.max(...Object.values(stats.nonCreatureCurve), 1);
  const maxColor      = Math.max(...Object.values(stats.colorCounts), 1);
  const maxType       = stats.sortedTypes[0]?.[1] ?? 1;
  const maxRarity     = Math.max(...Object.values(stats.rarityCounts), 1);
  const maxSet        = stats.sortedSets[0]?.[1] ?? 1;
  const maxYear       = stats.sortedYears.length ? Math.max(...stats.sortedYears.map((e) => e[1])) : 1;
  const maxKw         = stats.sortedKeywords[0]?.[1] ?? 1;
  const maxPower      = Math.max(...Object.values(stats.powerDist), 1);
  const maxToughness  = Math.max(...Object.values(stats.toughnessDist), 1);
  const maxCmcByColor = Math.max(...Object.values(stats.avgCmcByColor), 1);
  const hasPT         = Object.values(stats.powerDist).some((v) => v > 0);

  // ── Entries for pie / line views ──────────────────────────────────────────

  // No per-entry color on curve charts — DonutChart will assign CHART_PALETTE[i] per slice.
  // The lineColor prop is used by LineChart for its single-series colour.
  const curveEntries: ChartEntry[] = Object.entries(stats.manaCurve).map(([cmc, v]) => ({
    label: cmc === '7' ? '7+' : cmc, value: v,
  }));
  const creatureEntries: ChartEntry[] = Object.entries(stats.creatureCurve).map(([cmc, v]) => ({
    label: cmc === '7' ? '7+' : cmc, value: v,
  }));
  const nonCreatureEntries: ChartEntry[] = Object.entries(stats.nonCreatureCurve).map(([cmc, v]) => ({
    label: cmc === '7' ? '7+' : cmc, value: v,
  }));
  const colorEntries: ChartEntry[] = Object.entries(stats.colorCounts).map(([c, v]) => ({
    label: COLOR_LABEL[c] ?? c, value: v, color: COLOR_HEX[c],
  }));
  const typeEntries: ChartEntry[] = stats.sortedTypes.slice(0, 8).map(([t, v], i) => ({
    label: t, value: v, color: CHART_PALETTE[i % CHART_PALETTE.length],
  }));
  const rarityEntries: ChartEntry[] = Object.entries(stats.rarityCounts).map(([r, v]) => ({
    label: r.charAt(0).toUpperCase() + r.slice(1), value: v, color: RARITY_HEX[r],
  }));
  const cmcColorEntries: ChartEntry[] = Object.entries(stats.avgCmcByColor)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([c, v]) => ({
      label: COLOR_LABEL[c] ?? c, value: parseFloat(v.toFixed(2)), color: COLOR_HEX[c],
    }));
  const kwEntries: ChartEntry[] = stats.sortedKeywords.map(([kw, v], i) => ({
    label: kw.charAt(0).toUpperCase() + kw.slice(1), value: v,
    color: CHART_PALETTE[i % CHART_PALETTE.length],
  }));
  const powerEntries: ChartEntry[] = Object.entries(stats.powerDist)
    .filter(([, v]) => v > 0)
    .map(([p, v], i) => ({ label: p, value: v, color: CHART_PALETTE[i % CHART_PALETTE.length] }));
  const toughnessEntries: ChartEntry[] = Object.entries(stats.toughnessDist)
    .filter(([, v]) => v > 0)
    .map(([t, v], i) => ({ label: t, value: v, color: CHART_PALETTE[i % CHART_PALETTE.length] }));
  const setEntries: ChartEntry[] = stats.sortedSets.map(([code, v], i) => {
    const info = SET_INFO[code.toLowerCase()];
    return {
      label: code,
      value: v,
      color: CHART_PALETTE[i % CHART_PALETTE.length],
      tooltip: info ? (
        <span>
          <span className="font-medium">{info.name}</span>
          {' '}
          <span className="text-muted-foreground">({info.year})</span>
          <br />
          <span className="text-muted-foreground">{info.type}</span>
        </span>
      ) : undefined,
    };
  });
  const yearEntries: ChartEntry[] = stats.sortedYears.map(([yr, v], i) => ({
    label: yr, value: v, color: CHART_PALETTE[i % CHART_PALETTE.length],
  }));

  return (
    <TooltipProvider delayDuration={200}>
      <div className="space-y-4">
        {/* Headline numbers */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Total Cards', value: stats.totalCards },
            { label: 'Non-Land',    value: stats.nonLandCount },
            { label: 'Lands',       value: stats.landCount },
            { label: 'Avg. CMC',    value: stats.avgCmc.toFixed(2) },
          ].map(({ label, value }) => (
            <Card key={label}>
              <CardContent className="pb-4 pt-4">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="mt-0.5 text-2xl font-bold tabular-nums">{value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <StatCard title="Mana Curve (all non-land)" entries={curveEntries} lineColor="#6366f1" allowLine>
            {Object.entries(stats.manaCurve).map(([cmc, count]) => (
              <BarRow key={cmc} label={cmc === '7' ? '7+' : cmc} value={count} max={maxCurve} />
            ))}
          </StatCard>

          <StatCard title="Color Identity" entries={colorEntries}>
            {Object.entries(stats.colorCounts).map(([color, count]) => (
              <BarRow key={color} label={COLOR_LABEL[color] ?? color} value={count} max={maxColor} barClass={COLOR_BAR[color]} />
            ))}
            <p className="pt-1 text-[11px] text-muted-foreground">Multi-color cards counted once per color</p>
          </StatCard>

          <StatCard title="Creature Curve" entries={creatureEntries} lineColor="#22c55e" allowLine>
            {Object.entries(stats.creatureCurve).map(([cmc, count]) => (
              <BarRow key={cmc} label={cmc === '7' ? '7+' : cmc} value={count} max={maxCreature} barClass="bg-green-500" />
            ))}
          </StatCard>

          <StatCard title="Non-Creature Curve" entries={nonCreatureEntries} lineColor="#3b82f6" allowLine>
            {Object.entries(stats.nonCreatureCurve).map(([cmc, count]) => (
              <BarRow key={cmc} label={cmc === '7' ? '7+' : cmc} value={count} max={maxNonCreature} barClass="bg-blue-500" />
            ))}
          </StatCard>

          <StatCard title="Card Types" entries={typeEntries}>
            {stats.sortedTypes.slice(0, 8).map(([type, count]) => (
              <BarRow key={type} label={type} value={count} max={maxType} />
            ))}
          </StatCard>

          <StatCard
            title="Rarity"
            entries={rarityEntries}
            footer={
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(stats.rarityCounts).filter(([, c]) => c > 0).map(([rarity, count]) => (
                  <Badge key={rarity} variant="outline" className="text-[10px]">
                    <span className={`mr-1 inline-block h-2 w-2 rounded-full ${RARITY_STYLES[rarity] ?? 'bg-gray-400'}`} />
                    {Math.round((count / (stats.totalCards || 1)) * 100)}% {rarity.charAt(0).toUpperCase()}
                  </Badge>
                ))}
              </div>
            }
          >
            {Object.entries(stats.rarityCounts).map(([rarity, count]) => (
              <BarRow key={rarity} label={rarity.charAt(0).toUpperCase() + rarity.slice(1)} value={count} max={maxRarity} barClass={RARITY_STYLES[rarity]} />
            ))}
          </StatCard>

          <StatCard title="Avg. CMC by Color" entries={cmcColorEntries}>
            {Object.entries(stats.avgCmcByColor).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([color, avg]) => (
              <BarRow key={color} label={COLOR_LABEL[color] ?? color} value={parseFloat(avg.toFixed(2))} max={maxCmcByColor} barClass={COLOR_BAR[color]} badge={avg.toFixed(2)} />
            ))}
          </StatCard>

          {stats.sortedKeywords.length > 0 && (
            <StatCard title="Top Keywords in Oracle Text" entries={kwEntries}>
              {stats.sortedKeywords.map(([kw, count]) => (
                <BarRow key={kw} label={kw.charAt(0).toUpperCase() + kw.slice(1)} value={count} max={maxKw} barClass="bg-amber-500" />
              ))}
            </StatCard>
          )}

          {hasPT && (
            <StatCard title="Power Distribution" entries={powerEntries}>
              {Object.entries(stats.powerDist).filter(([, v]) => v > 0).map(([p, count]) => (
                <BarRow key={p} label={p} value={count} max={maxPower} barClass="bg-red-500" />
              ))}
            </StatCard>
          )}

          {hasPT && (
            <StatCard title="Toughness Distribution" entries={toughnessEntries}>
              {Object.entries(stats.toughnessDist).filter(([, v]) => v > 0).map(([t, count]) => (
                <BarRow key={t} label={t} value={count} max={maxToughness} barClass="bg-purple-500" />
              ))}
            </StatCard>
          )}

          {stats.sortedSets.length > 0 && (
            <StatCard title="Top Sets" entries={setEntries}>
              {stats.sortedSets.map(([setCode, count]) => {
                const info = SET_INFO[setCode.toLowerCase()];
                return (
                  <BarRow
                    key={setCode}
                    label={setCode}
                    value={count}
                    max={maxSet}
                    tooltip={info ? (
                      <span>
                        <span className="font-medium">{info.name}</span>
                        <span className="ml-1 text-muted-foreground">({info.year})</span>
                        <br />
                        <span className="text-muted-foreground">{info.type}</span>
                      </span>
                    ) : undefined}
                  />
                );
              })}
            </StatCard>
          )}

          {stats.sortedYears.length > 0 && (
            <StatCard title="Cards by Release Year" entries={yearEntries} lineColor="#14b8a6" allowLine>
              {stats.sortedYears.map(([year, count]) => (
                <BarRow key={year} label={year} value={count} max={maxYear} barClass="bg-teal-500" />
              ))}
            </StatCard>
          )}
        </div>
      </div>
    </TooltipProvider>
  );
}

// ── Main export ───────────────────────────────────────────────────────────────

export function CubeAnalytics({ cubeId }: { cubeId: string }) {
  const [days, setDays] = useState('30');
  const urlPath = `/cubes/${cubeId}`;

  const { data, isLoading } = trpc.analytics.getCubePageStats.useQuery(
    { cubeId, urlPath, days: Number(days) },
    { retry: false }
  );

  return (
    <div className="space-y-8">
      <section>
        <h2 className="mb-4 text-xl font-semibold">Card Composition</h2>
        <CardStats cubeId={cubeId} />
      </section>

      <section>
        <h2 className="mb-4 flex items-center justify-between text-xl font-semibold">
          <span>Page Traffic</span>
          <Link href={`/cubes/${cubeId}/analytics`} className="inline-flex items-center gap-1 text-sm font-normal text-muted-foreground hover:text-foreground">
            Full analytics <ExternalLink className="h-3 w-3" />
          </Link>
        </h2>
        <AnalyticsDashboard data={data ?? null} isLoading={isLoading} days={days} onDaysChange={setDays} />
      </section>
    </div>
  );
}
