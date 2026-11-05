/** @jest-environment node */

import { authRouteWithCallback, resolvePostAuthRedirect } from '@/lib/auth-redirect';

describe('shared authentication redirects', () => {
  it('returns TCGRec users to the configured app', () => {
    expect(
      resolvePostAuthRedirect('http://localhost:3003/deck-builder', 'http://localhost:3001')
    ).toBe('http://localhost:3003/deck-builder');
  });

  it('keeps same-app relative destinations working', () => {
    expect(resolvePostAuthRedirect('/profile', 'http://localhost:3001')).toBe('/profile');
  });

  it('rejects untrusted and executable destinations', () => {
    expect(
      resolvePostAuthRedirect('https://example.com/steal-session', 'http://localhost:3001')
    ).toBe('/cubes');
    expect(resolvePostAuthRedirect('javascript:alert(1)', 'http://localhost:3001')).toBe('/cubes');
    expect(resolvePostAuthRedirect('//example.com', 'http://localhost:3001')).toBe('/cubes');
    expect(resolvePostAuthRedirect('/\\example.com', 'http://localhost:3001')).toBe('/cubes');
  });

  it('preserves the callback when returning to sign in', () => {
    expect(authRouteWithCallback('/auth/signin', 'http://localhost:3003/cards?q=Sol+Ring')).toBe(
      '/auth/signin?callbackUrl=http%3A%2F%2Flocalhost%3A3003%2Fcards%3Fq%3DSol%2BRing'
    );
  });
});
