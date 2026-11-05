import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

import { discoverPublicStaticRoutes } from '../../support/route-inventory';

const axePath = require.resolve('axe-core/axe.min.js');
const routes = discoverPublicStaticRoutes();
const baselinePath = path.resolve(
  process.cwd(),
  'tests/browser/accessibility/accessibility-baseline.json'
);
const updateBaseline = process.env.UPDATE_ACCESSIBILITY_BASELINE === '1';
type RuleBaseline = Record<string, { impact: string | null; nodes: number }>;
const baseline = JSON.parse(fs.readFileSync(baselinePath, 'utf8')) as Record<string, RuleBaseline>;
const observed: Record<string, RuleBaseline> = {};

test.describe('WCAG accessibility for automatically discovered public routes', () => {
  test.afterAll(() => {
    if (updateBaseline) {
      fs.writeFileSync(baselinePath, `${JSON.stringify(observed, null, 2)}\n`);
    }
  });

  for (const route of routes) {
    test(`${route} introduces no new serious or critical axe rules`, async ({ page }) => {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await expect(page).toHaveTitle(/.+/);
      await expect(page.locator('main')).toBeVisible();
      await page.waitForLoadState('networkidle');
      await page.addScriptTag({ path: path.resolve(axePath) });
      const violations = await page.evaluate(async () => {
        const result = await (window as any).axe.run(document, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
        });
        return result.violations
          .filter((violation: any) => ['serious', 'critical'].includes(violation.impact))
          .map((violation: any) => ({
            id: violation.id,
            impact: violation.impact,
            help: violation.help,
            nodes: violation.nodes.length,
          }));
      });

      const actual = Object.fromEntries(
        violations.map(({ id, impact, nodes }) => [id, { impact, nodes }])
      );
      observed[route] = actual;
      if (updateBaseline) return;

      expect(
        baseline[route],
        `${route} is new to accessibility coverage. Review it and run npm run test:accessibility:update.`
      ).toBeDefined();

      const regressions = violations.filter(({ id }) => !baseline[route]?.[id]);
      expect(regressions, JSON.stringify(regressions, null, 2)).toEqual([]);
    });
  }
});
