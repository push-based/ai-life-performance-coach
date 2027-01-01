import { describe, expect, it } from 'vitest';
import { appRoutes } from './app.routes.js';

describe('appRoutes', () => {
  it('lazy-loads graph, plans, climb, raw, learning, and reading feature routes without eager components', () => {
    const featurePaths = ['', 'plans', 'climb', 'raw', 'learning', 'reading'];

    for (const path of featurePaths) {
      const route = appRoutes.find((r) => r.path === path);
      expect(route, `route for "${path}"`).toBeDefined();
      expect(route?.component, `eager component on "${path}"`).toBeUndefined();
      expect(typeof route?.loadComponent).toBe('function');
    }
  });

  it('matches the root graph route with pathMatch full', () => {
    const root = appRoutes.find((r) => r.path === '');
    expect(root?.pathMatch).toBe('full');
  });

  it('redirects unknown paths to the root route', () => {
    const fallback = appRoutes.find((r) => r.path === '**');
    expect(fallback?.redirectTo).toBe('');
  });
});
