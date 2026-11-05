import { expect, test } from '@playwright/test';

const EXPECTED_HEADERS: Record<string, string> = {
  'x-frame-options': 'SAMEORIGIN',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
};

test('public responses include the security-header contract', async ({ request }) => {
  const response = await request.get('/auth/signin');
  expect(response.status()).toBeLessThan(500);
  for (const [name, value] of Object.entries(EXPECTED_HEADERS)) {
    expect(response.headers()[name]).toBe(value);
  }
});

test('protected pages do not expose authenticated content anonymously', async ({ request }) => {
  for (const route of ['/cubes', '/drafts', '/admin']) {
    const response = await request.get(route, { maxRedirects: 0 });
    expect([302, 303, 307, 308]).toContain(response.status());
  }
});
