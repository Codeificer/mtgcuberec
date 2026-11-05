'use client';

import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { trpc } from '@/lib/trpc/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { Users, ArrowRight } from 'lucide-react';

/**
 * /drafts/join/[token]
 *
 * Lands here when a user clicks a shareable invite link.
 * Automatically claims a seat then redirects to the draft page.
 */
export default function JoinDraftPage() {
  const params = useParams();
  const router = useRouter();
  const { status } = useSession();
  const { toast } = useToast();
  const token = params.token as string;

  const joinMutation = trpc.drafts.joinViaInvite.useMutation({
    onSuccess: (data) => {
      toast({ title: 'Joined draft!', description: 'Taking you to the draft…' });
      router.push(`/drafts/${data.sessionId}`);
    },
    onError: (err) => {
      toast({ title: 'Could not join', description: err.message, variant: 'destructive' });
    },
  });

  // Auto-trigger join once the user is authenticated
  useEffect(() => {
    if (status === 'authenticated' && token && !joinMutation.isLoading && !joinMutation.isSuccess) {
      joinMutation.mutate({ inviteToken: token });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, token]);

  if (status === 'loading' || joinMutation.isLoading) {
    return (
      <div className="container flex min-h-[60vh] items-center justify-center py-12">
        <div className="w-full max-w-sm space-y-3">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-8 w-1/2" />
        </div>
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return (
      <div className="container flex min-h-[60vh] items-center justify-center py-12">
        <Card className="w-full max-w-sm">
          <CardContent className="py-10 text-center">
            <Users className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
            <h2 className="mb-2 text-lg font-semibold">Sign in to join this draft</h2>
            <p className="mb-6 text-sm text-muted-foreground">
              You need an account to claim a seat.
            </p>
            <Button asChild>
              <a href={`/auth/signin?callbackUrl=/drafts/join/${token}`}>
                Sign in <ArrowRight className="ml-2 h-4 w-4" />
              </a>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (joinMutation.isError) {
    return (
      <div className="container flex min-h-[60vh] items-center justify-center py-12">
        <Card className="w-full max-w-sm">
          <CardContent className="py-10 text-center">
            <p className="mb-2 text-lg font-semibold text-destructive">
              {joinMutation.error.message}
            </p>
            <Button variant="outline" onClick={() => router.push('/drafts')}>
              Back to drafts
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return null;
}
