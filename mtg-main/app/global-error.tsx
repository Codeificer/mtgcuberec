'use client';

/**
 * Global React error boundary for Next.js App Router.
 * Catches unhandled client-side errors and reports them to Sentry.
 * This file must be named global-error.tsx and live in the app root.
 */

import * as Sentry from '@sentry/nextjs';
import { useEffect } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body>
        <div className="flex min-h-screen flex-col items-center justify-center gap-6 p-8 text-center">
          <div className="space-y-2">
            <h1 className="text-4xl font-bold">Something went wrong</h1>
            <p className="max-w-md text-muted-foreground">
              An unexpected error occurred. It has been reported and we'll look into it.
            </p>
            {error.digest && (
              <p className="font-mono text-xs text-muted-foreground">Error ID: {error.digest}</p>
            )}
          </div>
          <div className="flex gap-3">
            <Button onClick={reset}>Try again</Button>
            <Button variant="outline" asChild>
              <Link href="/">Go home</Link>
            </Button>
          </div>
        </div>
      </body>
    </html>
  );
}
