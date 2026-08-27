'use client';

import { useRef, useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import { CardSearch } from '@/components/card-search';
import { CardImageCropper } from '@/components/card-image-cropper';
import { useToast } from '@/hooks/use-toast';
import { Check, X, GalleryHorizontalEnd } from 'lucide-react';

const updateCubeSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  description: z.string().max(500).optional(),
  coverImage: z.string().url().optional().nullable(),
  format: z.enum([
    'VINTAGE',
    'LEGACY',
    'MODERN',
    'PIONEER',
    'STANDARD',
    'PEASANT',
    'PAUPER',
    'CUSTOM',
  ]),
  size: z.number().min(180).max(720),
  powerLevel: z.enum(['POWERED', 'UNPOWERED', 'BUDGET', 'CASUAL']),
  visibility: z.enum(['PUBLIC', 'UNLISTED', 'PRIVATE']),
  singleton: z.boolean(),
  packSize: z.number().min(1).max(20),
  numPacks: z.number().min(1).max(10),
});

type UpdateCubeForm = z.infer<typeof updateCubeSchema>;

export default function EditCubePage() {
  const params = useParams();
  const router = useRouter();
  const cubeId = params.id as string;
  const { toast } = useToast();

  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageUploading, setImageUploading] = useState(false);
  const [imageError, setImageError] = useState('');
  const [coverTab, setCoverTab] = useState<'upload' | 'card' | 'carousel'>('upload');
  const [cropImageUrl, setCropImageUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: cube, isLoading } = trpc.cubes.getById.useQuery({ id: cubeId });

  // ── Carousel / key-card state ─────────────────────────────────────────────
  const [selectedKeyIds, setSelectedKeyIds] = useState<Set<string>>(new Set());
  // Track whether we've done the one-time initial tab selection
  const tabInitialised = useRef(false);

  // Always fetch key cards — needed both for the carousel UI and to determine
  // the correct initial tab when the cube loads.
  const { data: keyCardsData, isLoading: keyCardsLoading } = trpc.cubes.getKeyCards.useQuery(
    { id: cubeId }
  );

  // Pre-seed key-card selection and set the initial tab once both the cube
  // and its key cards have loaded.
  useEffect(() => {
    if (!keyCardsData || tabInitialised.current) return;
    tabInitialised.current = true;

    setSelectedKeyIds(new Set(keyCardsData.filter((c) => c.isKeyCard).map((c) => c.id)));

    // Only auto-select the carousel tab when there's no cover image and at
    // least one key card has been saved — otherwise leave the default 'upload'.
    const hasSavedCoverImage = !!(cube as any)?.coverImage;
    const hasKeyCards = keyCardsData.some((c) => c.isKeyCard);
    if (!hasSavedCoverImage && hasKeyCards) {
      setCoverTab('carousel');
    }
  }, [keyCardsData, cube]);

  const setKeyCardsMutation = trpc.cubes.setKeyCards.useMutation({
    onSuccess: () => toast({ title: 'Key cards saved' }),
    onError: (err) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });

  function toggleKeyCard(id: string) {
    setSelectedKeyIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else if (next.size < 8) next.add(id);
      return next;
    });
  }

  const form = useForm<UpdateCubeForm>({
    resolver: zodResolver(updateCubeSchema),
    values: cube
      ? {
          name: cube.name,
          description: cube.description || '',
          coverImage: (cube as any).coverImage ?? null,
          format: cube.format as any,
          size: cube.size,
          powerLevel: cube.powerLevel as any,
          visibility: (cube.visibility ?? 'PUBLIC') as any,
          singleton: cube.singleton,
          packSize: cube.packSize,
          numPacks: cube.numPacks,
        }
      : undefined,
  });

  // Seed preview from saved cover image once cube loads (only once)
  const savedCoverImage = (cube as any)?.coverImage as string | null | undefined;
  // Use the real CUID from the loaded cube — params.id may be a slug
  const realCubeId = (cube as any)?.id as string | undefined;

  function saveKeyCards() {
    const realId = realCubeId ?? cubeId;
    setKeyCardsMutation.mutate({ cubeId: realId, cardIds: Array.from(selectedKeyIds) });
  }

  useEffect(() => {
    if (savedCoverImage) {
      setImagePreview(savedCoverImage);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedCoverImage]);

  const updateCube = trpc.cubes.update.useMutation({
    onSuccess: () => {
      router.push(`/cubes/${cubeId}`);
    },
  });

  async function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setImageError('');

    const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!ALLOWED.includes(file.type)) {
      setImageError('File must be a JPEG, PNG, WebP, or GIF image.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setImageError('Image must be 10 MB or smaller.');
      return;
    }

    setImagePreview(URL.createObjectURL(file));
    setImageUploading(true);

    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/upload/cube-image', { method: 'POST', body: fd });
      const json = await res.json();
      if (!res.ok) {
        setImageError(json.error ?? 'Upload failed.');
        setImagePreview(null);
        form.setValue('coverImage', savedCoverImage ?? null);
      } else {
        form.setValue('coverImage', json.url, { shouldValidate: true });
      }
    } catch {
      setImageError('Upload failed. Please try again.');
      setImagePreview(null);
      form.setValue('coverImage', savedCoverImage ?? null);
    } finally {
      setImageUploading(false);
    }
  }

  function handleRemoveImage() {
    setImagePreview(null);
    setCropImageUrl(null);
    form.setValue('coverImage', null);
    setImageError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  const onSubmit = form.handleSubmit(async (data) => {
    await updateCube.mutateAsync({ id: realCubeId ?? cubeId, ...data });
  });

  const isSubmitting = updateCube.isLoading || imageUploading;

  // The URL shown in the preview box: local blob while uploading, otherwise the form value
  const displayPreview = imagePreview ?? (form.watch('coverImage') || null);

  if (isLoading) {
    return (
      <div className="container max-w-2xl py-8">
        <Skeleton className="mb-4 h-12 w-3/4" />
        <Skeleton className="mb-8 h-6 w-1/2" />
        <Card>
          <CardContent className="py-8">
            <div className="space-y-4">
              {[...Array(6)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!cube) {
    return (
      <div className="container max-w-2xl py-8">
        <Card>
          <CardContent className="py-8 text-center">
            <p className="text-muted-foreground">Cube not found</p>
            <Button onClick={() => router.push('/cubes')} className="mt-4">
              Back to Cubes
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container max-w-2xl py-8">
      <div className="mb-8">
        <h1 className="mb-2 text-4xl font-bold">Edit Cube</h1>
        <p className="text-muted-foreground">Update your cube's settings and information</p>
      </div>

      <form onSubmit={onSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Basic Information</CardTitle>
            <CardDescription>Core details about your cube</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Cover Image */}
            <div className="space-y-2">
              <Label>Cover Image</Label>
              {/* 16:9 preview — same size as the cover image on a cube card tile */}
              <div
                className="relative flex aspect-video w-72 cursor-pointer items-center justify-center overflow-hidden rounded-md border bg-muted"
                onClick={() =>
                  coverTab === 'upload' && !isSubmitting && fileInputRef.current?.click()
                }
              >
                {displayPreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={displayPreview}
                    alt="Cover preview"
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                ) : (
                  <span className="px-2 text-center text-xs text-muted-foreground">
                    {coverTab === 'upload' ? 'Click to upload' : 'Select a card below'}
                  </span>
                )}
                {imageUploading && (
                  <div className="absolute inset-0 flex items-center justify-center bg-background/60 text-xs font-medium">
                    Uploading…
                  </div>
                )}
              </div>

              {displayPreview ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleRemoveImage}
                  disabled={isSubmitting}
                  className="text-destructive hover:text-destructive"
                >
                  Remove
                </Button>
              ) : (
                <div className="space-y-3">
                  {/* Tab switcher */}
                  <div className="flex w-fit gap-1 rounded-md border p-0.5">
                    <button
                      type="button"
                      onClick={() => setCoverTab('upload')}
                      className={`rounded px-3 py-1 text-xs font-medium transition-colors ${coverTab === 'upload' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'}`}
                    >
                      Upload Image
                    </button>
                    <button
                      type="button"
                      onClick={() => setCoverTab('card')}
                      className={`rounded px-3 py-1 text-xs font-medium transition-colors ${coverTab === 'card' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'}`}
                    >
                      Pick from Card
                    </button>
                    <button
                      type="button"
                      onClick={() => setCoverTab('carousel')}
                      className={`flex items-center gap-1 rounded px-3 py-1 text-xs font-medium transition-colors ${coverTab === 'carousel' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'}`}
                    >
                      <GalleryHorizontalEnd className="h-3 w-3" />
                      Card Carousel
                    </button>
                  </div>

                  {coverTab === 'upload' && (
                    <div className="space-y-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        className="hidden"
                        onChange={handleImageChange}
                        disabled={isSubmitting}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isSubmitting}
                      >
                        Choose File
                      </Button>
                      <p className="text-xs text-muted-foreground">
                        JPEG, PNG, WebP, or GIF · max 10 MB
                      </p>
                      {imageError && <p className="text-sm text-destructive">{imageError}</p>}
                    </div>
                  )}

                  {coverTab === 'card' && (
                    <p className="text-xs text-muted-foreground">
                      Search for a card and click it to use its art as the cover image.
                    </p>
                  )}

                  {coverTab === 'carousel' && (
                    <p className="text-xs text-muted-foreground">
                      Select up to 8 cards from your cube to rotate in the carousel. Key cards
                      appear first.
                    </p>
                  )}
                </div>
              )}

              {/* Card picker / cropper — only shown when no image is set */}
              {!displayPreview && coverTab === 'card' && (
                <div className="mt-3 rounded-md border bg-muted/30 p-3">
                  {cropImageUrl ? (
                    <CardImageCropper
                      imageUrl={cropImageUrl}
                      onCrop={(uploadedUrl, previewDataUrl) => {
                        setImagePreview(previewDataUrl);
                        form.setValue('coverImage', uploadedUrl, { shouldValidate: true });
                        setImageError('');
                        setCropImageUrl(null);
                      }}
                      onCancel={() => setCropImageUrl(null)}
                    />
                  ) : (
                    <CardSearch
                      onCardSelect={(card) => {
                        if (card.imageUrl) setCropImageUrl(card.imageUrl);
                      }}
                    />
                  )}
                </div>
              )}

              {/* ── Card Carousel tab ────────────────────────────────────────── */}
              {coverTab === 'carousel' && (
                <div className="mt-3 space-y-4 rounded-md border bg-muted/30 p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium">
                      Key Cards{' '}
                      <span className="text-xs font-normal text-muted-foreground">
                        ({selectedKeyIds.size} / 8 selected)
                      </span>
                    </p>
                    <div className="flex items-center gap-2">
                      {selectedKeyIds.size > 0 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs text-muted-foreground"
                          onClick={() => setSelectedKeyIds(new Set())}
                        >
                          <X className="mr-1 h-3 w-3" />
                          Clear all
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        className="h-7 px-3 text-xs"
                        disabled={setKeyCardsMutation.isLoading}
                        onClick={saveKeyCards}
                      >
                        <Check className="mr-1.5 h-3 w-3" />
                        {setKeyCardsMutation.isLoading ? 'Saving…' : 'Save Key Cards'}
                      </Button>
                    </div>
                  </div>

                  {/* Currently selected key cards preview strip */}
                  {selectedKeyIds.size > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {(keyCardsData ?? [])
                        .filter((c) => selectedKeyIds.has(c.id))
                        .map((card) => (
                          <div key={card.id} className="group relative">
                            {card.imageUrl && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={card.imageUrl}
                                alt={card.name}
                                width={60}
                                height={84}
                                className="rounded border-2 border-primary object-cover shadow"
                              />
                            )}
                            <button
                              type="button"
                              onClick={() => toggleKeyCard(card.id)}
                              className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-white opacity-0 transition group-hover:opacity-100"
                              title={`Remove ${card.name}`}
                            >
                              <X className="h-2.5 w-2.5" />
                            </button>
                          </div>
                        ))}
                    </div>
                  )}

                  {/* Card search — static mode against the cube's card list */}
                  {keyCardsLoading ? (
                    <div className="space-y-2">
                      {[...Array(3)].map((_, i) => (
                        <Skeleton key={i} className="h-12 w-full" />
                      ))}
                    </div>
                  ) : !keyCardsData?.length ? (
                    <p className="py-4 text-center text-sm text-muted-foreground">
                      Add cards to your cube first, then come back to pick key cards for the
                      carousel.
                    </p>
                  ) : (
                    <CardSearch
                      staticCards={keyCardsData.map((c) => ({
                        scryfallId: c.id, // use cubeCard id as the key for selection tracking
                        name: c.name,
                        imageUrl: c.imageUrl,
                        // Fields CardSearch expects
                        manaCost: null,
                        cmc: 0,
                        colors: [],
                        colorIdentity: [],
                        type: '',
                        oracleText: null,
                        rarity: 'common',
                        set: '',
                        collectorNumber: '',
                      }))}
                      staticLoading={keyCardsLoading}
                      selectedCards={
                        new Set(
                          (keyCardsData ?? [])
                            .filter((c) => selectedKeyIds.has(c.id))
                            .map((c) => c.id)
                        )
                      }
                      onCardSelect={(card) => {
                        // card.scryfallId is the cubeCard id in this static context
                        const cubeCardId = card.scryfallId as string;
                        toggleKeyCard(cubeCardId);
                      }}
                    />
                  )}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="name">Cube Name *</Label>
              <Input
                id="name"
                {...form.register('name')}
                placeholder="My Awesome Cube"
                disabled={isSubmitting}
              />
              {form.formState.errors.name && (
                <p className="text-sm text-destructive">{form.formState.errors.name.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                {...form.register('description')}
                placeholder="Describe your cube's theme, power level, and design philosophy..."
                rows={4}
                disabled={isSubmitting}
              />
              {form.formState.errors.description && (
                <p className="text-sm text-destructive">
                  {form.formState.errors.description.message}
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Cube Configuration</CardTitle>
            <CardDescription>Format, size, and power level settings</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="format">Format *</Label>
              <Select
                value={form.watch('format')}
                onValueChange={(value) => form.setValue('format', value as any)}
                disabled={isSubmitting}
              >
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
              <Label htmlFor="size">Cube Size *</Label>
              <Select
                value={form.watch('size')?.toString() ?? ''}
                onValueChange={(value) => form.setValue('size', parseInt(value))}
                disabled={isSubmitting}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="180">180 cards (Micro Cube)</SelectItem>
                  <SelectItem value="360">360 cards (Standard)</SelectItem>
                  <SelectItem value="450">450 cards (Large)</SelectItem>
                  <SelectItem value="540">540 cards (Powered)</SelectItem>
                  <SelectItem value="720">720 cards (Maximum)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="powerLevel">Power Level *</Label>
              <Select
                value={form.watch('powerLevel')}
                onValueChange={(value) => form.setValue('powerLevel', value as any)}
                disabled={isSubmitting}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="POWERED">Powered (Black Lotus, Moxen, etc.)</SelectItem>
                  <SelectItem value="UNPOWERED">Unpowered (No Power 9)</SelectItem>
                  <SelectItem value="BUDGET">Budget (Affordable cards)</SelectItem>
                  <SelectItem value="CASUAL">Casual (Fun-focused)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Draft Settings</CardTitle>
            <CardDescription>Configure how drafts work with this cube</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="packSize">Pack Size</Label>
              <Select
                value={form.watch('packSize')?.toString() ?? ''}
                onValueChange={(value) => form.setValue('packSize', parseInt(value))}
                disabled={isSubmitting}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[...Array(20)].map((_, i) => (
                    <SelectItem key={i + 1} value={(i + 1).toString()}>
                      {i + 1} cards
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-sm text-muted-foreground">Number of cards in each draft pack</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="numPacks">Number of Packs</Label>
              <Select
                value={form.watch('numPacks')?.toString() ?? ''}
                onValueChange={(value) => form.setValue('numPacks', parseInt(value))}
                disabled={isSubmitting}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[...Array(10)].map((_, i) => (
                    <SelectItem key={i + 1} value={(i + 1).toString()}>
                      {i + 1} packs
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-sm text-muted-foreground">Number of packs each player opens</p>
            </div>

            <Separator />

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="singleton">Singleton</Label>
                <p className="text-sm text-muted-foreground">Only one copy of each card allowed</p>
              </div>
              <Switch
                id="singleton"
                checked={form.watch('singleton')}
                onCheckedChange={(checked) => form.setValue('singleton', checked)}
                disabled={isSubmitting}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Visibility</CardTitle>
            <CardDescription>Control who can see your cube</CardDescription>
          </CardHeader>
          <CardContent>
            <Select
              value={form.watch('visibility') ?? 'PUBLIC'}
              onValueChange={(value) => form.setValue('visibility', value as any)}
              disabled={isSubmitting}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="PUBLIC">Public (Anyone can view)</SelectItem>
                <SelectItem value="UNLISTED">Unlisted (Only via link)</SelectItem>
                <SelectItem value="PRIVATE">Private (Only you can see)</SelectItem>
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        {updateCube.error && (
          <Alert variant="destructive">
            <p>{updateCube.error.message}</p>
          </Alert>
        )}

        <div className="flex gap-4">
          <Button type="submit" disabled={isSubmitting} className="flex-1">
            {updateCube.isLoading
              ? 'Saving...'
              : imageUploading
                ? 'Uploading image…'
                : 'Save Changes'}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push(`/cubes/${cubeId}`)}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
}
