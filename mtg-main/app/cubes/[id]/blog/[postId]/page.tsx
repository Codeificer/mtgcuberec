'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { trpc } from '@/lib/trpc/client';
import { MarkdownContent } from '@/components/markdown-editor';
import { UserAvatar } from '@/components/user-avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { ArrowLeft, Calendar, Edit, MessageSquare, Trash2, Tag } from 'lucide-react';

function timeAgo(date: string | Date): string {
  const diff = Date.now() - new Date(date).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(date).toLocaleDateString();
}

export default function BlogPostDetailPage() {
  const params = useParams();
  const router = useRouter();
  const cubeId = params.id as string;
  const postId = params.postId as string;
  const { data: authSession } = useSession();
  const { toast } = useToast();
  const utils = trpc.useUtils();

  const [newComment, setNewComment] = useState('');

  const { data: post, isLoading } = trpc.community.blog.getById.useQuery({ id: postId });
  const { data: comments, isLoading: commentsLoading } = trpc.community.blog.comment.getAll.useQuery({ postId });

  const addComment = trpc.community.blog.comment.create.useMutation({
    onSuccess: () => {
      utils.community.blog.comment.getAll.invalidate({ postId });
      setNewComment('');
      toast({ title: 'Comment added' });
    },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const deleteComment = trpc.community.blog.comment.delete.useMutation({
    onSuccess: () => {
      utils.community.blog.comment.getAll.invalidate({ postId });
      toast({ title: 'Comment deleted' });
    },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const deletePost = trpc.community.blog.delete.useMutation({
    onSuccess: () => {
      router.push(`/cubes/${cubeId}/blog`);
      toast({ title: 'Post deleted' });
    },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  if (isLoading) {
    return (
      <div className="container max-w-3xl py-8">
        <Skeleton className="mb-6 h-8 w-48" />
        <Skeleton className="mb-4 h-12 w-3/4" />
        <Skeleton className="mb-8 h-4 w-1/3" />
        <div className="space-y-3">
          {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-4 w-full" />)}
        </div>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="container max-w-3xl py-8">
        <Card>
          <CardContent className="py-16 text-center">
            <p className="text-muted-foreground">Post not found.</p>
            <Button variant="outline" className="mt-4" onClick={() => router.push(`/cubes/${cubeId}/blog`)}>
              Back to Blog
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isOwner = authSession?.user?.id === (post as any).cube?.ownerId;

  return (
    <div className="container max-w-3xl py-8">
      {/* Back link */}
      <Button variant="ghost" asChild className="mb-6 -ml-2">
        <Link href={`/cubes/${cubeId}/blog`}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Blog
        </Link>
      </Button>

      {/* Post header */}
      <div className="mb-8">
        <div className="mb-3 flex items-start justify-between gap-4">
          <h1 className="text-3xl font-bold leading-tight">{post.title}</h1>
          {isOwner && (
            <div className="flex shrink-0 gap-1">
              <Button variant="outline" size="sm" asChild>
                <Link href={`/cubes/${cubeId}/blog/${postId}/edit`}>
                  <Edit className="mr-1.5 h-3.5 w-3.5" />
                  Edit
                </Link>
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="text-destructive hover:text-destructive"
                disabled={deletePost.isLoading}
                onClick={() => {
                  if (confirm('Delete this post? This cannot be undone.'))
                    deletePost.mutate({ id: postId });
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          {(post as any).cube?.owner && (
            <div className="flex items-center gap-1.5">
              <UserAvatar user={(post as any).cube.owner} size="sm" linkToProfile />
              <Link
                href={`/profile/${(post as any).cube.owner.slug ?? (post as any).cube.owner.id}`}
                className="hover:text-foreground hover:underline"
              >
                {(post as any).cube.owner.name}
              </Link>
            </div>
          )}
          <span className="flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" />
            {new Date(post.publishedAt ?? post.createdAt).toLocaleDateString('en-US', {
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })}
          </span>
          <span className="flex items-center gap-1">
            <MessageSquare className="h-3.5 w-3.5" />
            {(post as any)._count?.comments ?? 0} comment{(post as any)._count?.comments !== 1 ? 's' : ''}
          </span>
          {!post.published && <Badge variant="secondary">Draft</Badge>}
        </div>

        {post.tags && post.tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {post.tags.map((tag: string) => (
              <Badge key={tag} variant="outline" className="gap-1 text-xs">
                <Tag className="h-2.5 w-2.5" />
                {tag}
              </Badge>
            ))}
          </div>
        )}
      </div>

      {/* Post body */}
      <div className="prose prose-sm max-w-none dark:prose-invert mb-12">
        <MarkdownContent value={post.content} />
      </div>

      {/* Comments section */}
      <div className="border-t pt-8">
        <h2 className="mb-6 text-xl font-semibold">
          Comments ({commentsLoading ? '…' : (comments?.length ?? 0)})
        </h2>

        {/* Add comment */}
        {authSession ? (
          <div className="mb-8 flex gap-3">
            <UserAvatar user={authSession.user as any} size="sm" />
            <div className="flex-1 space-y-2">
              <Textarea
                placeholder="Leave a comment…"
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                rows={3}
                className="resize-none"
              />
              <div className="flex justify-end">
                <Button
                  size="sm"
                  disabled={!newComment.trim() || addComment.isLoading}
                  onClick={() => addComment.mutate({ postId, content: newComment.trim() })}
                >
                  {addComment.isLoading ? 'Posting…' : 'Post Comment'}
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <Card className="mb-8">
            <CardContent className="py-6 text-center text-sm text-muted-foreground">
              <Link href="/api/auth/signin" className="text-primary underline underline-offset-2">
                Sign in
              </Link>{' '}
              to leave a comment.
            </CardContent>
          </Card>
        )}

        {/* Comment list */}
        {commentsLoading ? (
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="flex gap-3">
                <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-3 w-32" />
                  <Skeleton className="h-12 w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : !comments?.length ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No comments yet. Be the first!
          </p>
        ) : (
          <div className="space-y-6">
            {comments.map((comment: any) => (
              <div key={comment.id} className="flex gap-3">
                <UserAvatar user={comment.user} size="sm" linkToProfile />
                <div className="flex-1">
                  <div className="mb-1 flex items-baseline justify-between gap-2">
                    <span className="text-sm font-medium">
                      <Link
                        href={`/profile/${comment.user.slug ?? comment.user.id}`}
                        className="hover:underline"
                      >
                        {comment.user.name ?? 'Anonymous'}
                      </Link>
                    </span>
                    <span className="text-xs text-muted-foreground">{timeAgo(comment.createdAt)}</span>
                  </div>
                  <p className="text-sm leading-relaxed text-foreground">{comment.content}</p>
                  {comment.userId === authSession?.user?.id && (
                    <button
                      className="mt-1 text-xs text-muted-foreground hover:text-destructive"
                      disabled={deleteComment.isLoading}
                      onClick={() => {
                        if (confirm('Delete this comment?'))
                          deleteComment.mutate({ id: comment.id });
                      }}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
