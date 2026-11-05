/**
 * Sentry — Node.js / server-side SDK init.
 * Loaded by instrumentation.ts on the Node runtime.
 */
import * as Sentry from '@sentry/nextjs';

Sentry.init({
  dsn: process.env.SENTRY_DSN,

  // 10 % of server transactions traced in production.
  tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,

  // Only send events in production.
  enabled: process.env.NODE_ENV === 'production',

  environment: process.env.NODE_ENV,
});
