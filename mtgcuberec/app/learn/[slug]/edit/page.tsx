'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { MarkdownEditor, MarkdownPreview } from '@/components/markdown-editor';
import { CheckCircle2, ImageIcon, Loader2, SendHorizonal, Sparkles, X } from 'lucide-react';
import type { StrapiArticle } from '@/lib/strapi';

const articleSchema = z.object({
  title: z.string().min(5, 'Title must be at least 5 characters').max(120),
  summary: z.string().max(300).optional(),
  category: z.enum(['basics', 'strategy', 'deckbuilding', 'community', 'other']),
  content: z.string().min(200, 'Article must be at least 200 characters'),
});

type ArticleForm = z.infer<typeof articleSchema>;

const CATEGORY_OPTIONS = [
  { value: 'basics', label: 'Basics' },
  { value: 'strategy', label: 'Strategy' },
  { value: 'deckbuilding', label: 'Deckbuilding' },
  { value: 'community', label: 'Community' },
  { value: 'other', label: 'Other' },
];

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

type Step = 'loading' | 'write' | 'reviewing' | 'approved' | 'rejected' | 'error';

export default function EditArticlePage() {
  const { slug } = useParams() as { slug: string };
  const { data: session } = useSession();
  const router = useRouter();

  const [step, setStep] = useState<Step>('loading');
  const [article, setArticle] = useState<StrapiArticle | null>(null);
  const [reviewFeedback, setReviewFeedback] = useState('');
  const [reviewScore, setReviewScore] = useState<number | null>(null);
  const [pageError, setPageError] = useState('');

  // Cover image state
  // `coverPreview` is either a local object URL (new file) or the existing Strapi URL
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [imageError, setImageError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<ArticleForm>({
    resolver: zodResolver(articleSchema),
    defaultValues: { title: '', summary: '', category: 'strategy', content: '' },
  });

  // Fetch article on mount
  useEffect(() => {
    fetch(`/api/learn/articles/${slug}`)
      .then((r) => r.json())
      .then((data: { article?: StrapiArticle; error?: string }) => {
        if (data.error || !data.article) {
          setPageError(data.error ?? 'Article not found');
          setStep('error');
          return;
        }
        // Ownership check client-side (server also checks)
        if (data.article.authorId !== session?.user?.id) {
          router.replace('/learn');
          return;
        }
        setArticle(data.article);
        form.reset({
          title: data.article.title,
          summary: data.article.summary ?? '',
          category: data.article.category,
          content: data.article.content,
        });
        // coverImage.url is already absolute (resolved server-side in lib/strapi.ts)
        if (data.article.coverImage?.url) {
          setCoverPreview(data.article.coverImage.url);
        }
        setStep('write');
      })
      .catch(() => {
        setPageError('Failed to load article');
        setStep('error');
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    setImageError('');
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setImageError('Image must be a JPEG, PNG, WebP, or GIF.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setImageError('Image must be 10 MB or smaller.');
      return;
    }

    setCoverFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => setCoverPreview(ev.target?.result as string);
    reader.readAsDataURL(file);
  }

  function removeImage() {
    setCoverFile(null);
    setCoverPreview(null);
    setImageError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  async function handleSubmit(data: ArticleForm) {
    if (!article) return;
    setPageError('');
    setStep('reviewing');

    // Upload new cover image if the user picked one
    let coverImageId: number | undefined;
    if (coverFile) {
      try {
        const fd = new FormData();
        fd.append('file', coverFile);
        const res = await fetch('/api/learn/articles/upload', { method: 'POST', body: fd });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error ?? 'Image upload failed');
        coverImageId = json.id as number;
      } catch (err: unknown) {
        setPageError(err instanceof Error ? err.message : 'Image upload failed.');
        setStep('write');
        return;
      }
    }

    // Save updates
    try {
      const res = await fetch(`/api/learn/articles/${slug}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: data.title,
          summary: data.summary ?? '',
          category: data.category,
          content: data.content,
          ...(coverImageId !== undefined ? { coverImageId } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Failed to save');
    } catch (err: unknown) {
      setPageError(err instanceof Error ? err.message : 'Save failed');
      setStep('write');
      return;
    }

    // Re-submit for AI review
    try {
      const res = await fetch('/api/learn/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documentId: article.documentId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Review failed');

      setReviewFeedback(json.feedback);
      setReviewScore(json.score);
      setStep(json.approved ? 'approved' : 'rejected');
    } catch (err: unknown) {
      setPageError(err instanceof Error ? err.message : 'Review failed');
      setStep('write');
    }
  }

  if (step === 'loading') {
    return (
      <div className="container max-w-4xl space-y-4 py-10">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    );
  }

  if (step === 'error') {
    return (
      <div className="container max-w-xl space-y-4 py-24 text-center">
        <p className="text-muted-foreground">{pageError}</p>
        <Button onClick={() => router.push('/learn')}>Back to Learn</Button>
      </div>
    );
  }

  if (step === 'reviewing') {
    return (
      <div className="container max-w-xl space-y-4 py-24 text-center">
        <Sparkles className="mx-auto h-12 w-12 animate-pulse text-primary" />
        <h2 className="text-2xl font-bold">Re-reviewing your article…</h2>
        <p className="text-muted-foreground">Checking your revisions for quality and relevance.</p>
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (step === 'approved') {
    return (
      <div className="container max-w-xl space-y-4 py-24 text-center">
        <CheckCircle2 className="mx-auto h-14 w-14 text-green-500" />
        <h2 className="text-2xl font-bold">Article Published! 🎉</h2>
        <p className="text-muted-foreground">{reviewFeedback}</p>
        {reviewScore !== null && <Badge variant="outline">Quality score: {reviewScore}/100</Badge>}
        <div className="flex justify-center gap-3 pt-2">
          <Button onClick={() => router.push(`/learn/${slug}`)}>Read article</Button>
          <Button variant="outline" onClick={() => router.push('/learn')}>
            Browse articles
          </Button>
        </div>
      </div>
    );
  }

  if (step === 'rejected') {
    return (
      <div className="container max-w-xl space-y-6 py-16">
        <div className="space-y-3 text-center">
          <div className="text-4xl">📝</div>
          <h2 className="text-2xl font-bold">Still needs work</h2>
          {reviewScore !== null && (
            <Badge variant="outline">Quality score: {reviewScore}/100</Badge>
          )}
        </div>
        <Alert className="border-yellow-200 bg-yellow-50">
          <p className="text-sm text-yellow-900">{reviewFeedback}</p>
        </Alert>
        <div className="flex justify-center gap-3">
          <Button onClick={() => setStep('write')}>Keep editing</Button>
          <Button variant="outline" onClick={() => router.push('/learn')}>
            Discard
          </Button>
        </div>
      </div>
    );
  }

  // ── Write / edit step ──
  return (
    <div className="container max-w-4xl py-10">
      <div className="mb-8">
        <h1 className="mb-1 text-3xl font-bold">Edit Article</h1>
        <p className="text-sm text-muted-foreground">
          Make your changes and resubmit — the AI editor will re-review before publishing.
        </p>
        {article?.reviewNote && article.reviewStatus === 'rejected' && (
          <Alert className="mt-4 border-yellow-200 bg-yellow-50">
            <p className="mb-1 text-sm font-medium text-yellow-900">Previous review feedback:</p>
            <p className="text-sm text-yellow-800">{article.reviewNote}</p>
          </Alert>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Article Details</CardTitle>
          <CardDescription>Edit and resubmit for AI review.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
            {pageError && (
              <Alert variant="destructive">
                <p className="text-sm">{pageError}</p>
              </Alert>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="title">Title *</Label>
              <Input id="title" {...form.register('title')} />
              {form.formState.errors.title && (
                <p className="text-xs text-destructive">{form.formState.errors.title.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between">
                <Label htmlFor="summary">Summary</Label>
                <span className="text-xs text-muted-foreground">
                  {(form.watch('summary') ?? '').length} / 300
                </span>
              </div>
              <Input id="summary" {...form.register('summary')} />
            </div>

            <div className="space-y-1.5">
              <Label>Category *</Label>
              <Controller
                name="category"
                control={form.control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger className="w-48">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORY_OPTIONS.map((o) => (
                        <SelectItem key={o.value} value={o.value}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            {/* Cover Image */}
            <div className="space-y-1.5">
              <Label>Cover Image</Label>
              {coverPreview ? (
                <div className="relative w-full max-w-sm">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={coverPreview}
                    alt="Cover preview"
                    className="h-40 w-full rounded-md border object-cover"
                  />
                  <button
                    type="button"
                    onClick={removeImage}
                    className="absolute right-1.5 top-1.5 rounded-full border bg-background/80 p-0.5 hover:bg-background"
                    aria-label="Remove cover image"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-1.5 block text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
                  >
                    Replace image
                  </button>
                </div>
              ) : (
                <div
                  className="flex h-32 w-full max-w-sm cursor-pointer flex-col items-center justify-center rounded-md border-2 border-dashed transition-colors hover:border-muted-foreground/50"
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => e.key === 'Enter' && fileInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                >
                  <ImageIcon className="mb-1.5 h-6 w-6 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">Click to upload a cover image</p>
                  <p className="mt-0.5 text-xs text-muted-foreground/70">
                    JPEG, PNG, WebP or GIF · max 10 MB
                  </p>
                </div>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={handleImageChange}
              />
              {imageError && <p className="text-xs text-destructive">{imageError}</p>}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between">
                <Label>Content *</Label>
                <span className="text-xs text-muted-foreground">
                  {form.watch('content').length} chars
                </span>
              </div>
              <Controller
                name="content"
                control={form.control}
                render={({ field }) => (
                  <Tabs defaultValue="write">
                    <TabsList className="mb-1">
                      <TabsTrigger value="write">Write</TabsTrigger>
                      <TabsTrigger value="preview">Preview</TabsTrigger>
                    </TabsList>
                    <TabsContent value="write">
                      <MarkdownEditor
                        value={field.value}
                        onChange={field.onChange}
                        height={400}
                        preview="edit"
                      />
                    </TabsContent>
                    <TabsContent value="preview">
                      <MarkdownPreview value={field.value} height={400} />
                    </TabsContent>
                  </Tabs>
                )}
              />
              {form.formState.errors.content && (
                <p className="text-xs text-destructive">{form.formState.errors.content.message}</p>
              )}
            </div>

            <div className="flex items-center gap-3 pt-2">
              <Button type="submit" className="gap-2">
                <SendHorizonal className="h-4 w-4" />
                Save &amp; Resubmit for Review
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
