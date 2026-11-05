/** @jest-environment node */

import fs from 'node:fs';
import path from 'node:path';

const PUBLIC_API_ROUTES = new Set([
  'app/api/audit/upload/route.ts',
  'app/api/auth/[...nextauth]/route.ts',
  'app/api/auth/otp/send/route.ts',
  'app/api/avatars/[class]/route.ts',
  'app/api/cards/search/route.ts',
  'app/api/contact/route.ts',
  'app/api/feature-request/chat/route.ts',
  'app/api/feature-request/submit/route.ts',
  'app/api/image-proxy/route.ts',
  'app/api/referral/route.ts',
  'app/api/trpc/[trpc]/route.ts',
]);

function walk(directory: string): string[] {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const absolute = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(absolute) : [absolute];
  });
}

describe('security configuration', () => {
  it('keeps the required browser security headers configured', async () => {
    const config = require('../../next.config.js');
    const rules = await config.headers();
    const globalRule = rules.find((rule: any) => rule.source === '/:path*');
    const headers = Object.fromEntries(
      globalRule.headers.map((header: { key: string; value: string }) => [header.key, header.value])
    );

    expect(headers).toMatchObject({
      'X-Frame-Options': 'SAMEORIGIN',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    });
  });

  it('requires every new API route to declare authentication or be explicitly public', () => {
    const appRoot = process.cwd();
    const routes = walk(path.join(appRoot, 'app/api')).filter((file) => file.endsWith('route.ts'));
    const authSignals = /getServerSession|CRON_SECRET|authOptions|timingSafeEqual/;

    for (const file of routes) {
      const relative = path.relative(appRoot, file).split(path.sep).join('/');
      const source = fs.readFileSync(file, 'utf8');
      expect(PUBLIC_API_ROUTES.has(relative) || authSignals.test(source)).toBe(true);
    }
  });

  it('does not expose server secret names with NEXT_PUBLIC prefixes', () => {
    const envExample = fs.readFileSync(path.resolve(process.cwd(), '.env.example'), 'utf8');
    expect(envExample).not.toMatch(
      /NEXT_PUBLIC_(?:DATABASE_URL|NEXTAUTH_SECRET|API_KEY|SECRET|TOKEN|PASSWORD)/
    );
  });
});
