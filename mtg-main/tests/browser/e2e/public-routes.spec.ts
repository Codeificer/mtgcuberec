import { expect, test } from '@playwright/test';

import { discoverPublicStaticRoutes } from '../../support/route-inventory';

const routes = discoverPublicStaticRoutes();

test.describe('automatically discovered public routes', () => {
  for (const route of routes) {
    test(`${route} renders without a server error`, async ({ page }) => {
      const response = await page.goto(route, { waitUntil: 'domcontentloaded' });

      expect(response, `${route} should return an HTTP response`).not.toBeNull();
      expect(response!.status(), `${route} returned ${response!.status()}`).toBeLessThan(500);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      await expect(page.locator('main')).toHaveCount(1);
    });
  }
});

test('sign-in switches between email and SMS inputs', async ({ page }) => {
  await page.goto('/auth/signin');
  await expect(page.getByLabel('Email', { exact: true })).toBeVisible();

  const smsButton = page.getByRole('button', { name: 'SMS', exact: true });
  await expect(smsButton).toHaveCount(1);
  await smsButton.click();

  await expect(page.getByLabel('Phone Number', { exact: true })).toBeVisible();
});
