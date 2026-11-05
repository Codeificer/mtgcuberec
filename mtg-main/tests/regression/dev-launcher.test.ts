import fs from 'node:fs';
import path from 'node:path';

describe('development quick-launch panel', () => {
  const source = fs.readFileSync(
    path.resolve(process.cwd(), 'scripts/open-dev-launcher.mjs'),
    'utf8'
  );

  it('links to both public websites without removing the existing app', () => {
    expect(source).toContain('href="http://localhost:3001"');
    expect(source).toContain('href="http://localhost:3003"');
    expect(source).toContain('<span class="card-name">TCGRec</span>');
  });
});
