/**
 * Sentry — browser / client-side SDK init.
 * This file is auto-loaded by the Next.js Sentry SDK before the app boots.
 * Keep it lean: no heavy imports.
 */
import * as Sentry from '@sentry/nextjs';

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,

  // Capture 10 % of sessions as performance traces in production.
  // Set to 1.0 during development/debugging if you need full traces.
  tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,

  // Capture 10 % of sessions for Session Replay in production.
  replaysSessionSampleRate: 0.1,
  // Always capture a replay when an error occurs.
  replaysOnErrorSampleRate: 1.0,

  integrations: [
    Sentry.replayIntegration({
      // Mask all text content and block all media by default.
      maskAllText: true,
      blockAllMedia: true,
    }),
  ],

  // Only send events in production.  Set to false to test locally.
  enabled: process.env.NODE_ENV === 'production',

  environment: process.env.NODE_ENV,
});
