/** @jest-environment node */

import { discoverPublicStaticRoutes, discoverStaticPageRoutes } from '../support/route-inventory';

describe('public route regression inventory', () => {
  it('retains the critical anonymous journeys', () => {
    const routes = discoverPublicStaticRoutes();
    expect(routes).toEqual(
      expect.arrayContaining(['/', '/auth/signin', '/contact', '/discover', '/search'])
    );
  });

  it('does not generate duplicate browser tests for pages', () => {
    const routes = discoverStaticPageRoutes();
    expect(new Set(routes).size).toBe(routes.length);
  });
});
