/** @jest-environment node */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
  discoverPublicStaticRoutes,
  discoverStaticPageRoutes,
  isProtectedRoute,
} from '../support/route-inventory';

describe('route inventory', () => {
  let appDirectory: string;

  beforeEach(() => {
    appDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'core-rec-routes-'));
    for (const route of ['', 'about', '(marketing)/pricing', 'cubes', 'cards/[id]']) {
      const directory = path.join(appDirectory, route);
      fs.mkdirSync(directory, { recursive: true });
      fs.writeFileSync(path.join(directory, 'page.tsx'), 'export default function Page() {}');
    }
  });

  afterEach(() => fs.rmSync(appDirectory, { recursive: true, force: true }));

  it('discovers new static pages and ignores dynamic fixtures', () => {
    expect(discoverStaticPageRoutes(appDirectory)).toEqual(['/', '/about', '/cubes', '/pricing']);
  });

  it('filters routes protected by authentication middleware', () => {
    expect(discoverPublicStaticRoutes(appDirectory)).toEqual(['/', '/about', '/pricing']);
    expect(isProtectedRoute('/cubes/example')).toBe(true);
    expect(isProtectedRoute('/auth/signin')).toBe(false);
  });
});
