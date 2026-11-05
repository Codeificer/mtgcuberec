import { expect, test } from '@playwright/test';

const routes = (process.env.PERFORMANCE_ROUTES ?? '/,/auth/signin,/contact,/discover,/search')
  .split(',')
  .map((route) => route.trim())
  .filter(Boolean);
const maxResponseMs = Number(process.env.PERFORMANCE_MAX_RESPONSE_MS ?? 5_000);
const maxDomContentLoadedMs = Number(process.env.PERFORMANCE_MAX_DCL_MS ?? 6_000);
const maxTransferBytes = Number(process.env.PERFORMANCE_MAX_TRANSFER_BYTES ?? 3_000_000);

test.describe('public-page performance budgets', () => {
  test.describe.configure({ mode: 'serial' });

  for (const route of routes) {
    test(`${route} stays within navigation budgets`, async ({ page }) => {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      const startedAt = Date.now();
      await page.reload({ waitUntil: 'domcontentloaded' });
      const responseMs = Date.now() - startedAt;
      const metrics = await page.evaluate(() => {
        const navigation = performance.getEntriesByType(
          'navigation'
        )[0] as PerformanceNavigationTiming;
        const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
        return {
          domContentLoadedMs: navigation.domContentLoadedEventEnd - navigation.startTime,
          transferBytes: resources.reduce((total, resource) => total + resource.transferSize, 0),
          resourceCount: resources.length,
        };
      });

      expect(responseMs).toBeLessThan(maxResponseMs);
      expect(metrics.domContentLoadedMs).toBeLessThan(maxDomContentLoadedMs);
      expect(metrics.transferBytes).toBeLessThan(maxTransferBytes);
      expect(metrics.resourceCount).toBeLessThan(250);
    });
  }
});
