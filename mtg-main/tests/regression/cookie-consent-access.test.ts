import fs from 'node:fs';
import path from 'node:path';

describe('cookie consent access', () => {
  it('uses the shared controller and keeps saved choices reachable from the profile', () => {
    const root = process.cwd();
    const banner = fs.readFileSync(
      path.resolve(root, 'components/cookie-consent-banner.tsx'),
      'utf8'
    );
    const profile = fs.readFileSync(path.resolve(root, 'app/profile/page.tsx'), 'utf8');
    const settings = fs.readFileSync(path.resolve(root, 'app/settings/page.tsx'), 'utf8');

    expect(banner).toContain('ConsentManager');
    expect(banner).toContain('ConsentSettingsButton');
    expect(profile).toContain('Manage privacy choices');
    expect(profile).toContain('whether or not a profile exists');
    expect(settings).toContain('Cookie and browser-storage choices apply to this browser');
  });
});
