import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { initAngularTestEnv, provideTestBase } from '../testing/test-env.js';
import { ClimbApi } from './climb.api.js';

describe('ClimbApi', () => {
  let controller: HttpTestingController;
  let api: ClimbApi;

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
    api = TestBed.inject(ClimbApi);
  });

  afterEach(() => {
    controller.verify();
    TestBed.resetTestingModule();
  });

  it('dispatches climb, structure, reveal, generate, and sketch requests', () => {
    api.getClimb().subscribe();
    controller.expectOne('/climb.json').flush({});

    api.getStructure('Clean Code').subscribe();
    const structReq = controller.expectOne(
      (r) =>
        r.url === '/structure.json' && r.params.get('book') === 'Clean Code',
    );
    structReq.flush({ groups: [], buildsOn: [] });

    api
      .postStructure({ book: 'Clean Code', groups: [], builds_on: [] })
      .subscribe();
    const postStruct = controller.expectOne('/api/structure');
    expect(postStruct.request.method).toBe('POST');
    postStruct.flush({});

    api
      .postReveal({ topic: 'TDD', groups: [], builds_on: [], idk: true })
      .subscribe();
    const revealReq = controller.expectOne('/api/reveal');
    expect(revealReq.request.body).toMatchObject({ topic: 'TDD', idk: true });
    revealReq.flush({});

    api.postGenerate({ id: 's1', marks: [], execute: true }).subscribe();
    const genReq = controller.expectOne('/api/generate');
    expect(genReq.request.body).toEqual({ id: 's1', marks: [], execute: true });
    genReq.flush({});

    api
      .postSketch({ target: 'Clean Code', png: 'data:image/png;base64,AA' })
      .subscribe();
    const sketchReq = controller.expectOne('/api/sketch');
    expect(sketchReq.request.method).toBe('POST');
    sketchReq.flush({});
  });
});
