import { defineConfig, devices } from '@playwright/test';

const storybookPort = Number(process.env.VISUAL_STORYBOOK_PORT ?? 6106);
const storybookURL = `http://127.0.0.1:${storybookPort}`;

export default defineConfig({
  testDir: './tests/visual',
  snapshotPathTemplate: '{testDir}/__screenshots__/{arg}{ext}',
  outputDir: '.test-artifacts/visual-results',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [['line'], ['html', { outputFolder: '.test-artifacts/visual-report', open: 'never' }]],
  expect: { toHaveScreenshot: { animations: 'disabled', maxDiffPixelRatio: 0.01 } },
  use: {
    ...devices['Desktop Chrome'],
    baseURL: storybookURL,
    colorScheme: 'light',
    locale: 'en-US',
    timezoneId: 'UTC',
    viewport: { width: 1280, height: 900 },
  },
  webServer: {
    command: `node tests/support/static-server.mjs .test-artifacts/storybook ${storybookPort}`,
    url: storybookURL,
    reuseExistingServer: false,
    timeout: 30_000,
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
