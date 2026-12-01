import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { initAngularTestEnv, provideTestBase } from '../testing/test-env.js';
import { PlansApi } from './plans.api.js';

describe('PlansApi', () => {
  let controller: HttpTestingController;
  let api: PlansApi;

  beforeAll(() => {
    initAngularTestEnv();
  });

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        ...provideTestBase(),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    controller = TestBed.inject(HttpTestingController);
    api = TestBed.inject(PlansApi);
  });

  afterEach(() => {
    controller.verify();
    TestBed.resetTestingModule();
  });

  it('builds optional span and by query params', () => {
    api.getPlans().subscribe();
    const plain = controller.expectOne('/plans.json');
    expect(plain.request.params.keys()).toEqual([]);
    plain.flush({});

    api.getPlans({ span: '2026-Q4', by: 'month' }).subscribe();
    const withParams = controller.expectOne(
      (r) =>
        r.url === '/plans.json' &&
        r.params.get('span') === '2026-Q4' &&
        r.params.get('by') === 'month',
    );
    expect(withParams.request.method).toBe('GET');
    withParams.flush({});
  });
});
