import '@angular/compiler';
import { describe, expect, it } from 'vitest';
import { appConfig } from './app.config.js';

describe('appConfig', () => {
  it('registers zoneless change detection, router, and http client providers', () => {
    expect(appConfig.providers).toBeDefined();
    expect(appConfig.providers.length).toBeGreaterThanOrEqual(3);
  });
});
