/**
 * Sentry — Edge runtime SDK init.
 * Loaded by instrumentation.ts on the Edge runtime.
 */
import * as Sentry from '@sentry/nextjs';

Sentry.init({
  dsn: process.env.SENTRY_DSN,

  // Minimal trace sampling for Edge functions.
  tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,

  enabled: process.env.NODE_ENV === 'production',

  environment: process.env.NODE_ENV,
});
