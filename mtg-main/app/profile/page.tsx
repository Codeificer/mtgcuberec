'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import { CookieSettingsButton } from '@/components/cookie-consent-banner';
import { cn } from '@/lib/utils';
import {
  CheckCircle2,
  ExternalLink,
  Upload,
  Loader2,
  BarChart2,
  Shuffle,
  Check,
  ShieldCheck,
} from 'lucide-react';
import { MTG_CREATURE_AVATARS, type MtgCreatureType } from '@/lib/mtg-avatars';
import { generateMtgName, isMtgGeneratedName } from '@/lib/mtg-name-generator';
import {
  EYEBROW_VARIANTS,
  EYE_VARIANTS,
  GLASSES_VARIANTS,
  MOUTH_VARIANTS,
  type EyebrowVariant,
  type EyeVariant,
  type GlassesVariant,
  type MouthVariant,
} from '@/lib/avatar-svg';

// ── Avatar config ────────────────────────────────────────────────────────────

// Each MTG class is its own style — served by /api/avatars/[class]
const MTG_STYLES = (
  Object.entries(MTG_CREATURE_AVATARS) as [
    MtgCreatureType,
    (typeof MTG_CREATURE_AVATARS)[MtgCreatureType],
  ][]
).map(([type, cfg]) => ({
  id: type,
  label: type,
  bgColors: [
    cfg.backgroundColor, // thematic colour first — slot 0
    'b6e3f4',
    'c0aede',
    'd1d4f9',
    'ffd5dc',
    'ffdfbf',
    'c9e9c0',
    'f4d6c0',
    'e0d9f7',
    'f7e4d9',
    'ddf7e0',
    'f0e0f7',
  ],
}));

type StyleId = MtgCreatureType;

interface ExtraOptions {
  flip: boolean;
  scale: number; // 50–150
  rotate: number; // -30 to 30
  eyebrows?: EyebrowVariant;
  eyes?: EyeVariant;
  glasses?: GlassesVariant;
  mouth?: MouthVariant;
  /** Override primary clothing/body color — 6-char hex, no # */
  clothingColor?: string;
}

/** Build the URL for a custom MTG avatar served by our own API route. */
function mtgAvatarUrl(
  creatureType: MtgCreatureType,
  seed: string,
  bg?: string,
  extra?: Partial<ExtraOptions>
): string {
  const params = new URLSearchParams({ seed });
  if (bg) params.set('backgroundColor', bg);
  if (extra?.flip) params.set('flip', 'true');
  if (extra?.scale !== undefined && extra.scale !== 100) params.set('scale', String(extra.scale));
  if (extra?.rotate !== undefined && extra.rotate !== 0) params.set('rotate', String(extra.rotate));
  if (extra?.eyebrows) params.set('eyebrows', extra.eyebrows);
  if (extra?.eyes) params.set('eyes', extra.eyes);
  if (extra?.glasses) params.set('glasses', extra.glasses);
  if (extra?.mouth) params.set('mouth', extra.mouth);
  if (extra?.clothingColor) params.set('clothingColor', extra.clothingColor);
  return `/api/avatars/${creatureType}?${params.toString()}`;
}

function randomSeed(): string {
  return Math.random().toString(36).slice(2, 10);
}

// ── Profile form schema ──────────────────────────────────────────────────────

const profileSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  bio: z.string().max(500, 'Bio must be 500 characters or less').optional(),
});

type ProfileForm = z.infer<typeof profileSchema>;

// ── DiceBear picker component ────────────────────────────────────────────────

function DiceBearPicker({
  defaultSeed,
  onSelect,
  onClassChange,
}: {
  defaultSeed: string;
  onSelect: (url: string) => void;
  /** Called whenever the selected class pill changes, with the new class name. */
  onClassChange?: (creatureClass: MtgCreatureType) => void;
}) {
  const [styleId, setStyleId] = useState<StyleId>('Wizard');
  const [seed, setSeed] = useState(defaultSeed || randomSeed());
  const [extra, setExtra] = useState<ExtraOptions>({
    flip: false,
    scale: 100,
    rotate: 0,
    eyebrows: undefined,
    eyes: undefined,
    glasses: undefined,
    mouth: undefined,
    clothingColor: undefined,
  });
  // Store the chosen background colour (hex string) or null for transparent.
  // Storing the bg key — not the full URL — means selection stays correct when
  // scale/rotate/flip change (the URL params change but the bg identity doesn't).
  const [chosenBg, setChosenBg] = useState<string | 'transparent' | null>(null);

  const activeEntry = MTG_STYLES.find((s) => s.id === styleId)!;

  // When a colour swatch is clicked, remember the bg and notify parent.
  const handleChoose = useCallback(
    (bg: string | 'transparent') => {
      setChosenBg(bg);
      const url = mtgAvatarUrl(styleId, seed, bg === 'transparent' ? undefined : bg, extra);
      onSelect(url);
    },
    [styleId, seed, extra, onSelect]
  );

  // When extra (scale/rotate/flip) changes, re-emit the current selection so
  // the parent preview stays in sync with the updated URL.
  useEffect(() => {
    if (chosenBg === null) return;
    const url = mtgAvatarUrl(
      styleId,
      seed,
      chosenBg === 'transparent' ? undefined : chosenBg,
      extra
    );
    onSelect(url);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [extra]);

  return (
    <div className="space-y-4">
      {/* ── Class selector ────────────────────────────────────────────── */}
      <div className="space-y-1">
        <Label className="text-xs text-muted-foreground">⚔ Class</Label>
        <div className="flex flex-wrap gap-1.5">
          {MTG_STYLES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setStyleId(s.id);
                onClassChange?.(s.id);
              }}
              className={cn(
                'rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
                styleId === s.id
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border text-muted-foreground hover:border-muted-foreground hover:text-foreground'
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Seed input ────────────────────────────────────────────────── */}
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">
          Seed (determines your avatar's look)
        </Label>
        <div className="flex gap-2">
          <Input
            value={seed}
            onChange={(e) => setSeed(e.target.value)}
            placeholder="Enter any word or phrase…"
            className="h-8 flex-1 text-sm"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 shrink-0 gap-1.5"
            onClick={() => setSeed(randomSeed())}
            title="Randomize seed"
          >
            <Shuffle className="h-3.5 w-3.5" />
            Random
          </Button>
        </div>
      </div>

      {/* ── Extra options ─────────────────────────────────────────────── */}
      <div className="space-y-3 rounded-lg border bg-muted/20 p-3">
        <Label className="text-xs text-muted-foreground">Customise</Label>

        {/* Scale */}
        <div className="flex items-center gap-3">
          <span className="w-12 shrink-0 text-xs text-muted-foreground">Scale</span>
          <input
            type="range"
            min={50}
            max={150}
            step={5}
            value={extra.scale}
            onChange={(e) => setExtra((x) => ({ ...x, scale: Number(e.target.value) }))}
            className="h-1.5 flex-1 accent-primary"
          />
          <span className="w-8 text-right text-xs tabular-nums">{extra.scale}%</span>
        </div>

        {/* Rotate */}
        <div className="flex items-center gap-3">
          <span className="w-12 shrink-0 text-xs text-muted-foreground">Rotate</span>
          <input
            type="range"
            min={-30}
            max={30}
            step={5}
            value={extra.rotate}
            onChange={(e) => setExtra((x) => ({ ...x, rotate: Number(e.target.value) }))}
            className="h-1.5 flex-1 accent-primary"
          />
          <span className="w-8 text-right text-xs tabular-nums">
            {extra.rotate > 0 ? `+${extra.rotate}` : extra.rotate}°
          </span>
        </div>

        {/* Flip */}
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">Mirror (flip)</span>
          <button
            type="button"
            role="switch"
            aria-checked={extra.flip}
            onClick={() => setExtra((x) => ({ ...x, flip: !x.flip }))}
            className={cn(
              'relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent transition-colors',
              extra.flip ? 'bg-primary' : 'bg-input'
            )}
          >
            <span
              className={cn(
                'pointer-events-none block h-4 w-4 rounded-full bg-background shadow-sm transition-transform',
                extra.flip ? 'translate-x-4' : 'translate-x-0'
              )}
            />
          </button>
        </div>

        {/* Eyebrows */}
        <div className="flex items-start gap-3">
          <span className="w-16 shrink-0 pt-1 text-xs text-muted-foreground">Eyebrows</span>
          <div className="flex flex-wrap gap-1">
            {([undefined, ...EYEBROW_VARIANTS] as Array<EyebrowVariant | undefined>).map((v) => (
              <button
                key={v ?? 'auto'}
                type="button"
                onClick={() => setExtra((x) => ({ ...x, eyebrows: v }))}
                className={cn(
                  'rounded border px-2 py-0.5 text-xs transition-colors',
                  extra.eyebrows === v
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border text-muted-foreground hover:border-muted-foreground'
                )}
              >
                {v ?? 'auto'}
              </button>
            ))}
          </div>
        </div>

        {/* Eyes */}
        <div className="flex items-start gap-3">
          <span className="w-16 shrink-0 pt-1 text-xs text-muted-foreground">Eyes</span>
          <div className="flex flex-wrap gap-1">
            {([undefined, ...EYE_VARIANTS] as Array<EyeVariant | undefined>).map((v) => (
              <button
                key={v ?? 'auto'}
                type="button"
                onClick={() => setExtra((x) => ({ ...x, eyes: v }))}
                className={cn(
                  'rounded border px-2 py-0.5 text-xs transition-colors',
                  extra.eyes === v
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border text-muted-foreground hover:border-muted-foreground'
                )}
              >
                {v ?? 'auto'}
              </button>
            ))}
          </div>
        </div>

        {/* Glasses */}
        <div className="flex items-start gap-3">
          <span className="w-16 shrink-0 pt-1 text-xs text-muted-foreground">Glasses</span>
          <div className="flex flex-wrap gap-1">
            {([undefined, ...GLASSES_VARIANTS] as Array<GlassesVariant | undefined>).map((v) => (
              <button
                key={v ?? 'auto'}
                type="button"
                onClick={() => setExtra((x) => ({ ...x, glasses: v }))}
                className={cn(
                  'rounded border px-2 py-0.5 text-xs transition-colors',
                  extra.glasses === v
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border text-muted-foreground hover:border-muted-foreground'
                )}
              >
                {v ?? 'auto'}
              </button>
            ))}
          </div>
        </div>

        {/* Mouth */}
        <div className="flex items-start gap-3">
          <span className="w-16 shrink-0 pt-1 text-xs text-muted-foreground">Mouth</span>
          <div className="flex flex-wrap gap-1">
            {([undefined, ...MOUTH_VARIANTS] as Array<MouthVariant | undefined>).map((v) => (
              <button
                key={v ?? 'auto'}
                type="button"
                onClick={() => setExtra((x) => ({ ...x, mouth: v }))}
                className={cn(
                  'rounded border px-2 py-0.5 text-xs transition-colors',
                  extra.mouth === v
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border text-muted-foreground hover:border-muted-foreground'
                )}
              >
                {v ?? 'auto'}
              </button>
            ))}
          </div>
        </div>

        {/* Reset */}
        {/* Clothing Color */}
        <div className="space-y-1.5">
          <p className="text-xs text-muted-foreground">Clothing Color</p>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { hex: undefined, label: 'Auto' },
                { hex: 'c0392b', label: 'Red' },
                { hex: 'e67e22', label: 'Orange' },
                { hex: 'd4ac0d', label: 'Gold' },
                { hex: '27ae60', label: 'Green' },
                { hex: '1a5276', label: 'Navy' },
                { hex: '2980b9', label: 'Blue' },
                { hex: '8e44ad', label: 'Purple' },
                { hex: '2c3e50', label: 'Dark' },
                { hex: '7f8c8d', label: 'Gray' },
                { hex: 'f5f5f5', label: 'White' },
                { hex: '1c1c1c', label: 'Black' },
                { hex: '6b4226', label: 'Brown' },
                { hex: 'c0a060', label: 'Tan' },
                { hex: '196f3d', label: 'Forest' },
                { hex: 'b7950b', label: 'Brass' },
              ] as { hex: string | undefined; label: string }[]
            ).map(({ hex, label }) => (
              <button
                key={hex ?? 'auto'}
                type="button"
                onClick={() => setExtra((x) => ({ ...x, clothingColor: hex }))}
                className={[
                  'rounded border px-2 py-0.5 text-xs transition-colors',
                  extra.clothingColor === hex
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border text-muted-foreground hover:border-muted-foreground',
                ].join(' ')}
                style={hex ? { borderLeftColor: `#${hex}`, borderLeftWidth: 3 } : undefined}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Reset */}
        {(extra.flip ||
          extra.scale !== 100 ||
          extra.rotate !== 0 ||
          extra.eyebrows ||
          extra.eyes ||
          extra.glasses ||
          extra.mouth ||
          extra.clothingColor) && (
          <button
            type="button"
            onClick={() =>
              setExtra({
                flip: false,
                scale: 100,
                rotate: 0,
                eyebrows: undefined,
                eyes: undefined,
                glasses: undefined,
                mouth: undefined,
                clothingColor: undefined,
              })
            }
            className="text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
          >
            Reset to defaults
          </button>
        )}
      </div>

      {/* ── Colour variant grid ───────────────────────────────────────── */}
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">
          Choose a colour variant — click to select
        </Label>
        <div className="grid grid-cols-6 gap-2">
          {activeEntry.bgColors.map((bg) => {
            const url = mtgAvatarUrl(styleId, seed, bg, extra);
            const isChosen = chosenBg === bg;
            return (
              <button
                key={bg}
                type="button"
                onClick={() => handleChoose(bg)}
                className={cn(
                  'relative aspect-square overflow-hidden rounded-lg border-2 transition-all',
                  isChosen
                    ? 'scale-105 border-primary shadow-md'
                    : 'border-transparent hover:border-muted-foreground/40'
                )}
                title={`Background #${bg}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt="" className="h-full w-full object-cover" loading="lazy" />
                {isChosen && (
                  <div className="absolute right-0.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary">
                    <Check className="h-2.5 w-2.5 text-primary-foreground" />
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── No-background option ──────────────────────────────────────── */}
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Or without background</Label>
        {(() => {
          const url = mtgAvatarUrl(styleId, seed, undefined, extra);
          const isChosen = chosenBg === 'transparent';
          return (
            <button
              type="button"
              onClick={() => handleChoose('transparent')}
              className={cn(
                'flex w-full items-center gap-3 rounded-lg border-2 px-3 py-2 text-left transition-all',
                isChosen
                  ? 'border-primary bg-primary/5'
                  : 'border-border hover:border-muted-foreground/50'
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt="" className="h-9 w-9 rounded-md bg-muted" loading="lazy" />
              <div>
                <p className="text-sm font-medium">Transparent background</p>
                <p className="text-xs text-muted-foreground">Works on any background</p>
              </div>
              {isChosen && <Check className="ml-auto h-4 w-4 text-primary" />}
            </button>
          );
        })()}
      </div>
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default function MyProfilePage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState('');
  const [avatarTab, setAvatarTab] = useState<'upload' | 'dicebear'>('upload');
  const [pendingDicebearUrl, setPendingDicebearUrl] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Redirect unauthenticated users
  useEffect(() => {
    if (status === 'unauthenticated') router.push('/auth/signin');
  }, [status, router]);

  const { data: me, isLoading } = trpc.users.me.useQuery(undefined, {
    enabled: status === 'authenticated',
  });

  const form = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: '', bio: '' },
  });

  // Populate form once data arrives
  useEffect(() => {
    if (me) {
      form.reset({ name: me.name ?? '', bio: (me as any).bio ?? '' });
      setAvatarUrl(me.image ?? '');
    }
  }, [me, form]);

  // ── Upload photo handler ───────────────────────────────────────────────
  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setAvatarError('');
    setAvatarUploading(true);

    const localPreview = URL.createObjectURL(file);
    setAvatarUrl(localPreview);

    try {
      const body = new FormData();
      body.append('file', file);

      const res = await fetch('/api/upload/avatar', { method: 'POST', body });
      const json = await res.json();

      if (!res.ok) {
        setAvatarError(json.error ?? 'Upload failed');
        setAvatarUrl(me?.image ?? '');
      } else {
        setAvatarUrl(json.url);
      }
    } catch {
      setAvatarError('Upload failed. Please try again.');
      setAvatarUrl(me?.image ?? '');
    } finally {
      setAvatarUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  // ── DiceBear / MTG avatar save handler ────────────────────────────────
  const setAvatar = trpc.users.setAvatar.useMutation({
    onSuccess: ({ url }) => {
      setAvatarUrl(url);
      setPendingDicebearUrl('');
      setAvatarError('');
    },
    onError: (err) => setAvatarError(err.message),
  });

  // ── Profile save ───────────────────────────────────────────────────────
  const updateProfile = trpc.users.updateProfile.useMutation({
    onSuccess: () => {
      setSaved(true);
      setError('');
      setTimeout(() => setSaved(false), 3000);
    },
    onError: (err) => {
      setError(err.message);
      setSaved(false);
    },
  });

  const onSubmit = form.handleSubmit((data) => {
    setError('');
    setSaved(false);
    updateProfile.mutate(data);
  });

  const watchName = form.watch('name');

  const initials = (watchName || me?.name || 'U')
    .split(' ')
    .map((w: string) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  if (status === 'loading' || isLoading) {
    return (
      <div className="container max-w-2xl space-y-4 py-8">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (!me) return null;

  return (
    <div className="container max-w-2xl space-y-6 py-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="mb-1 text-3xl font-bold">My Profile</h1>
          <p className="text-sm text-muted-foreground">
            How others see you on MTG Cube Rec.{' '}
            <Link
              href={`/profile/${me?.slug ?? session?.user?.id}`}
              className="inline-flex items-center gap-1 text-primary hover:underline"
            >
              View public profile <ExternalLink className="h-3 w-3" />
            </Link>
          </p>
        </div>
        <Button variant="outline" size="sm" asChild className="shrink-0">
          <Link href="/profile/analytics">
            <BarChart2 className="mr-1.5 h-3.5 w-3.5" />
            Analytics
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Profile Details</CardTitle>
          <CardDescription>Update your display name, bio, and avatar</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-6">
            {error && (
              <Alert variant="destructive">
                <p className="text-sm">{error}</p>
              </Alert>
            )}

            {saved && (
              <Alert className="border-green-200 bg-green-50 text-green-800">
                <CheckCircle2 className="mr-1.5 inline h-4 w-4" />
                Profile saved successfully.
              </Alert>
            )}

            {/* ── Avatar section ───────────────────────────────────────── */}
            <div className="space-y-3">
              <Label>Avatar</Label>

              {/* Current avatar preview */}
              <div className="flex items-center gap-4">
                <div className="relative shrink-0">
                  <Avatar className="h-20 w-20 ring-2 ring-border">
                    <AvatarImage src={avatarUrl} alt={watchName} />
                    <AvatarFallback className="text-xl font-semibold">{initials}</AvatarFallback>
                  </Avatar>
                  {(avatarUploading || setAvatar.isLoading) && (
                    <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40">
                      <Loader2 className="h-6 w-6 animate-spin text-white" />
                    </div>
                  )}
                </div>
                <div className="text-sm text-muted-foreground">
                  <p className="font-medium text-foreground">{watchName || me.name}</p>
                  <p className="mt-0.5 text-xs">
                    {avatarUrl?.includes('dicebear.com')
                      ? 'Avatar active'
                      : avatarUrl
                        ? 'Uploaded photo active'
                        : 'No avatar set'}
                  </p>
                </div>
              </div>

              {/* Tab switcher */}
              <div className="flex w-fit overflow-hidden rounded-lg border">
                <button
                  type="button"
                  onClick={() => setAvatarTab('upload')}
                  className={cn(
                    'px-4 py-1.5 text-sm font-medium transition-colors',
                    avatarTab === 'upload'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  )}
                >
                  Upload photo
                </button>
                <button
                  type="button"
                  onClick={() => setAvatarTab('dicebear')}
                  className={cn(
                    'px-4 py-1.5 text-sm font-medium transition-colors',
                    avatarTab === 'dicebear'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  )}
                >
                  Avatar
                </button>
              </div>

              {/* Upload tab */}
              {avatarTab === 'upload' && (
                <div className="space-y-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="hidden"
                    onChange={handleAvatarChange}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={avatarUploading}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {avatarUploading ? (
                      <>
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> Uploading…
                      </>
                    ) : (
                      <>
                        <Upload className="mr-1.5 h-3.5 w-3.5" /> Upload photo
                      </>
                    )}
                  </Button>
                  <p className="text-xs text-muted-foreground">
                    JPEG, PNG, WebP or GIF · max 5 MB · saved immediately on select
                  </p>
                  {avatarTab === 'upload' && avatarError && (
                    <p className="text-xs text-destructive">{avatarError}</p>
                  )}
                </div>
              )}

              {/* DiceBear tab */}
              {avatarTab === 'dicebear' && (
                <div className="space-y-4 rounded-lg border bg-muted/30 p-4">
                  <DiceBearPicker
                    defaultSeed={me.name ?? session?.user?.id ?? 'cube'}
                    onSelect={(url) => setPendingDicebearUrl(url)}
                    onClassChange={(creatureClass) => {
                      const current = form.getValues('name');
                      if (!current || isMtgGeneratedName(current)) {
                        form.setValue('name', generateMtgName(creatureClass), {
                          shouldDirty: true,
                        });
                      }
                    }}
                  />

                  {pendingDicebearUrl && (
                    <div className="flex items-center gap-3 border-t pt-1">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={pendingDicebearUrl}
                        alt="Selected avatar"
                        className="h-10 w-10 rounded-full border bg-muted"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium">Avatar selected</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {pendingDicebearUrl}
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        disabled={setAvatar.isLoading}
                        onClick={() => setAvatar.mutate({ url: pendingDicebearUrl })}
                        className="shrink-0"
                      >
                        {setAvatar.isLoading ? (
                          <>
                            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> Saving…
                          </>
                        ) : (
                          <>
                            <Check className="mr-1.5 h-3.5 w-3.5" /> Use this avatar
                          </>
                        )}
                      </Button>
                    </div>
                  )}

                  {avatarTab === 'dicebear' && avatarError && (
                    <p className="text-xs text-destructive">{avatarError}</p>
                  )}
                </div>
              )}
            </div>

            <Separator />

            {/* Display name */}
            <div className="space-y-1.5">
              <Label htmlFor="name">Display Name *</Label>
              <Input
                id="name"
                {...form.register('name')}
                placeholder="Your name"
                disabled={updateProfile.isLoading}
              />
              {form.formState.errors.name && (
                <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>
              )}
            </div>

            {/* Bio */}
            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between">
                <Label htmlFor="bio">Bio</Label>
                <span className="text-xs text-muted-foreground">
                  {(form.watch('bio') ?? '').length} / 500
                </span>
              </div>
              <Textarea
                id="bio"
                {...form.register('bio')}
                placeholder="Tell other cube enthusiasts a bit about yourself..."
                rows={4}
                disabled={updateProfile.isLoading}
              />
              {form.formState.errors.bio && (
                <p className="text-xs text-destructive">{form.formState.errors.bio.message}</p>
              )}
            </div>

            <Separator />

            {/* Read-only account info */}
            <div className="space-y-3">
              <h3 className="text-sm font-medium text-muted-foreground">Account Info</h3>
              {me.email && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Email</span>
                  <span className="font-medium">{me.email}</span>
                </div>
              )}
              {me.phone && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Phone</span>
                  <span className="font-medium">{me.phone}</span>
                </div>
              )}
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Member since</span>
                <span className="font-medium">
                  {me.createdAt
                    ? new Date(me.createdAt).toLocaleDateString('en-US', {
                        month: 'long',
                        year: 'numeric',
                      })
                    : '—'}
                </span>
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <Button
                type="submit"
                disabled={updateProfile.isLoading || !form.formState.isDirty}
                className="flex-1"
              >
                {updateProfile.isLoading ? 'Saving…' : 'Save Changes'}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => form.reset()}
                disabled={updateProfile.isLoading || !form.formState.isDirty}
              >
                Discard
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card id="privacy-choices">
        <CardHeader>
          <CardTitle>Browser Privacy Choices</CardTitle>
          <CardDescription>
            Review the optional cookies and storage used on this browser.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm leading-6 text-muted-foreground">
            These choices stay with this browser, whether or not a profile exists, and can be
            changed at any time.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <CookieSettingsButton
              className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-sm font-medium shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground"
              style={{ color: 'var(--cr-foreground)' }}
            >
              <ShieldCheck className="mr-2 h-4 w-4" />
              Manage privacy choices
            </CookieSettingsButton>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/privacy">Read the privacy and storage notice</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
