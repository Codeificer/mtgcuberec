import { fetchRequestHandler } from '@trpc/server/adapters/fetch';
import { type NextRequest } from 'next/server';
import * as Sentry from '@sentry/nextjs';

import { appRouter } from '@/server/root';
import { createTRPCContext } from '@/server/trpc';

const handler = (req: NextRequest) =>
  fetchRequestHandler({
    endpoint: '/api/trpc',
    req,
    router: appRouter,
    createContext: createTRPCContext,
    onError({ path, error }) {
      // Always log in development
      if (process.env.NODE_ENV === 'development') {
        console.error(`❌ tRPC failed on ${path ?? '<no-path>'}:`, error.message);
      }

      // Report unexpected server errors to Sentry (skip client-side 4xx like UNAUTHORIZED)
      if (error.code === 'INTERNAL_SERVER_ERROR') {
        Sentry.captureException(error.cause ?? error, {
          tags: { trpc_path: path ?? 'unknown' },
        });
      }
    },
  });

export { handler as GET, handler as POST };
