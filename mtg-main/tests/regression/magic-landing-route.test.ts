import fs from 'node:fs';
import path from 'node:path';

describe('Magic landing route', () => {
  const pagePath = path.resolve(process.cwd(), 'app/magic-the-gathering/page.tsx');
  const configPath = path.resolve(process.cwd(), 'next.config.js');

  it('ships one built-out canonical landing page', () => {
    const page = fs.readFileSync(pagePath, 'utf8');
    expect(page).toContain('Build the cube your table wants to draft again.');
    expect(page).toContain("alternates: { canonical: '/magic-the-gathering' }");
    expect(page).toContain('Everything your cube needs, connected.');
    expect(fs.existsSync(path.resolve(process.cwd(), 'app/magic/page.tsx'))).toBe(false);
  });

  it('rewrites the short alias and redirects the legacy games URL', () => {
    const config = fs.readFileSync(configPath, 'utf8');
    expect(config).toContain("source: '/magic'");
    expect(config).toContain("destination: '/magic-the-gathering'");
    expect(config).toContain("source: '/games/magic-the-gathering'");
  });
});
