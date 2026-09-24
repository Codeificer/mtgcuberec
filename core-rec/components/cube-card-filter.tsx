'use client';

/**
 * CubeCardFilter — client-side filter panel for cards already loaded in memory.
 *
 * Mirrors every filter available in CardSearch (card-search.tsx) but applies
 * predicates locally so no DB round-trips are needed when browsing a cube's
 * own card list.
 */

import { useState, useMemo, useCallback } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { trpc } from '@/lib/trpc/client';
import { SlidersHorizontal, X, Search } from 'lucide-react';

// ── Constants ─────────────────────────────────────────────────────────────

const COLORS = [
  { code: 'W', label: 'White',     bg: 'bg-yellow-50 border-yellow-300 text-yellow-800' },
  { code: 'U', label: 'Blue',      bg: 'bg-blue-50 border-blue-300 text-blue-800' },
  { code: 'B', label: 'Black',     bg: 'bg-neutral-200 border-neutral-500 text-neutral-800' },
  { code: 'R', label: 'Red',       bg: 'bg-red-50 border-red-300 text-red-800' },
  { code: 'G', label: 'Green',     bg: 'bg-green-50 border-green-300 text-green-800' },
  { code: 'C', label: 'Colorless', bg: 'bg-gray-100 border-gray-400 text-gray-700' },
];
const SUPERTYPES = ['Basic', 'Legendary', 'Snow', 'World'];
const MAIN_TYPES = ['Artifact', 'Creature', 'Enchantment', 'Instant', 'Land', 'Planeswalker', 'Sorcery'];
const RARITIES = ['common', 'uncommon', 'rare', 'mythic'];
const FORMATS = ['standard', 'pioneer', 'modern', 'legacy', 'vintage', 'pauper', 'commander'] as const;

// Well-known MTG keyword abilities
const KEYWORDS = [
  'Deathtouch', 'Defender', 'Double Strike', 'Equip', 'First Strike', 'Flash',
  'Flying', 'Haste', 'Hexproof', 'Indestructible', 'Lifelink', 'Menace',
  'Prowess', 'Reach', 'Shroud', 'Trample', 'Vigilance', 'Ward',
  // Evasion / combat
  'Fear', 'Intimidate', 'Shadow', 'Horsemanship', 'Skulk', 'Unblockable',
  // Graveyard / recursion
  'Dredge', 'Escape', 'Flashback', 'Jump-start', 'Madness', 'Disturb',
  'Embalm', 'Eternalize', 'Unearth', 'Aftermath',
  // Resource
  'Cycling', 'Kicker', 'Overload', 'Replicate', 'Splice', 'Transmute',
  // Triggered / replacement
  'Annihilator', 'Cascade', 'Convoke', 'Delve', 'Emerge', 'Exploit',
  'Extort', 'Improvise', 'Offering', 'Persist', 'Populate', 'Proliferate',
  'Rebound', 'Riot', 'Scavenge', 'Undying', 'Wither',
  // Token / counters
  'Enlist', 'Fabricate', 'Modular', 'Sunburst',
  // Protection
  'Protection', 'Landwalk', 'Phasing',
  // Spells
  'Bestow', 'Cipher', 'Morph', 'Megamorph', 'Mutate', 'Ninjutsu', 'Reconfigure',
  'Retrace', 'Suspend', 'Totem armor', 'Transform',
].sort();

// ── Filter state type (exported so parent can hold it) ─────────────────────

export interface CubeCardFilters {
  query: string;
  colors: string[];
  exactColors: boolean;
  supertypes: string[];
  types: string[];
  subtypes: string[];
  rarities: string[];
  sets: string[];
  cmcMin: string;
  cmcMax: string;
  powerMin: string;
  powerMax: string;
  toughnessMin: string;
  toughnessMax: string;
  oracleText: string;
  /** Format legality — not filterable client-side (no legalities on CubeCard),
   *  kept for UI parity; silently ignored by applyFilters. */
  formats: string[];
  oracleTags: string[];
  artTags: string[];
  keywords: string[];
}

export function emptyFilters(): CubeCardFilters {
  return {
    query: '',
    colors: [],
    exactColors: false,
    supertypes: [],
    types: [],
    subtypes: [],
    rarities: [],
    sets: [],
    cmcMin: '',
    cmcMax: '',
    powerMin: '',
    powerMax: '',
    toughnessMin: '',
    toughnessMax: '',
    oracleText: '',
    formats: [],
    oracleTags: [],
    artTags: [],
    keywords: [],
  };
}

// ── Client-side predicate ─────────────────────────────────────────────────

function parseNum(v: string): number | undefined {
  return v !== '' && /^\d+(\.\d+)?$/.test(v) ? parseFloat(v) : undefined;
}

export function applyFilters(cards: any[], f: CubeCardFilters): any[] {
  let result = cards;

  if (f.query.trim()) {
    const q = f.query.toLowerCase();
    result = result.filter((c: any) =>
      c.name.toLowerCase().includes(q) ||
      (c.type ?? '').toLowerCase().includes(q) ||
      (c.oracleText ?? c.cardData?.oracleText ?? '').toLowerCase().includes(q)
    );
  }

  if (f.colors.length > 0) {
    const cols = f.colors.filter(c => c !== 'C');
    const wantsColorless = f.colors.includes('C');
    result = result.filter((c: any) => {
      const cardColors: string[] = c.colors ?? [];
      if (wantsColorless && cardColors.length === 0) return true;
      if (wantsColorless) return false;
      if (f.exactColors) {
        // Card must have exactly these colors and no others
        return (
          cols.every(col => cardColors.includes(col)) &&
          cardColors.every(col => cols.includes(col))
        );
      }
      return cols.every(col => cardColors.includes(col));
    });
  }

  if (f.supertypes.length > 0) {
    result = result.filter((c: any) =>
      f.supertypes.some(s => (c.type ?? '').toLowerCase().includes(s.toLowerCase()))
    );
  }

  if (f.types.length > 0) {
    result = result.filter((c: any) =>
      f.types.some(t => (c.type ?? '').toLowerCase().includes(t.toLowerCase()))
    );
  }

  if (f.subtypes.length > 0) {
    result = result.filter((c: any) => {
      const typeLine: string = c.type ?? '';
      const subtypePart = typeLine.split('—')[1] ?? '';
      return f.subtypes.some(s => subtypePart.toLowerCase().includes(s.toLowerCase()));
    });
  }

  if (f.rarities.length > 0) {
    result = result.filter((c: any) => f.rarities.includes(c.rarity));
  }

  if (f.sets.length > 0) {
    // f.sets stores "Set Name (CODE)" labels — extract the code part
    const codes = f.sets.map(s => {
      const m = s.match(/\(([^)]+)\)$/);
      return (m ? m[1]! : s).toLowerCase();
    });
    result = result.filter((c: any) => codes.includes(c.set?.toLowerCase() ?? ''));
  }

  const cmcMin = parseNum(f.cmcMin);
  const cmcMax = parseNum(f.cmcMax);
  if (cmcMin !== undefined) result = result.filter((c: any) => (c.cmc ?? 0) >= cmcMin);
  if (cmcMax !== undefined) result = result.filter((c: any) => (c.cmc ?? 0) <= cmcMax);

  const powMin = parseNum(f.powerMin);
  const powMax = parseNum(f.powerMax);
  if (powMin !== undefined) result = result.filter((c: any) => {
    const p = parseFloat(c.power ?? c.cardData?.power ?? '');
    return !isNaN(p) && p >= powMin;
  });
  if (powMax !== undefined) result = result.filter((c: any) => {
    const p = parseFloat(c.power ?? c.cardData?.power ?? '');
    return !isNaN(p) && p <= powMax;
  });

  const touMin = parseNum(f.toughnessMin);
  const touMax = parseNum(f.toughnessMax);
  if (touMin !== undefined) result = result.filter((c: any) => {
    const t = parseFloat(c.toughness ?? c.cardData?.toughness ?? '');
    return !isNaN(t) && t >= touMin;
  });
  if (touMax !== undefined) result = result.filter((c: any) => {
    const t = parseFloat(c.toughness ?? c.cardData?.toughness ?? '');
    return !isNaN(t) && t <= touMax;
  });

  if (f.oracleText.trim()) {
    const q = f.oracleText.toLowerCase();
    result = result.filter((c: any) =>
      (c.oracleText ?? c.cardData?.oracleText ?? '').toLowerCase().includes(q)
    );
  }

  // Oracle/art tags — cards in cube don't have tag data stored, but filter
  // against whatever is on the card object just in case it's enriched.
  if (f.oracleTags.length > 0) {
    result = result.filter((c: any) => {
      const tags: string[] = c.cardData?.oracleTags ?? c.oracleTags ?? [];
      return f.oracleTags.every(t => tags.some((tag: string) => tag.toLowerCase().includes(t.toLowerCase())));
    });
  }
  if (f.artTags.length > 0) {
    result = result.filter((c: any) => {
      const tags: string[] = c.cardData?.artTags ?? c.artTags ?? [];
      return f.artTags.every(t => tags.some((tag: string) => tag.toLowerCase().includes(t.toLowerCase())));
    });
  }

  if (f.keywords.length > 0) {
    result = result.filter((c: any) => {
      const text = (c.oracleText ?? c.cardData?.oracleText ?? '').toLowerCase();
      return f.keywords.every((kw: string) => text.includes(kw.toLowerCase()));
    });
  }

  // formats: not stored on CubeCard — skip silently

  return result;
}

// ── Range input row ────────────────────────────────────────────────────────

function RangeRow({ label, min, max, onMinChange, onMaxChange }: {
  label: string; min: string; max: string;
  onMinChange: (v: string) => void; onMaxChange: (v: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <div className="flex items-center gap-2">
        <Input type="number" min={0} max={99} placeholder="Min" value={min}
          onChange={e => onMinChange(e.target.value)} className="h-7 w-20 text-xs" />
        <span className="text-xs text-muted-foreground">–</span>
        <Input type="number" min={0} max={99} placeholder="Max" value={max}
          onChange={e => onMaxChange(e.target.value)} className="h-7 w-20 text-xs" />
      </div>
    </div>
  );
}

// ── ChipTypeahead (inline, same as CardSearch) ─────────────────────────────

function ChipTypeahead({ label, value, options, onChange }: {
  label: string; value: string[]; options: string[];
  onChange: (v: string[]) => void;
}) {
  const [inputVal, setInputVal] = useState('');
  const [open, setOpen] = useState(false);

  const displayOptions = useMemo(() => {
    const unselected = options.filter(o => !value.includes(o));
    if (!inputVal.trim()) return unselected.slice(0, 100);
    const lower = inputVal.toLowerCase();
    return unselected.filter(o => o.toLowerCase().includes(lower)).slice(0, 50);
  }, [options, value, inputVal]);

  const add = useCallback((o: string) => {
    onChange([...value, o]);
    setInputVal('');
  }, [value, onChange]);

  const remove = useCallback((o: string) => {
    onChange(value.filter(v => v !== o));
  }, [value, onChange]);

  return (
    <div className="space-y-1.5 relative">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-1">
          {value.map(v => (
            <span key={v} className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] bg-primary/10 text-primary border border-primary/20">
              {v}
              <button onClick={() => remove(v)} className="hover:text-destructive ml-0.5">×</button>
            </span>
          ))}
        </div>
      )}
      <Input
        className="h-7 text-xs"
        placeholder={`Add ${label.toLowerCase()}…`}
        value={inputVal}
        onChange={e => setInputVal(e.target.value)}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={e => {
          if (e.key === 'Enter' && displayOptions[0]) add(displayOptions[0]);
        }}
      />
      {open && displayOptions.length > 0 && (
        <div className="absolute z-50 w-full bg-popover border border-border rounded-md shadow-md max-h-44 overflow-y-auto">
          {displayOptions.map(o => (
            <button
              key={o}
              className="w-full text-left text-xs px-3 py-1.5 hover:bg-accent"
              onMouseDown={() => add(o)}
            >
              {o}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Active filter count ────────────────────────────────────────────────────

export function countActiveFilters(f: CubeCardFilters): number {
  return (
    (f.query ? 1 : 0) +
    f.colors.length + f.supertypes.length + f.types.length + f.subtypes.length +
    f.rarities.length + f.sets.length + f.formats.length +
    f.oracleTags.length + f.artTags.length + f.keywords.length +
    (f.cmcMin ? 1 : 0) + (f.cmcMax ? 1 : 0) +
    (f.powerMin ? 1 : 0) + (f.powerMax ? 1 : 0) +
    (f.toughnessMin ? 1 : 0) + (f.toughnessMax ? 1 : 0) +
    (f.oracleText ? 1 : 0)
  );
}

// ── Main component ─────────────────────────────────────────────────────────

interface CubeCardFilterProps {
  filters: CubeCardFilters;
  onChange: (f: CubeCardFilters) => void;
  /** Cards currently shown after filtering (for count display) */
  filteredCount: number;
  totalCount: number;
  /** Right-side slot: e.g. "Select all" / "Clear" buttons */
  selectionSlot?: React.ReactNode;
}

export function CubeCardFilter({ filters: f, onChange, filteredCount, totalCount, selectionSlot }: CubeCardFilterProps) {
  const [filtersOpen, setFiltersOpen] = useState(false);

  const { data: filterOptions } = trpc.cards.getFilterOptions.useQuery(undefined, { staleTime: Infinity });

  const setOptions = useMemo(
    () => filterOptions?.sets.map(s => `${s.name} (${s.code.toUpperCase()})`) ?? [],
    [filterOptions],
  );
  // Subtypes from filterOptions
  const subtypeOptions = filterOptions?.subtypes ?? [];
  const oracleTagOptions = filterOptions?.oracleTags ?? [];
  const artTagOptions = filterOptions?.artTags ?? [];

  const set = <K extends keyof CubeCardFilters>(key: K) => (val: CubeCardFilters[K]) =>
    onChange({ ...f, [key]: val });

  const toggle = <K extends keyof CubeCardFilters>(key: K, item: string) => {
    const arr = f[key] as string[];
    onChange({ ...f, [key]: arr.includes(item) ? arr.filter((x: string) => x !== item) : [...arr, item] });
  };

  const activeCount = countActiveFilters(f);

  const clear = () => onChange(emptyFilters());

  return (
    <div className="space-y-2">
      {/* Search bar + filter toggle */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            className="h-8 text-sm pl-9"
            placeholder="Search by name, type, oracle text…"
            value={f.query}
            onChange={e => set('query')(e.target.value)}
          />
          {f.query && (
            <button
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              onClick={() => set('query')('')}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <Button
          variant={filtersOpen || activeCount > 0 ? 'default' : 'outline'}
          size="sm"
          className="gap-1.5 shrink-0 h-8"
          onClick={() => setFiltersOpen(v => !v)}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Filters
          {activeCount > 0 && (
            <Badge variant="secondary" className="ml-0.5 h-4 px-1 text-[10px]">{activeCount}</Badge>
          )}
        </Button>
      </div>

      {/* Filter panel */}
      {filtersOpen && (
        <div className="rounded-md border bg-muted/30 p-4 space-y-4 text-sm">

          {/* Color */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-muted-foreground">Color</p>
              {f.colors.length > 0 && (
                <label className="flex items-center gap-1.5 cursor-pointer select-none">
                  <input type="checkbox" checked={f.exactColors}
                    onChange={e => set('exactColors')(e.target.checked)} className="h-3 w-3 rounded" />
                  <span className="text-[11px] text-muted-foreground">Exact (no other colors)</span>
                </label>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {COLORS.map(({ code, label, bg }) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => toggle('colors', code)}
                  className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors ${
                    f.colors.includes(code) ? 'bg-primary border-primary text-primary-foreground' : bg
                  }`}
                  title={label}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <Separator />

          {/* Supertype */}
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground">Supertype</p>
            <div className="flex flex-wrap gap-1.5">
              {SUPERTYPES.map(s => (
                <button key={s} type="button" onClick={() => toggle('supertypes', s)}
                  className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors ${
                    f.supertypes.includes(s)
                      ? 'bg-primary border-primary text-primary-foreground'
                      : 'border-border hover:bg-muted'
                  }`}
                >{s}</button>
              ))}
            </div>
          </div>

          <Separator />

          {/* Card type + Subtype */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <ChipTypeahead label="Card Type" value={f.types} options={MAIN_TYPES} onChange={set('types')} />
            <ChipTypeahead label="Subtype" value={f.subtypes} options={subtypeOptions} onChange={set('subtypes')} />
          </div>

          <Separator />

          {/* Numeric ranges */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <RangeRow label="Mana Value (CMC)" min={f.cmcMin} max={f.cmcMax}
              onMinChange={set('cmcMin')} onMaxChange={set('cmcMax')} />
            <RangeRow label="Power" min={f.powerMin} max={f.powerMax}
              onMinChange={set('powerMin')} onMaxChange={set('powerMax')} />
            <RangeRow label="Toughness" min={f.toughnessMin} max={f.toughnessMax}
              onMinChange={set('toughnessMin')} onMaxChange={set('toughnessMax')} />
          </div>

          <Separator />

          {/* Rarity */}
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground">Rarity</p>
            <div className="flex flex-wrap gap-1.5">
              {RARITIES.map(r => (
                <button key={r} type="button" onClick={() => toggle('rarities', r)}
                  className={`px-2.5 py-1 text-xs font-medium rounded border capitalize transition-colors ${
                    f.rarities.includes(r)
                      ? 'bg-primary border-primary text-primary-foreground'
                      : 'border-border hover:bg-muted'
                  }`}
                >{r}</button>
              ))}
            </div>
          </div>

          <Separator />

          {/* Set */}
          <ChipTypeahead label="Set" value={f.sets} options={setOptions} onChange={set('sets')} />

          <Separator />

          {/* Keywords */}
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground">Keywords</p>
            <div className="flex flex-wrap gap-1.5">
              {KEYWORDS.map(kw => (
                <button key={kw} type="button" onClick={() => toggle('keywords', kw)}
                  className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors ${
                    f.keywords.includes(kw)
                      ? 'bg-primary border-primary text-primary-foreground'
                      : 'border-border hover:bg-muted'
                  }`}
                >{kw}</button>
              ))}
            </div>
          </div>

          <Separator />

          {/* Oracle text */}
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground">Oracle Text Contains</p>
            <Input value={f.oracleText} onChange={e => set('oracleText')(e.target.value)}
              placeholder="e.g. flying, draw a card…" className="h-7 text-xs" />
          </div>

          <Separator />

          {/* Format legality (visual parity — not applied client-side) */}
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground">Legal in Format <span className="font-normal opacity-60">(approximate — cube cards have no legality data)</span></p>
            <div className="flex flex-wrap gap-1.5">
              {FORMATS.map(fmt => (
                <button key={fmt} type="button" onClick={() => toggle('formats', fmt)}
                  className={`px-2.5 py-1 text-xs font-medium rounded border capitalize transition-colors ${
                    f.formats.includes(fmt)
                      ? 'bg-primary border-primary text-primary-foreground'
                      : 'border-border hover:bg-muted'
                  }`}
                >{fmt}</button>
              ))}
            </div>
          </div>

          <Separator />

          {/* Oracle tags + Art tags */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <ChipTypeahead label="Oracle Tags" value={f.oracleTags} options={oracleTagOptions} onChange={set('oracleTags')} />
            <ChipTypeahead label="Art Tags" value={f.artTags} options={artTagOptions} onChange={set('artTags')} />
          </div>

          <Separator />

          {/* Clear all */}
          {activeCount > 0 && (
            <Button variant="ghost" size="sm" className="text-xs text-muted-foreground h-7" onClick={clear}>
              <X className="h-3 w-3 mr-1" />
              Clear all filters
            </Button>
          )}
        </div>
      )}

      {/* Count + selection row */}
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          {filteredCount === totalCount
            ? `${totalCount} card${totalCount !== 1 ? 's' : ''}`
            : `${filteredCount} of ${totalCount} cards`}
        </span>
        {selectionSlot}
      </div>
    </div>
  );
}
