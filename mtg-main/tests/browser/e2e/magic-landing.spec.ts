import { expect, test } from '@playwright/test';

test('serves the complete Magic landing page at its canonical route', async ({ page }) => {
  const response = await page.goto('/magic-the-gathering', { waitUntil: 'domcontentloaded' });

  expect(response?.status()).toBeLessThan(400);
  await expect(
    page.getByRole('heading', { name: 'Build the cube your table wants to draft again.' })
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Create your cube', exact: true })).toHaveAttribute(
    'href',
    '/cubes/create'
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    /\/magic-the-gathering$/
  );
});

test('/magic rewrites to the canonical Magic page without a duplicate route', async ({ page }) => {
  const response = await page.goto('/magic', { waitUntil: 'domcontentloaded' });

  expect(response?.status()).toBeLessThan(400);
  await expect(page).toHaveURL(/\/magic$/);
  await expect(
    page.getByRole('heading', { name: 'Build the cube your table wants to draft again.' })
  ).toBeVisible();
});
