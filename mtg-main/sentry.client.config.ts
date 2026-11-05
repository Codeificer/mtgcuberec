/**
 * Sentry — browser / client-side SDK init.
 * This file is auto-loaded by the Next.js Sentry SDK before the app boots.
 * Keep it lean: no heavy imports.
 */
import * as Sentry from '@sentry/nextjs';
import { readMtgConsent } from '@/lib/cookie-consent';

const consent = readMtgConsent();
const browserMonitoringAllowed = consent.hasDecision && consent.preferences.analytics;

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,

  // Capture 10 % of sessions as performance traces in production.
  // Set to 1.0 during development/debugging if you need full traces.
  tracesSampleRate: browserMonitoringAllowed
    ? process.env.NODE_ENV === 'production'
      ? 0.1
      : 1.0
    : 0,

  // Capture 10 % of sessions for Session Replay in production.
  replaysSessionSampleRate: browserMonitoringAllowed ? 0.1 : 0,
  // Always capture a replay when an error occurs.
  replaysOnErrorSampleRate: browserMonitoringAllowed ? 1.0 : 0,

  integrations: browserMonitoringAllowed
    ? [
        Sentry.replayIntegration({
          // Mask all text content and block all media by default.
          maskAllText: true,
          blockAllMedia: true,
        }),
      ]
    : [],

  // Only send events in production.  Set to false to test locally.
  enabled: process.env.NODE_ENV === 'production' && browserMonitoringAllowed,

  environment: process.env.NODE_ENV,
});
