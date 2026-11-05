/** @jest-environment node */

import fs from 'node:fs';
import path from 'node:path';

function walk(directory: string): string[] {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const absolute = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(absolute) : [absolute];
  });
}

describe('automatic server contract discovery', () => {
  it('registers every tRPC router file in the root router', () => {
    const routerDirectory = path.resolve(process.cwd(), 'server/routers');
    const rootRouter = fs.readFileSync(path.resolve(process.cwd(), 'server/root.ts'), 'utf8');
    const routerFiles = fs
      .readdirSync(routerDirectory)
      .filter((file) => file.endsWith('.ts'))
      .map((file) => file.replace(/\.ts$/, ''));

    for (const routerFile of routerFiles) {
      expect(rootRouter).toContain(`server/routers/${routerFile}`);
    }
  });

  it('requires every App Router API module to export an HTTP method', () => {
    const routeFiles = walk(path.resolve(process.cwd(), 'app/api')).filter((file) =>
      file.endsWith(`${path.sep}route.ts`)
    );
    expect(routeFiles.length).toBeGreaterThan(0);

    for (const routeFile of routeFiles) {
      const source = fs.readFileSync(routeFile, 'utf8');
      expect(source).toMatch(
        /(?:export\s+(?:(?:async\s+)?function|const)\s+(?:GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b|export\s*\{[^}]*\bas\s+(?:GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b)/
      );
    }
  });
});
