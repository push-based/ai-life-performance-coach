import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { initAngularTestEnv, provideTestBase } from '../testing/test-env.js';
import { GraphApi } from './graph.api.js';

describe('GraphApi', () => {
  let controller: HttpTestingController;
  let api: GraphApi;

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
    api = TestBed.inject(GraphApi);
  });

  afterEach(() => {
    controller.verify();
    TestBed.resetTestingModule();
  });

  it('dispatches typed GET and POST requests for graph, notes, pages, and distill endpoints', () => {
    api.getGraph().subscribe();
    expect(controller.expectOne('/graph.json').request.method).toBe('GET');

    api.getNoteBody('notes/a.md').subscribe();
    const noteReq = controller.expectOne(
      (r) => r.url === '/note.json' && r.params.get('note') === 'notes/a.md',
    );
    expect(noteReq.request.method).toBe('GET');
    noteReq.flush({ note: 'notes/a.md', title: 'A', text: '' });

    api.getPage('books/ch1.md', 3).subscribe();
    const pageReq = controller.expectOne(
      (r) =>
        r.url === '/page.json' &&
        r.params.get('note') === 'books/ch1.md' &&
        r.params.get('page') === '3',
    );
    expect(pageReq.request.method).toBe('GET');
    pageReq.flush({
      note: 'books/ch1.md',
      title: 'Ch1',
      page: 3,
      text: 'hi',
      chapterSummary: null,
    });

    api
      .markPassage({
        note: 'books/ch1.md',
        page: 3,
        start: 0,
        end: 2,
        mark: 'bold',
        base: 'hi',
      })
      .subscribe();
    const markReq = controller.expectOne('/api/mark');
    expect(markReq.request.method).toBe('POST');
    expect(markReq.request.body).toEqual({
      note: 'books/ch1.md',
      page: 3,
      start: 0,
      end: 2,
      mark: 'bold',
      base: 'hi',
    });
    markReq.flush({ text: '**hi**' });

    api
      .saveSummary({ note: 'books/ch1.md', page: null, text: 'Summary' })
      .subscribe();
    const sumReq = controller.expectOne('/api/summary');
    expect(sumReq.request.method).toBe('POST');
    expect(sumReq.request.body).toEqual({
      note: 'books/ch1.md',
      page: null,
      text: 'Summary',
    });
    sumReq.flush({ text: 'Summary' });
  });
});
