'use client';

import { useState, useEffect, Suspense } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { authRouteWithCallback, resolvePostAuthRedirect } from '@/lib/auth-redirect';

function VerifyPageInner() {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();
  const searchParams = useSearchParams();

  const method = searchParams.get('method') as 'email' | 'sms' | null;
  const identifier = searchParams.get('identifier');
  const callbackUrl = searchParams.get('callbackUrl');

  const sendSMSOTP = trpc.auth.sendSMSOTP.useMutation();
  const sendEmailOTP = trpc.auth.sendEmailOTP.useMutation();

  const finishSignIn = () => {
    const destination = resolvePostAuthRedirect(callbackUrl, window.location.origin);

    if (destination.startsWith('/')) {
      router.push(destination);
    } else {
      window.location.assign(destination);
    }
  };

  useEffect(() => {
    if (!method || !identifier) {
      router.push('/auth/signin');
    }
  }, [method, identifier, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (method === 'sms') {
        const phone = sessionStorage.getItem('auth_phone') || identifier;
        const result = await signIn('sms-otp', {
          phone,
          otp: code,
          redirect: false,
        });

        if (result?.ok) {
          sessionStorage.removeItem('auth_phone');
          finishSignIn();
        } else {
          setError('Invalid code. Please try again.');
        }
      } else {
        const result = await signIn('email-otp', {
          email: identifier,
          otp: code,
          redirect: false,
        });

        if (result?.ok) {
          finishSignIn();
        } else {
          setError('Invalid code. Please try again.');
        }
      }
    } catch (err) {
      setError('An error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    try {
      if (method === 'sms' && identifier) {
        await sendSMSOTP.mutateAsync({ phone: identifier });
      } else if (method === 'email' && identifier) {
        await sendEmailOTP.mutateAsync({ email: identifier });
      }
      setError('');
    } catch (err) {
      setError('Failed to resend code. Please try again.');
    }
  };

  return (
    <div className="container flex min-h-screen items-center justify-center py-8">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Verify Code</CardTitle>
          <CardDescription>Enter the 6-digit code sent to your email or phone</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <p>{error}</p>
              </Alert>
            )}

            <div className="space-y-2">
              <Label htmlFor="code">Verification Code</Label>
              <Input
                id="code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                placeholder="123456"
                maxLength={6}
                required
                disabled={loading}
                className="text-center text-2xl tracking-widest"
              />
              <p className="text-sm text-muted-foreground">Code expires in 10 minutes</p>
            </div>

            <Button type="submit" className="w-full" disabled={loading || code.length !== 6}>
              {loading ? 'Verifying...' : 'Verify'}
            </Button>

            <div className="flex flex-col gap-2">
              <Button
                type="button"
                variant="ghost"
                className="w-full"
                onClick={handleResend}
                disabled={loading}
              >
                Didn&apos;t receive a code? Resend
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => router.push(authRouteWithCallback('/auth/signin', callbackUrl))}
                disabled={loading}
              >
                Back to Sign In
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export default function VerifyPage() {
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
      <VerifyPageInner />
    </Suspense>
  );
}
