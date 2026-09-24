'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { trpc } from '@/lib/trpc/client';
import { MarkdownEditor } from '@/components/markdown-editor';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { ArrowLeft, Save } from 'lucide-react';

export default function BlogPostEditPage() {
  const params = useParams();
  const router = useRouter();
  const cubeId = params.id as string;
  const postId = params.postId as string;
  const { data: authSession } = useSession();
  const { toast } = useToast();
  const utils = trpc.useUtils();

  const { data: post, isLoading } = trpc.community.blog.getById.useQuery({ id: postId });

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState('');
  const [published, setPublished] = useState(true);

  // Populate fields once the post loads
  useEffect(() => {
    if (post) {
      setTitle(post.title);
      setContent(post.content);
      setTags((post.tags ?? []).join(', '));
      setPublished(post.published);
    }
  }, [post]);

  const updatePost = trpc.community.blog.update.useMutation({
    onSuccess: () => {
      utils.community.blog.getById.invalidate({ id: postId });
      utils.community.blog.getAll.invalidate({ cubeId });
      toast({ title: 'Post updated' });
      router.push(`/cubes/${cubeId}/blog/${postId}`);
    },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  if (isLoading) {
    return (
      <div className="container max-w-3xl py-8">
        <Skeleton className="mb-6 h-8 w-48" />
        <Skeleton className="mb-4 h-10 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!post) {
    return (
      <div className="container max-w-3xl py-8">
        <Card>
          <CardContent className="py-16 text-center">
            <p className="text-muted-foreground">Post not found.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Only the cube owner can edit
  if (authSession?.user?.id !== (post as any).cube?.ownerId) {
    return (
      <div className="container max-w-3xl py-8">
        <Card>
          <CardContent className="py-16 text-center">
            <p className="text-muted-foreground">You are not authorized to edit this post.</p>
            <Button variant="outline" className="mt-4" asChild>
              <Link href={`/cubes/${cubeId}/blog/${postId}`}>Back to Post</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  function handleSave() {
    if (!title.trim() || !content.trim()) {
      toast({ title: 'Title and content are required', variant: 'destructive' });
      return;
    }
    updatePost.mutate({
      id: postId,
      title: title.trim(),
      content: content.trim(),
      tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
      published,
    });
  }

  return (
    <div className="container max-w-3xl py-8">
      {/* Back link */}
      <Button variant="ghost" asChild className="mb-6 -ml-2">
        <Link href={`/cubes/${cubeId}/blog/${postId}`}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Post
        </Link>
      </Button>

      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Edit Post</h1>
        <Button
          disabled={!title.trim() || !content.trim() || updatePost.isLoading}
          onClick={handleSave}
        >
          <Save className="mr-2 h-4 w-4" />
          {updatePost.isLoading ? 'Saving…' : 'Save Changes'}
        </Button>
      </div>

      <div className="space-y-5">
        {/* Title */}
        <div className="space-y-1.5">
          <Label htmlFor="edit-title">Title</Label>
          <Input
            id="edit-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Post title…"
          />
        </div>

        {/* Content */}
        <div className="space-y-1.5">
          <Label>Content</Label>
          <MarkdownEditor
            value={content}
            onChange={setContent}
            height={400}
            preview="live"
          />
        </div>

        {/* Tags */}
        <div className="space-y-1.5">
          <Label htmlFor="edit-tags">Tags (comma-separated)</Label>
          <Input
            id="edit-tags"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="e.g. update, strategy, changes"
          />
        </div>

        {/* Published toggle */}
        <div className="flex items-center gap-3">
          <div
            className={`flex h-8 overflow-hidden rounded-md border ${updatePost.isLoading ? 'opacity-60' : ''}`}
          >
            {([true, false] as const).map((val) => (
              <button
                key={String(val)}
                onClick={() => setPublished(val)}
                className={`px-4 text-sm font-medium transition-colors ${
                  published === val ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'
                }`}
              >
                {val ? 'Published' : 'Draft'}
              </button>
            ))}
          </div>
          <span className="text-xs text-muted-foreground">
            {published ? 'Visible to all visitors' : 'Only visible to you'}
          </span>
        </div>
      </div>
    </div>
  );
}
