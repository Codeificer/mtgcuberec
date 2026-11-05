import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

type StorybookEntry = { id: string; name: string; title: string; type: string };
const indexPath = path.resolve(process.cwd(), '.test-artifacts/storybook/index.json');
const index = JSON.parse(fs.readFileSync(indexPath, 'utf8')) as {
  entries?: Record<string, StorybookEntry>;
  stories?: Record<string, StorybookEntry>;
};
const stories = Object.values(index.entries ?? index.stories ?? {})
  .filter((entry) => entry.type === 'story')
  .sort((left, right) => left.id.localeCompare(right.id));

test.describe('automatically discovered Storybook visual regressions', () => {
  for (const story of stories) {
    test(`${story.title} — ${story.name}`, async ({ page }) => {
      await page.goto(`/iframe.html?id=${encodeURIComponent(story.id)}&viewMode=story`, {
        waitUntil: 'networkidle',
      });
      await expect(page.locator('#storybook-root')).toBeVisible();
      await expect(page).toHaveScreenshot(`${story.id}.png`, { fullPage: true });
    });
  }
});
