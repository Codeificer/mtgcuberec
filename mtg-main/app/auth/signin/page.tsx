'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { resolvePostAuthRedirect } from '@/lib/auth-redirect';

function SignInPageInner() {
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [method, setMethod] = useState<'email' | 'sms'>('email');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get('callbackUrl');
  const { status } = useSession();

  const sendSMSOTP = trpc.auth.sendSMSOTP.useMutation();
  const sendEmailOTP = trpc.auth.sendEmailOTP.useMutation();

  useEffect(() => {
    if (status !== 'authenticated') return;

    const destination = resolvePostAuthRedirect(callbackUrl, window.location.origin);
    if (destination.startsWith('/')) {
      router.replace(destination);
    } else {
      window.location.replace(destination);
    }
  }, [callbackUrl, router, status]);

  if (status !== 'unauthenticated') {
    return (
      <div className="container flex min-h-screen items-center justify-center py-8">
        <div className="w-full max-w-md space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (method === 'email') {
        if (!email || !email.trim()) {
          setError('Please enter a valid email address.');
          setLoading(false);
          return;
        }

        await sendEmailOTP.mutateAsync({ email });
        const params = new URLSearchParams({ method: 'email', identifier: email });
        if (callbackUrl) params.set('callbackUrl', callbackUrl);
        router.push(`/auth/verify?${params.toString()}`);
      } else {
        if (!phone || !phone.trim()) {
          setError('Please enter a valid phone number.');
          setLoading(false);
          return;
        }

        // Validate phone format
        const phoneRegex = /^\+?[1-9]\d{1,14}$/;
        if (!phoneRegex.test(phone)) {
          setError('Please enter a valid phone number with country code (e.g., +1234567890).');
          setLoading(false);
          return;
        }

        // Use our custom SMS OTP via tRPC
        await sendSMSOTP.mutateAsync({ phone });

        // Store phone in session storage for verification page
        sessionStorage.setItem('auth_phone', phone);
        const params = new URLSearchParams({ method: 'sms', identifier: phone });
        if (callbackUrl) params.set('callbackUrl', callbackUrl);
        router.push(`/auth/verify?${params.toString()}`);
      }
    } catch (err) {
      console.error('Sign-in error:', err);
      setError(err instanceof Error ? err.message : 'An error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container flex min-h-screen items-center justify-center py-8">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Sign In</CardTitle>
          <CardDescription>
            Enter your email or phone to receive a one-time password
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="mb-4 flex gap-2">
              <Button
                type="button"
                variant={method === 'email' ? 'default' : 'outline'}
                onClick={() => setMethod('email')}
                className="flex-1"
              >
                Email
              </Button>
              <Button
                type="button"
                variant={method === 'sms' ? 'default' : 'outline'}
                onClick={() => setMethod('sms')}
                className="flex-1"
              >
                SMS
              </Button>
            </div>

            {error && (
              <Alert variant="destructive">
                <p>{error}</p>
              </Alert>
            )}

            {method === 'email' ? (
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  disabled={loading}
                />
              </div>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number</Label>
                <Input
                  id="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1234567890"
                  required
                  disabled={loading}
                />
                <p className="text-sm text-muted-foreground">
                  Include country code (e.g., +1 for US)
                </p>
              </div>
            )}

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Sending...' : 'Send Code'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export default function SignInPage() {
  return (
    <Suspense
      fallback={
        <div className="container flex min-h-screen items-center justify-center py-8">
          <div className="w-full max-w-md space-y-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        </div>
      }
    >
      <SignInPageInner />
    </Suspense>
  );
}
