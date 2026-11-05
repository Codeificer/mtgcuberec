import {
  authRouteWithCallback,
  resolvePostAuthRedirect as resolveSharedRedirect,
} from '@repo/mtg-auth';

const DEFAULT_AFTER_AUTH_PATH = '/cubes';
const DEFAULT_TCGREC_ORIGIN = 'http://localhost:3003';

export function resolvePostAuthRedirect(
  callbackUrl: string | null,
  currentOrigin: string
): string {
  return resolveSharedRedirect({
    callbackUrl,
    currentOrigin,
    allowedOrigins: [process.env.NEXT_PUBLIC_TCGREC_URL ?? DEFAULT_TCGREC_ORIGIN],
    fallback: DEFAULT_AFTER_AUTH_PATH,
  });
}

export { authRouteWithCallback };
