/**
 * Next.js Instrumentation hook.
 * Called once per runtime (Node.js or Edge) when the server starts.
 * Used to initialize Sentry on the server side.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('./sentry.server.config');
  }

  if (process.env.NEXT_RUNTIME === 'edge') {
    await import('./sentry.edge.config');
  }
}
