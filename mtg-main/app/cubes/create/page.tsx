'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { MarkdownEditor } from '@/components/markdown-editor';
import { MarkdownPreview } from '@/components/markdown-editor';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert } from '@/components/ui/alert';
import { CardSearch } from '@/components/card-search';
import { CardImageCropper } from '@/components/card-image-cropper';

const createCubeSchema = z.object({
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
});

type CreateCubeForm = z.infer<typeof createCubeSchema>;

export default function CreateCubePage() {
  const router = useRouter();
  const [error, setError] = useState('');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageUploading, setImageUploading] = useState(false);
  const [imageError, setImageError] = useState('');
  const [coverTab, setCoverTab] = useState<'upload' | 'card'>('upload');
  const [cropImageUrl, setCropImageUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<CreateCubeForm>({
    resolver: zodResolver(createCubeSchema),
    defaultValues: {
      name: '',
      description: '',
      coverImage: null,
      format: 'VINTAGE' as const,
      size: 360,
      powerLevel: 'UNPOWERED' as const,
      visibility: 'PUBLIC' as const,
    },
  });

  const createCube = trpc.cubes.create.useMutation({
    onSuccess: (data) => {
      router.push(`/cubes/${data.slug ?? data.id}`);
    },
    onError: (err) => {
      if ((err as any).data?.code === 'UNAUTHORIZED') {
        // Stale JWT — clear it and redirect to sign-in
        import('next-auth/react').then(({ signOut }) => signOut({ callbackUrl: '/auth/signin' }));
        return;
      }
      setError(err.message);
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

    // Show local preview immediately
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
        form.setValue('coverImage', null);
      } else {
        form.setValue('coverImage', json.url, { shouldValidate: true });
      }
    } catch {
      setImageError('Upload failed. Please try again.');
      setImagePreview(null);
      form.setValue('coverImage', null);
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
    setError('');
    await createCube.mutateAsync(data);
  });

  const isSubmitting = createCube.isLoading || imageUploading;

  return (
    <div className="container max-w-5xl py-8">
      <div className="mb-8">
        <h1 className="mb-2 text-4xl font-bold">Create New Cube</h1>
        <p className="text-muted-foreground">
          Set up your cube with basic information. You can add cards later.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Cube Details</CardTitle>
          <CardDescription>Provide basic information about your cube</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-6">
            {error && (
              <Alert variant="destructive">
                <p>{error}</p>
              </Alert>
            )}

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
                {imagePreview ? (
                  <Image
                    src={imagePreview}
                    alt="Cover preview"
                    fill
                    className="object-cover"
                    unoptimized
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

              {imagePreview ? (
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
                </div>
              )}

              {/* Card picker / cropper — only shown when no image is set */}
              {!imagePreview && coverTab === 'card' && (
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
              <Label>Description</Label>
              <Controller
                name="description"
                control={form.control}
                render={({ field }) => (
                  <Tabs defaultValue="write">
                    <TabsList className="mb-1">
                      <TabsTrigger value="write">Write</TabsTrigger>
                      <TabsTrigger value="preview">Preview</TabsTrigger>
                    </TabsList>
                    <TabsContent value="write">
                      <MarkdownEditor
                        value={field.value ?? ''}
                        onChange={field.onChange}
                        height={200}
                        preview="edit"
                        disabled={isSubmitting}
                      />
                    </TabsContent>
                    <TabsContent value="preview">
                      <MarkdownPreview value={field.value ?? ''} height={200} />
                    </TabsContent>
                  </Tabs>
                )}
              />
              {form.formState.errors.description && (
                <p className="text-sm text-destructive">
                  {form.formState.errors.description.message}
                </p>
              )}
              <p className="text-sm text-muted-foreground">
                Optional: Supports **bold**, *italic*, lists, and other markdown formatting
              </p>
            </div>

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
              <p className="text-sm text-muted-foreground">
                Choose the format that best describes your cube
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="size">Cube Size *</Label>
              <Select
                value={form.watch('size').toString()}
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
              <p className="text-sm text-muted-foreground">
                Choose your target cube size. You can adjust this later.
              </p>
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
              <p className="text-sm text-muted-foreground">Indicate the power level of your cube</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="visibility">Visibility</Label>
              <Select
                value={form.watch('visibility')}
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
              <p className="text-sm text-muted-foreground">You can change this setting anytime</p>
            </div>

            <div className="flex gap-4">
              <Button type="submit" disabled={isSubmitting} className="flex-1">
                {createCube.isLoading
                  ? 'Creating...'
                  : imageUploading
                    ? 'Uploading image…'
                    : 'Create Cube'}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => router.back()}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="mt-8 rounded-lg bg-muted p-4">
        <h3 className="mb-2 font-semibold">Next Steps</h3>
        <ul className="space-y-1 text-sm text-muted-foreground">
          <li>• Add cards to your cube using the card search</li>
          <li>• Organize cards into custom categories</li>
          <li>• Use the maybeboard to track potential additions</li>
          <li>• Get AI-powered recommendations for your cube</li>
          <li>• Create draft sessions to test your cube</li>
        </ul>
      </div>
    </div>
  );
}
