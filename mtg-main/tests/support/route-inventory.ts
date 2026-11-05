import fs from 'node:fs';
import path from 'node:path';

const PAGE_FILE = /^page\.(?:js|jsx|ts|tsx)$/;
const PROTECTED_PREFIXES = [
  '/admin',
  '/cubes',
  '/drafts',
  '/inspiration',
  '/interactions',
  '/lists',
];
const PROTECTED_EXACT_ROUTES = new Set(['/profile', '/learn/new']);

function walk(directory: string): string[] {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const absolute = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(absolute) : [absolute];
  });
}

export function pageFileToRoute(pageFile: string, appDirectory: string): string | null {
  const relativeDirectory = path.relative(appDirectory, path.dirname(pageFile));
  const segments = relativeDirectory
    .split(path.sep)
    .filter(Boolean)
    .filter((segment) => !segment.startsWith('(') && !segment.startsWith('@'));

  if (segments.some((segment) => segment.includes('['))) return null;
  return segments.length === 0 ? '/' : `/${segments.join('/')}`;
}

export function discoverStaticPageRoutes(
  appDirectory = path.resolve(process.cwd(), 'app')
): string[] {
  return [
    ...new Set(
      walk(appDirectory)
        .filter((file) => PAGE_FILE.test(path.basename(file)))
        .map((file) => pageFileToRoute(file, appDirectory))
        .filter((route): route is string => Boolean(route))
    ),
  ].sort();
}

export function isProtectedRoute(route: string): boolean {
  return (
    PROTECTED_EXACT_ROUTES.has(route) ||
    PROTECTED_PREFIXES.some((prefix) => route === prefix || route.startsWith(`${prefix}/`)) ||
    /^\/learn\/[^/]+\/edit$/.test(route)
  );
}

export function discoverPublicStaticRoutes(appDirectory?: string): string[] {
  return discoverStaticPageRoutes(appDirectory).filter((route) => !isProtectedRoute(route));
}
