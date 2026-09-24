'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ArrowLeft,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Wand2,
  Shield,
  Swords,
  Zap,
  Users,
  BookOpen,
  X,
  Star,
} from 'lucide-react';

// ── Colour pill helpers ───────────────────────────────────────────────────────

const COLOR_INFO: Record<string, { label: string; bg: string; border: string; text: string }> = {
  W: { label: 'White', bg: 'bg-yellow-50', border: 'border-yellow-300', text: 'text-yellow-800' },
  U: { label: 'Blue', bg: 'bg-blue-50', border: 'border-blue-300', text: 'text-blue-800' },
  B: { label: 'Black', bg: 'bg-gray-100', border: 'border-gray-400', text: 'text-gray-800' },
  R: { label: 'Red', bg: 'bg-red-50', border: 'border-red-300', text: 'text-red-800' },
  G: { label: 'Green', bg: 'bg-green-50', border: 'border-green-300', text: 'text-green-800' },
};

function ColorToggle({
  color,
  selected,
  onToggle,
}: {
  color: string;
  selected: boolean;
  onToggle: () => void;
}) {
  const info = COLOR_INFO[color]!;
  return (
    <button
      type="button"
      onClick={onToggle}
      className={`rounded-full border-2 px-4 py-2 text-sm font-semibold transition-all
        ${
          selected
            ? `${info.bg} ${info.border} ${info.text} shadow-sm`
            : 'border-muted bg-muted/40 text-muted-foreground hover:bg-muted'
        }`}
    >
      {info.label}
    </button>
  );
}

// ── Tribe typeahead ───────────────────────────────────────────────────────────

function TribeTypeahead({
  tribes,
  allSubtypes,
  onAdd,
  onRemove,
}: {
  tribes: string[];
  allSubtypes: string[];
  onAdd: (tribe: string) => void;
  onRemove: (tribe: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const filtered =
    query.length < 1
      ? []
      : allSubtypes
          .filter(
            (s) =>
              s.toLowerCase().includes(query.toLowerCase()) &&
              !tribes.map((t) => t.toLowerCase()).includes(s.toLowerCase())
          )
          .slice(0, 12);

  function handleSelect(subtype: string) {
    onAdd(subtype);
    setQuery('');
    setOpen(false);
    inputRef.current?.focus();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' && query.trim()) {
      e.preventDefault();
      const match = allSubtypes.find((s) => s.toLowerCase() === query.trim().toLowerCase());
      handleSelect(match ?? query.trim());
    }
  }

  // Close dropdown on outside click
  useEffect(() => {
    function onDown(e: MouseEvent) {
      if (
        listRef.current &&
        !listRef.current.contains(e.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  return (
    <div className="space-y-3">
      {/* Selected tribes */}
      {tribes.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {tribes.map((tribe) => (
            <Badge key={tribe} variant="secondary" className="gap-1.5 py-1 pl-2.5 pr-1 text-sm">
              {tribe}
              <button
                type="button"
                onClick={() => onRemove(tribe)}
                className="rounded-full p-0.5 hover:bg-muted-foreground/20"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}

      {/* Typeahead input */}
      <div className="relative">
        <Input
          ref={inputRef}
          placeholder={tribes.length === 0 ? 'e.g. Elf, Zombie, Dragon…' : 'Add another tribe…'}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => query.length > 0 && setOpen(true)}
          onKeyDown={handleKeyDown}
          disabled={tribes.length >= 10}
        />
        {open && filtered.length > 0 && (
          <ul
            ref={listRef}
            className="absolute z-50 mt-1 max-h-52 w-full overflow-y-auto rounded-md border bg-popover text-sm shadow-md"
          >
            {filtered.map((subtype) => (
              <li key={subtype}>
                <button
                  type="button"
                  className="w-full px-3 py-2 text-left transition-colors hover:bg-muted"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelect(subtype);
                  }}
                >
                  {subtype}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        Type to search creature subtypes, or press Enter to add a custom one. Up to 10 tribes; slots
        split evenly.
      </p>
    </div>
  );
}

// ── Strategy card ─────────────────────────────────────────────────────────────

const STRATEGY_ICONS: Record<string, React.ReactNode> = {
  'balanced-v1': <Shield className="h-5 w-5" />,
  'aggro-v1': <Swords className="h-5 w-5" />,
  'control-v1': <Zap className="h-5 w-5" />,
  'tribal-v1': <Users className="h-5 w-5" />,
  'spellslinger-v1': <BookOpen className="h-5 w-5" />,
};

function StrategyCard({
  entry,
  selected,
  onSelect,
}: {
  entry: { name: string; label: string; description: string; usesTribe?: boolean };
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full rounded-lg border-2 p-4 text-left transition-all
        ${selected ? 'border-primary bg-primary/5' : 'border-border hover:border-muted-foreground/50 hover:bg-muted/30'}`}
    >
      <div className="mb-1 flex items-center gap-3">
        <span className={selected ? 'text-primary' : 'text-muted-foreground'}>
          {STRATEGY_ICONS[entry.name] ?? <Wand2 className="h-5 w-5" />}
        </span>
        <span className="font-semibold">{entry.label}</span>
        {selected && <CheckCircle2 className="ml-auto h-4 w-4 text-primary" />}
      </div>
      <p className="pl-8 text-sm text-muted-foreground">{entry.description}</p>
    </button>
  );
}

// ── Step indicator ────────────────────────────────────────────────────────────

function StepDots({ step, total }: { step: number; total: number }) {
  return (
    <div className="mb-8 flex items-center justify-center gap-2">
      {Array.from({ length: total }, (_, i) => (
        <div
          key={i}
          className={`h-2.5 rounded-full transition-all
            ${i + 1 === step ? 'w-6 bg-primary' : i + 1 < step ? 'w-2.5 bg-primary/50' : 'w-2.5 bg-muted-foreground/30'}`}
        />
      ))}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

type FormState = {
  // Step 1 — cube identity
  name: string;
  description: string;
  format: string;
  powerLevel: string;
  visibility: string;
  targetSize: number;
  // Step 2 — strategy & filters
  strategy: string;
  tribalTypes: string[]; // multi-tribe list
  colors: string[];
  budgetMax: string;
  cubeBudgetMax: string;
  cmcMax: string;
  rarityFilter: string;
  themeKeyword: string;
  staplesEnabled: boolean;
  staplesCount: string; // stored as string; parsed to int on submit
};

const DEFAULT_FORM: FormState = {
  name: '',
  description: '',
  format: 'VINTAGE',
  powerLevel: 'UNPOWERED',
  visibility: 'PUBLIC',
  targetSize: 360,
  strategy: 'balanced-v1',
  tribalTypes: [],
  colors: [],
  budgetMax: '',
  cubeBudgetMax: '',
  cmcMax: '',
  rarityFilter: 'any',
  themeKeyword: '',
  staplesEnabled: false,
  staplesCount: '40',
};

export default function GenerateCubePage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [error, setError] = useState('');

  const { data: strategies, isLoading: strategiesLoading } =
    trpc.cubes.listCubeStrategies.useQuery();

  // Load creature subtypes for the typeahead
  const { data: filterOptions } = trpc.cards.getFilterOptions.useQuery();
  const allSubtypes: string[] = filterOptions?.subtypes ?? [];

  const generateCube = trpc.cubes.generateCube.useMutation({
    onSuccess: (data) => {
      router.push(`/cubes/${data.slug ?? data.id}`);
    },
    onError: (err) => {
      setError(err.message);
      setStep(2);
    },
  });

  // ── Helpers ───────────────────────────────────────────────────────────────

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function toggleColor(c: string) {
    setForm((prev) => ({
      ...prev,
      colors: prev.colors.includes(c) ? prev.colors.filter((x) => x !== c) : [...prev.colors, c],
    }));
  }

  function addTribe(tribe: string) {
    const trimmed = tribe.trim();
    if (!trimmed) return;
    setForm((prev) => {
      if (prev.tribalTypes.map((t) => t.toLowerCase()).includes(trimmed.toLowerCase())) return prev;
      return { ...prev, tribalTypes: [...prev.tribalTypes, trimmed] };
    });
  }

  function removeTribe(tribe: string) {
    setForm((prev) => ({ ...prev, tribalTypes: prev.tribalTypes.filter((t) => t !== tribe) }));
  }

  const selectedStrategy = strategies?.find((s) => s.name === form.strategy);

  // ── Validation ────────────────────────────────────────────────────────────

  function step1Valid() {
    return form.name.trim().length > 0;
  }

  // ── Submit ────────────────────────────────────────────────────────────────

  function handleSubmit() {
    setError('');
    generateCube.mutate({
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      format: form.format as any,
      powerLevel: form.powerLevel as any,
      visibility: form.visibility as any,
      targetSize: form.targetSize,
      strategy: form.strategy,
      tribalTypes: form.tribalTypes,
      colors: form.colors,
      budgetMax: form.budgetMax ? parseFloat(form.budgetMax) : undefined,
      cubeBudgetMax: form.cubeBudgetMax ? parseFloat(form.cubeBudgetMax) : undefined,
      cmcMax: form.cmcMax ? parseInt(form.cmcMax) : undefined,
      rarityFilter: form.rarityFilter as any,
      themeKeyword: form.themeKeyword.trim() || undefined,
      staplesCount: form.staplesEnabled ? parseInt(form.staplesCount) || 0 : 0,
    });
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="container max-w-2xl py-10">
      {/* Header */}
      <div className="mb-8">
        <Button variant="ghost" className="-ml-2 mb-4" onClick={() => router.back()}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>
        <div className="mb-2 flex items-center gap-3">
          <Sparkles className="h-7 w-7 text-primary" />
          <h1 className="text-3xl font-bold">Generate a Cube</h1>
        </div>
        <p className="text-muted-foreground">
          Pick a theme and strategy — we'll select the cards for you. You can edit the result
          afterwards.
        </p>
      </div>

      <StepDots step={step} total={3} />

      {/* ── Step 1: Cube identity ──────────────────────────────────────── */}
      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Cube Details</CardTitle>
            <CardDescription>Name your cube and set its basic properties.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="name">Cube Name *</Label>
              <Input
                id="name"
                value={form.name}
                onChange={(e) => setField('name', e.target.value)}
                placeholder="My Generated Cube"
                maxLength={100}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">
                Description <span className="text-muted-foreground">(optional)</span>
              </Label>
              <textarea
                id="description"
                className="min-h-[80px] w-full rounded-md border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={form.description}
                onChange={(e) => setField('description', e.target.value)}
                placeholder="Describe your cube…"
                maxLength={500}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Format</Label>
                <Select value={form.format} onValueChange={(v) => setField('format', v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="VINTAGE">Vintage</SelectItem>
                    <SelectItem value="LEGACY">Legacy</SelectItem>
                    <SelectItem value="MODERN">Modern</SelectItem>
                    <SelectItem value="PIONEER">Pioneer</SelectItem>
                    <SelectItem value="STANDARD">Standard</SelectItem>
                    <SelectItem value="PEASANT">Peasant</SelectItem>
                    <SelectItem value="PAUPER">Pauper</SelectItem>
                    <SelectItem value="CUSTOM">Custom</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Power Level</Label>
                <Select value={form.powerLevel} onValueChange={(v) => setField('powerLevel', v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="POWERED">Powered</SelectItem>
                    <SelectItem value="UNPOWERED">Unpowered</SelectItem>
                    <SelectItem value="BUDGET">Budget</SelectItem>
                    <SelectItem value="CASUAL">Casual</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Target Size</Label>
                <Select
                  value={form.targetSize.toString()}
                  onValueChange={(v) => setField('targetSize', parseInt(v))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="180">180 (Micro)</SelectItem>
                    <SelectItem value="360">360 (Standard)</SelectItem>
                    <SelectItem value="450">450 (Large)</SelectItem>
                    <SelectItem value="540">540 (Powered)</SelectItem>
                    <SelectItem value="720">720 (Maximum)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Visibility</Label>
                <Select value={form.visibility} onValueChange={(v) => setField('visibility', v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PUBLIC">Public</SelectItem>
                    <SelectItem value="UNLISTED">Unlisted</SelectItem>
                    <SelectItem value="PRIVATE">Private</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button onClick={() => setStep(2)} disabled={!step1Valid()}>
                Next: Strategy
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Step 2: Strategy & filters ────────────────────────────────── */}
      {step === 2 && (
        <div className="space-y-6">
          {/* Strategy picker */}
          <Card>
            <CardHeader>
              <CardTitle>Building Strategy</CardTitle>
              <CardDescription>How should the cards be selected?</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {strategiesLoading ? (
                <div className="space-y-3">
                  {[...Array(5)].map((_, i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))}
                </div>
              ) : (
                strategies?.map((entry) => (
                  <StrategyCard
                    key={entry.name}
                    entry={entry}
                    selected={form.strategy === entry.name}
                    onSelect={() => setField('strategy', entry.name)}
                  />
                ))
              )}
            </CardContent>
          </Card>

          {/* Tribes (only when tribal strategy selected) */}
          {selectedStrategy?.usesTribe && (
            <Card>
              <CardHeader>
                <CardTitle>Tribes</CardTitle>
                <CardDescription>
                  Add one or more creature subtypes. Slots are split evenly between them.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <TribeTypeahead
                  tribes={form.tribalTypes}
                  allSubtypes={allSubtypes}
                  onAdd={addTribe}
                  onRemove={removeTribe}
                />
                {form.tribalTypes.length > 1 && (
                  <p className="mt-3 text-xs text-muted-foreground">
                    Each tribe gets ~
                    {Math.round(
                      ((form.targetSize -
                        (form.staplesEnabled ? parseInt(form.staplesCount) || 0 : 0)) *
                        0.85) /
                        form.tribalTypes.length
                    )}{' '}
                    of the{' '}
                    {Math.round(
                      (form.targetSize -
                        (form.staplesEnabled ? parseInt(form.staplesCount) || 0 : 0)) *
                        0.85
                    )}{' '}
                    spell slots
                    {form.staplesEnabled && parseInt(form.staplesCount) > 0
                      ? ` (${form.staplesCount} staple slots reserved)`
                      : ''}
                    .
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {/* Staples */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Star className="h-4 w-4 text-amber-500" />
                    Fill with Staples
                  </CardTitle>
                  <CardDescription className="mt-1">
                    After card selection, pad remaining slots with the highest-rarity cards from
                    your colour pool.
                  </CardDescription>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={form.staplesEnabled}
                  onClick={() => setField('staplesEnabled', !form.staplesEnabled)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors
                    ${form.staplesEnabled ? 'bg-primary' : 'bg-muted-foreground/30'}`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform
                      ${form.staplesEnabled ? 'translate-x-5' : 'translate-x-0'}`}
                  />
                </button>
              </div>
            </CardHeader>
            {form.staplesEnabled && (
              <CardContent>
                <div className="flex items-center gap-3">
                  <Label htmlFor="staplesCount" className="shrink-0">
                    Number of staple slots
                  </Label>
                  <Input
                    id="staplesCount"
                    type="number"
                    min={1}
                    max={form.targetSize}
                    value={form.staplesCount}
                    onChange={(e) => setField('staplesCount', e.target.value)}
                    className="w-24"
                  />
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Staples are rare/mythic cards that match your colour filters, selected after the
                  main strategy runs.
                </p>
              </CardContent>
            )}
          </Card>

          {/* Card pool filters */}
          <Card>
            <CardHeader>
              <CardTitle>Card Pool Filters</CardTitle>
              <CardDescription>
                Narrow down which cards are considered. All fields are optional.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* Colour identity */}
              <div className="space-y-2">
                <Label>
                  Colours <span className="text-xs text-muted-foreground">(empty = all)</span>
                </Label>
                <div className="flex flex-wrap gap-2">
                  {['W', 'U', 'B', 'R', 'G'].map((c) => (
                    <ColorToggle
                      key={c}
                      color={c}
                      selected={form.colors.includes(c)}
                      onToggle={() => toggleColor(c)}
                    />
                  ))}
                </div>
              </div>

              {/* Rarity */}
              <div className="space-y-2">
                <Label>Rarity</Label>
                <Select
                  value={form.rarityFilter}
                  onValueChange={(v) => setField('rarityFilter', v)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="any">Any rarity</SelectItem>
                    <SelectItem value="no-mythic">No mythics</SelectItem>
                    <SelectItem value="no-rare">No rares or mythics</SelectItem>
                    <SelectItem value="common-uncommon">Commons &amp; uncommons only</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="budgetMax">Max card price (USD)</Label>
                  <Input
                    id="budgetMax"
                    type="number"
                    min={0.01}
                    step={0.5}
                    placeholder="e.g. 5.00"
                    value={form.budgetMax}
                    onChange={(e) => setField('budgetMax', e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="cmcMax">Max mana value</Label>
                  <Input
                    id="cmcMax"
                    type="number"
                    min={1}
                    max={20}
                    placeholder="e.g. 6"
                    value={form.cmcMax}
                    onChange={(e) => setField('cmcMax', e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="cubeBudgetMax">Max total cube cost (USD)</Label>
                <Input
                  id="cubeBudgetMax"
                  type="number"
                  min={1}
                  step={10}
                  placeholder="e.g. 500.00"
                  value={form.cubeBudgetMax}
                  onChange={(e) => setField('cubeBudgetMax', e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Limits the sum of all selected card prices. Cheapest cards are picked first to
                  maximise card count.
                </p>
              </div>

              {/* Theme keyword */}
              <div className="space-y-2">
                <Label htmlFor="themeKeyword">Theme keyword</Label>
                <Input
                  id="themeKeyword"
                  placeholder="e.g. flying, graveyard, +1/+1 counter, flash"
                  value={form.themeKeyword}
                  onChange={(e) => setField('themeKeyword', e.target.value)}
                  maxLength={80}
                />
                <p className="text-xs text-muted-foreground">
                  Searched in card oracle text — narrows the card pool to cards matching this theme.
                </p>
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-between">
            <Button variant="outline" onClick={() => setStep(1)}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back
            </Button>
            <Button onClick={() => setStep(3)}>
              Next: Review
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* ── Step 3: Review & generate ──────────────────────────────────── */}
      {step === 3 && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Review</CardTitle>
              <CardDescription>Confirm your settings before generating.</CardDescription>
            </CardHeader>
            <CardContent>
              <dl className="space-y-2 text-sm">
                <ReviewRow label="Name" value={form.name} bold />
                <ReviewRow label="Format" value={form.format} />
                <ReviewRow label="Power level" value={form.powerLevel} />
                <ReviewRow label="Target size" value={`${form.targetSize} cards`} />
                <ReviewRow
                  label="Strategy"
                  value={strategies?.find((s) => s.name === form.strategy)?.label ?? form.strategy}
                />
                {form.tribalTypes.length > 0 && (
                  <ReviewRow
                    label={form.tribalTypes.length === 1 ? 'Tribe' : 'Tribes'}
                    value={form.tribalTypes.join(', ')}
                  />
                )}
                <ReviewRow
                  label="Colours"
                  value={
                    form.colors.length === 0
                      ? 'All'
                      : form.colors.map((c) => COLOR_INFO[c]?.label).join(', ')
                  }
                />
                {form.rarityFilter !== 'any' && (
                  <ReviewRow
                    label="Rarity"
                    value={
                      {
                        'no-mythic': 'No mythics',
                        'no-rare': 'No rares or mythics',
                        'common-uncommon': 'Commons & uncommons only',
                      }[form.rarityFilter] ?? form.rarityFilter
                    }
                  />
                )}
                {form.budgetMax && (
                  <ReviewRow
                    label="Max card price"
                    value={`$${parseFloat(form.budgetMax).toFixed(2)} per card`}
                  />
                )}
                {form.cubeBudgetMax && (
                  <ReviewRow
                    label="Max cube cost"
                    value={`$${parseFloat(form.cubeBudgetMax).toFixed(2)} total`}
                  />
                )}
                {form.cmcMax && <ReviewRow label="Max mana value" value={form.cmcMax} />}
                {form.themeKeyword && (
                  <ReviewRow label="Theme keyword" value={`"${form.themeKeyword}"`} />
                )}
                {form.staplesEnabled && (
                  <ReviewRow
                    label="Staples fill"
                    value={`Up to ${form.staplesCount} rare/mythic slots`}
                  />
                )}
              </dl>
            </CardContent>
          </Card>

          {error && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="flex justify-between">
            <Button variant="outline" onClick={() => setStep(2)} disabled={generateCube.isLoading}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back
            </Button>
            <Button onClick={handleSubmit} disabled={generateCube.isLoading} className="gap-2">
              {generateCube.isLoading ? (
                <>
                  <Sparkles className="h-4 w-4 animate-spin" />
                  Generating…
                </>
              ) : (
                <>
                  <Wand2 className="h-4 w-4" />
                  Generate Cube
                </>
              )}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Tiny helper ───────────────────────────────────────────────────────────────

function ReviewRow({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className={`text-right ${bold ? 'font-medium' : ''}`}>{value}</dd>
    </div>
  );
}
