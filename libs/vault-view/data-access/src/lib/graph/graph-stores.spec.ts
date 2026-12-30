import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { DistillStore } from './distill.store.js';
import { GraphApi } from './graph.api.js';
import { GraphDataStore } from './graph-data.store.js';
import type { BookPageDto, GraphNodeDto, VaultGraphDto } from './graph.dto.js';
import { GraphFilterStore } from './graph-filter.store.js';
import { GraphStore, provideGraphStores } from './graph.store.js';
import { ShellStore } from '../shell/shell.store.js';
import { initAngularTestEnv, provideTestBase } from '../testing/test-env.js';
import { ToastStore } from './toast.store.js';
import { UrlHashService } from '../shell/url-hash.service.js';

function makeNode(overrides: Partial<GraphNodeDto>): GraphNodeDto {
  return {
    id: 'notes/a.md',
    title: 'Note A',
    label: 'Note A',
    bucket: 'resources',
    container: null,
    project: false,
    workstream: false,
    workstreamStatus: null,
    habitCount: 0,
    plan: false,
    planLevel: null,
    raw: false,
    rawRole: null,
    concept: false,
    book: null,
    course: null,
    chapterCount: null,
    lessonCount: null,
    stage: null,
    readOn: null,
    chaptersComplete: null,
    lessonsComplete: null,
    notesFrom: null,
    conceptsFrom: null,
    distill: null,
    mastery: 'unsparred',
    nextReview: null,
    ...overrides,
  };
}

function makeGraph(): VaultGraphDto {
  const book = makeNode({
    id: 'books/clean.md',
    title: 'Clean Code',
    raw: true,
    rawRole: 'index',
    chapterCount: 2,
  });
  const ch1 = makeNode({
    id: 'books/ch1.md',
    title: 'Chapter 1',
    raw: true,
    rawRole: 'chapter',
    book: book.id,
    distill: {
      state: 'in_progress',
      summary: false,
      pages: [
        { page: 1, mark: 'none', summary: false, empty: false },
        { page: 2, mark: 'bold', summary: false, empty: false },
      ],
    },
  });
  const ch2 = makeNode({
    id: 'books/ch2.md',
    title: 'Chapter 2',
    raw: true,
    rawRole: 'chapter',
    book: book.id,
    distill: {
      state: 'complete',
      summary: true,
      pages: [{ page: 10, mark: 'highlight', summary: true, empty: false }],
    },
  });
  const note = makeNode({
    id: 'notes/solid.md',
    title: 'SOLID',
    bucket: 'resources',
    mastery: 'tier1_passed',
  });
  const archived = makeNode({
    id: 'archive/old.md',
    title: 'Old Note',
    bucket: 'archive',
  });
  return {
    generatedAt: '2026-12-01T00:00:00Z',
    vaultName: 'Test Vault',
    nodes: [book, ch1, ch2, note, archived],
    edges: [
      { source: note.id, target: ch1.id, kind: 'wikilink' },
      { source: book.id, target: ch1.id, kind: 'wikilink' },
    ],
    unresolved: 0,
  };
}

function setupGraphStores(options?: {
  hash?: string;
  api?: Partial<GraphApi>;
}) {
  const graph = makeGraph();
  const page1: BookPageDto = {
    note: 'books/ch1.md',
    title: 'Chapter 1',
    page: 1,
    text: 'Hello world',
    chapterSummary: null,
  };
  const markPassage = vi.fn(() => of({ text: '**Hello** world' }));
  const api = {
    getGraph: vi.fn(() => of(graph)),
    getNoteBody: vi.fn((note: string) =>
      of({ note, title: 'T', text: 'Body' }),
    ),
    getPage: vi.fn(() => of(page1)),
    markPassage,
    saveSummary: vi.fn(() => of({ text: 'Hello world\n> summary' })),
    ...options?.api,
  };
  const urlHash = {
    readHash: vi.fn(() => options?.hash ?? ''),
    readParam: vi.fn((name: string) =>
      new URLSearchParams((options?.hash ?? '').replace(/^#/, '')).get(name),
    ),
    replaceHash: vi.fn(),
  };
  TestBed.configureTestingModule({
    providers: [
      ...provideTestBase(),
      { provide: GraphApi, useValue: api },
      { provide: UrlHashService, useValue: urlHash },
      { provide: ShellStore, useValue: { refreshCount: vi.fn(() => 0) } },
      ...provideGraphStores(),
    ],
  });

  return {
    api,
    markPassage,
    urlHash,
    data: TestBed.inject(GraphDataStore),
    filters: TestBed.inject(GraphFilterStore),
    distill: TestBed.inject(DistillStore),
    toast: TestBed.inject(ToastStore),
    facade: TestBed.inject(GraphStore),
  };
}

describe('Graph focused stores', () => {
  beforeAll(() => {
    initAngularTestEnv();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('GraphDataStore builds indexes, counts, and cancels overlapping loads', async () => {
    const first$ = new Subject<VaultGraphDto>();
    const second$ = new Subject<VaultGraphDto>();
    let calls = 0;
    const { data } = setupGraphStores({
      api: {
        getGraph: vi.fn(() => (++calls === 1 ? first$ : second$)),
      },
    });
    TestBed.tick();

    const p1 = data.load();
    const p2 = data.load();

    const newer = makeGraph();
    newer.vaultName = 'Newer Vault';
    second$.next(newer);
    second$.complete();
    first$.next({ ...makeGraph(), vaultName: 'Stale Vault' });
    first$.complete();

    await Promise.all([p1, p2]);
    expect(data.graph()?.vaultName).toBe('Newer Vault');
    expect(data.loading()).toBe(false);
    expect(data.bookCounts('books/clean.md')).toMatchObject({
      total: 2,
      complete: 1,
      progress: 1,
      untouched: 0,
    });
    expect(data.resolveTarget('SOLID')?.id).toBe('notes/solid.md');
    expect(data.readChapters().has('books/ch1.md')).toBe(true);
  });

  it('GraphFilterStore initializes selection from UrlHashService and filters nodes', () => {
    const { filters } = setupGraphStores({ hash: '#open=notes%2Fsolid.md' });
    TestBed.tick();

    expect(filters.selectedId()).toBe('notes/solid.md');
    expect(filters.selectedNode()?.title).toBe('SOLID');
    expect(filters.visibleNodes().some((n) => n.bucket === 'archive')).toBe(
      false,
    );

    filters.toggleBucket('archive');
    expect(filters.visibleNodes().some((n) => n.bucket === 'archive')).toBe(
      true,
    );

    filters.setQuery('solid');
    expect(filters.visibleNodes().map((n) => n.id)).toEqual(['notes/solid.md']);

    expect(filters.toggleBook('books/clean.md')).toBe(true);
    expect(filters.expandedBooks().has('books/clean.md')).toBe(true);
    expect(filters.toggleChapterPages('books/ch1.md')).toBe(true);
    expect(filters.toggleChapterPages('books/ch2.md')).toBe(true);
    expect(filters.openChapters().has('books/ch1.md')).toBe(false);
    expect(filters.openChapters().has('books/ch2.md')).toBe(true);

    expect(filters.toggleBook('books/clean.md')).toBe(false);
    expect(filters.openChapters().has('books/ch2.md')).toBe(false);
  });

  it('DistillStore loads/caches pages, navigates across chapters, and handles 409 conflicts', async () => {
    const { api, markPassage, distill, filters, toast } = setupGraphStores();
    TestBed.tick();

    distill.selectPage('books/ch1.md', 1);
    expect(filters.expandedBooks().has('books/clean.md')).toBe(true);
    expect(filters.openChapters().has('books/ch1.md')).toBe(true);
    expect(distill.selectedPage()).toEqual({
      chapterId: 'books/ch1.md',
      page: 1,
    });

    expect(distill.adjacentPage('books/ch1.md', 2, 1)).toEqual({
      chapterId: 'books/ch2.md',
      page: 10,
    });
    expect(distill.adjacentPage('books/ch2.md', 10, -1)).toEqual({
      chapterId: 'books/ch1.md',
      page: 2,
    });

    const loaded = await distill.loadPage('books/ch1.md', 1);
    expect(loaded?.text).toBe('Hello world');
    await distill.loadPage('books/ch1.md', 1);
    expect(api.getPage).toHaveBeenCalledTimes(1);

    const ok = await distill.markPassage('books/ch1.md', 1, 0, 5, 'bold');
    expect(ok).toBe(true);
    expect(distill.cachedPage('books/ch1.md', 1)?.text).toBe('**Hello** world');
    expect(toast.toast()).toEqual({ text: 'Bolded', kind: 'bold' });

    markPassage.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: { error: 'Conflict', text: 'Obsidian edited text' },
          }),
      ),
    );
    const conflictOk = await distill.markPassage(
      'books/ch1.md',
      1,
      0,
      5,
      'highlight',
    );
    expect(conflictOk).toBe(false);
    expect(distill.cachedPage('books/ch1.md', 1)?.text).toBe(
      'Obsidian edited text',
    );
    expect(toast.toast()?.kind).toBe('warn');

    const saved = await distill.saveChapterSummary('books/ch1.md', 'Key point');
    expect(saved).toBe(true);
    expect(distill.cachedPage('books/ch1.md', 1)?.chapterSummary).toBe(
      'Key point',
    );
  });

  it('GraphStore facade delegates cleanly to underlying stores', () => {
    const { facade, distill } = setupGraphStores();
    TestBed.tick();

    facade.selectPage('books/ch1.md', 1);
    expect(distill.selectedPage()).toEqual({
      chapterId: 'books/ch1.md',
      page: 1,
    });

    facade.select('notes/solid.md');
    expect(facade.selectedId()).toBe('notes/solid.md');
    expect(facade.selectedPage()).toBeNull();
  });

  it('keeps chapter-citing concepts visible when a book is expanded and switches concept layout', () => {
    const book = makeNode({
      id: 'books/clean.md',
      title: 'Clean Code',
      raw: true,
      rawRole: 'index',
      chapterCount: 1,
      conceptsFrom: ['concepts/srp.md'],
      notesFrom: ['notes/reading.md'],
    });
    const ch1 = makeNode({
      id: 'books/ch1.md',
      title: 'Chapter 1',
      raw: true,
      rawRole: 'chapter',
      book: book.id,
      conceptsFrom: ['concepts/srp.md'],
      distill: {
        state: 'complete',
        summary: true,
        pages: [{ page: 1, mark: 'highlight', summary: true, empty: false }],
      },
    });
    const concept = makeNode({
      id: 'concepts/srp.md',
      title: 'Single Responsibility',
      concept: true,
      mastery: 'tier1_passed',
    });
    const readingNote = makeNode({
      id: 'notes/reading.md',
      title: 'Clean Code Notes',
    });
    const graph: VaultGraphDto = {
      generatedAt: '2026-12-01T00:00:00Z',
      vaultName: 'Test Vault',
      nodes: [book, ch1, concept, readingNote],
      edges: [
        { source: concept.id, target: ch1.id, kind: 'wikilink' },
        { source: readingNote.id, target: book.id, kind: 'wikilink' },
        { source: book.id, target: ch1.id, kind: 'wikilink' },
      ],
      unresolved: 0,
    };

    const { facade, filters } = setupGraphStores({
      api: { getGraph: vi.fn(() => of(graph)) },
    });
    TestBed.tick();

    expect(
      facade
        .conceptsByBook()
        .get(book.id)
        ?.map((c) => c.id),
    ).toEqual([concept.id]);
    expect(facade.conceptsForChapter(ch1.id).map((c) => c.id)).toEqual([
      concept.id,
    ]);

    filters.select(book.id);
    expect(filters.canvasVisibleIds().has(concept.id)).toBe(true);

    filters.toggleBook(book.id);
    expect(filters.expandedBooks().has(book.id)).toBe(true);
    expect(filters.canvasVisibleIds().has(ch1.id)).toBe(true);
    expect(filters.canvasVisibleIds().has(concept.id)).toBe(true);

    expect(filters.conceptLayout()).toBe('side-by-side');
    filters.setConceptLayout('orbital');
    expect(filters.conceptLayout()).toBe('orbital');
  });

  it('switches graph lenses and resets filters cleanly', () => {
    const book = makeNode({
      id: 'books/clean.md',
      title: 'Clean Code',
      raw: true,
      rawRole: 'index',
    });
    const project = makeNode({
      id: '1.Projects/Expo/Expo.md',
      title: 'Expo',
      bucket: 'projects',
      project: true,
    });
    const habitWs = makeNode({
      id: '1.Projects/Expo/Workstreams/Cardio.md',
      title: 'Cardio',
      bucket: 'projects',
      workstream: true,
      workstreamStatus: 'in-progress',
      habitCount: 2,
    });
    const graph: VaultGraphDto = {
      generatedAt: '2026-12-01T00:00:00Z',
      vaultName: 'Test Vault',
      nodes: [book, project, habitWs],
      edges: [],
      unresolved: 0,
    };

    const { facade, filters } = setupGraphStores({
      api: { getGraph: vi.fn(() => of(graph)) },
    });
    TestBed.tick();

    expect(facade.activeLens()).toBe('all');
    expect(facade.canvasVisibleIds().size).toBe(3);

    facade.setLens('learning');
    expect([...facade.canvasVisibleIds()]).toEqual([book.id]);
    expect(facade.hasActiveFilters()).toBe(true);

    facade.setLens('execution');
    expect(facade.canvasVisibleIds().has(project.id)).toBe(true);
    expect(facade.canvasVisibleIds().has(habitWs.id)).toBe(true);
    expect(facade.canvasVisibleIds().has(book.id)).toBe(false);

    filters.toggleBucket('projects');
    filters.toggleBucket('workstreams');
    expect(facade.canvasVisibleIds().size).toBe(0);

    facade.resetFilters();
    expect(facade.activeLens()).toBe('all');
    expect(facade.hasActiveFilters()).toBe(false);
    expect(facade.canvasVisibleIds().size).toBe(3);
  });

  it('folds project notes and video course lessons by default and expands them on toggle or container expansion', () => {
    const project = makeNode({
      id: '1.Projects/Expo/Expo.md',
      title: 'Expo',
      bucket: 'projects',
      container: 'Expo',
      project: true,
    });
    const projectNote = makeNode({
      id: '1.Projects/Expo/Agenda.md',
      title: 'Agenda',
      bucket: 'projects',
      container: 'Expo',
      project: false,
    });
    const course = makeNode({
      id: '3.Resources/0.Raw/Courses/Signals/index.md',
      title: 'Signals',
      raw: true,
      rawRole: 'course-index',
      lessonCount: 1,
      lessonsComplete: 1,
    });
    const lesson = makeNode({
      id: '3.Resources/0.Raw/Courses/Signals/01.md',
      title: 'Lesson 1',
      raw: true,
      rawRole: 'lesson',
      course: course.id,
    });
    const graph: VaultGraphDto = {
      generatedAt: '2026-12-01T00:00:00Z',
      vaultName: 'Test Vault',
      nodes: [project, projectNote, course, lesson],
      edges: [{ source: course.id, target: lesson.id, kind: 'wikilink' }],
      unresolved: 0,
    };

    const { facade } = setupGraphStores({
      api: { getGraph: vi.fn(() => of(graph)) },
    });
    TestBed.tick();

    expect(facade.canvasVisibleIds().has(project.id)).toBe(true);
    expect(facade.canvasVisibleIds().has(projectNote.id)).toBe(false);
    expect(facade.canvasVisibleIds().has(course.id)).toBe(true);
    expect(facade.canvasVisibleIds().has(lesson.id)).toBe(false);

    expect(facade.toggleProject(project.id)).toBe(true);
    expect(facade.canvasVisibleIds().has(projectNote.id)).toBe(true);
    expect(facade.toggleProject(project.id)).toBe(false);
    expect(facade.canvasVisibleIds().has(projectNote.id)).toBe(false);

    facade.expandContainerForNode(projectNote);
    expect(facade.expandedProjects().has(project.id)).toBe(true);
    expect(facade.canvasVisibleIds().has(projectNote.id)).toBe(true);

    facade.expandContainerForNode(lesson);
    expect(facade.expandedCourses().has(course.id)).toBe(true);
    expect(facade.canvasVisibleIds().has(lesson.id)).toBe(true);
  });

  it('tracks expressions, lineage pruning, 2-hop neighbourhoods, and folding/mastery guardrails', () => {
    const project = makeNode({
      id: '1.Projects/Expo/Expo.md',
      title: 'Expo',
      bucket: 'projects',
      container: 'Expo',
      project: true,
    });
    const book = makeNode({
      id: '3.Resources/0.Raw/Books/Brown/Make It Stick/text.md',
      title: 'Make It Stick',
      raw: true,
      rawRole: 'index',
      conceptsFrom: ['3.Resources/Concepts/Retrieval.md'],
      expressionsFrom: ['2.Areas/Writing/Blog Post.md'],
    });
    const ch1 = makeNode({
      id: '3.Resources/0.Raw/Books/Brown/Make It Stick/chapters/01.md',
      title: 'Chapter 1',
      raw: true,
      rawRole: 'chapter',
      book: book.id,
      conceptsFrom: ['3.Resources/Concepts/Retrieval.md'],
      expressionsFrom: ['2.Areas/Writing/Blog Post.md'],
    });
    const rawArticle = makeNode({
      id: '3.Resources/0.Raw/Article.md',
      title: 'Raw Article',
      raw: true,
      expressionsFrom: ['1.Projects/Expo/LinkedIn Post.md'],
    });
    const concept = makeNode({
      id: '3.Resources/Concepts/Retrieval.md',
      title: 'Retrieval',
      concept: true,
      mastery: 'tier1_passed',
      expressionsFrom: ['2.Areas/Writing/Blog Post.md'],
    });
    const blog = makeNode({
      id: '2.Areas/Writing/Blog Post.md',
      title: 'Blog Post',
      bucket: 'areas',
      expression: true,
      expressionKind: 'blog',
      expressionStatus: 'published',
      publishedOn: '2026-04-10',
      sourceConcepts: [concept.id],
      sourceRawNotes: [ch1.id],
      directSourceRawNotes: [],
    });
    const linkedin = makeNode({
      id: '1.Projects/Expo/LinkedIn Post.md',
      title: 'LinkedIn Post',
      bucket: 'projects',
      container: 'Expo',
      expression: true,
      expressionKind: 'linkedin',
      expressionStatus: 'draft',
      sourceConcepts: [],
      sourceRawNotes: [rawArticle.id],
      directSourceRawNotes: [rawArticle.id],
    });
    const graph: VaultGraphDto = {
      generatedAt: '2026-12-01T00:00:00Z',
      vaultName: 'Test Vault',
      nodes: [project, book, ch1, rawArticle, concept, blog, linkedin],
      edges: [
        { source: concept.id, target: ch1.id, kind: 'wikilink' },
        { source: blog.id, target: concept.id, kind: 'wikilink' },
        { source: linkedin.id, target: rawArticle.id, kind: 'wikilink' },
      ],
      unresolved: 0,
    };

    const { facade, filters } = setupGraphStores({
      api: { getGraph: vi.fn(() => of(graph)) },
    });
    TestBed.tick();

    expect(facade.parentProjectId(linkedin)).toBeNull();
    expect(facade.sparrable().some((n) => n.expression)).toBe(false);
    expect(facade.expressions().map((n) => n.id)).toEqual([
      blog.id,
      linkedin.id,
    ]);

    const blogSources = facade.expressionSources(blog.id);
    expect(blogSources.concepts.map((c) => c.id)).toEqual([concept.id]);
    expect(blogSources.rawNotes).toEqual([
      { node: ch1, direct: false, viaConcepts: [concept] },
    ]);
    expect(facade.expressionsFor(concept.id).map((e) => e.id)).toEqual([
      blog.id,
    ]);

    filters.toggleMastery('unsparred');
    expect(facade.canvasVisibleIds().has(blog.id)).toBe(true);
    expect(facade.canvasVisibleIds().has(linkedin.id)).toBe(true);
    filters.resetFilters();

    filters.select(concept.id);
    facade.setLens('expression');
    expect(filters.selectedId()).toBe(concept.id);

    filters.select(null);
    expect(facade.canvasVisibleIds().has(blog.id)).toBe(true);
    expect(facade.canvasVisibleIds().has(linkedin.id)).toBe(true);
    expect(facade.canvasVisibleIds().has(concept.id)).toBe(true);
    expect(facade.canvasVisibleIds().has(book.id)).toBe(true);
    expect(facade.canvasVisibleIds().has(rawArticle.id)).toBe(true);
    expect(facade.canvasVisibleIds().has(project.id)).toBe(false);

    facade.toggleExpressionKind('linkedin');
    expect(facade.hasActiveFilters()).toBe(true);
    expect(facade.canvasVisibleIds().has(linkedin.id)).toBe(false);
    expect(facade.canvasVisibleIds().has(rawArticle.id)).toBe(false);
    expect(facade.canvasVisibleIds().has(blog.id)).toBe(true);

    filters.select(blog.id);
    expect(facade.canvasVisibleIds().has(concept.id)).toBe(true);
    expect(facade.canvasVisibleIds().has(book.id)).toBe(true);

    filters.select(book.id);
    expect(facade.canvasVisibleIds().has(concept.id)).toBe(true);
    expect(facade.canvasVisibleIds().has(blog.id)).toBe(true);

    facade.resetFilters();
    expect(facade.hiddenExpressionKinds().size).toBe(0);
    expect(facade.hasActiveFilters()).toBe(false);
  });

  it('folds presentation slides, enforces 1.Projects independence, and auto-expands on selection', () => {
    const project = makeNode({
      id: '1.Projects/Conf/Conf.md',
      title: 'Conf',
      bucket: 'projects',
      container: 'Conf',
      project: true,
    });
    const concept = makeNode({
      id: '3.Resources/Concepts/Spacing.md',
      title: 'Spacing',
      concept: true,
      expressionsFrom: ['1.Projects/Conf/Talk/index.md'],
    });
    const pres = makeNode({
      id: '1.Projects/Conf/Talk/index.md',
      title: 'Talk',
      bucket: 'projects',
      container: 'Conf',
      project: false,
      expression: true,
      expressionKind: 'presentation',
      expressionStatus: 'draft',
      sourceConcepts: [concept.id],
      slideCount: 2,
      slidesPrompted: 1,
      slidesReady: 1,
    });
    const slide1 = makeNode({
      id: '1.Projects/Conf/Talk/01-hook.md',
      title: 'Hook',
      bucket: 'projects',
      container: 'Conf',
      project: false,
      slide: true,
      presentation: pres.id,
      slideOrder: 1,
      slidePhase: 'Problem',
      slideStatus: 'ready',
      hasPersonalNote: true,
      sourceConcepts: [concept.id],
    });
    const slide2 = makeNode({
      id: '1.Projects/Conf/Talk/02-idea.md',
      title: 'Idea',
      bucket: 'projects',
      container: 'Conf',
      project: false,
      slide: true,
      presentation: pres.id,
      slideOrder: 2,
      slidePhase: 'Solution',
      slideStatus: 'idea',
      hasPersonalNote: false,
    });
    const graph: VaultGraphDto = {
      generatedAt: '2026-12-30T00:00:00Z',
      vaultName: 'Test Vault',
      nodes: [project, concept, pres, slide1, slide2],
      edges: [
        { source: pres.id, target: slide1.id, kind: 'wikilink' },
        { source: pres.id, target: slide2.id, kind: 'wikilink' },
        { source: concept.id, target: slide1.id, kind: 'wikilink' },
      ],
      unresolved: 0,
    };

    const { facade, filters } = setupGraphStores({
      api: { getGraph: vi.fn(() => of(graph)) },
    });
    TestBed.tick();

    expect(facade.parentProjectId(pres)).toBeNull();
    expect(facade.parentProjectId(slide1)).toBeNull();
    expect(facade.projectNotesByProject().get(project.id)).toBeUndefined();
    expect(facade.sparrable().map((n) => n.id)).toEqual([concept.id]);
    expect(facade.presentationCounts(pres.id)).toMatchObject({
      total: 2,
      progressed: 1,
      ready: 1,
      promptedOnly: 0,
      idea: 1,
    });

    expect(facade.canvasVisibleIds().has(pres.id)).toBe(true);
    expect(facade.canvasVisibleIds().has(slide1.id)).toBe(false);

    facade.togglePresentation(pres.id);
    expect(facade.canvasVisibleIds().has(slide1.id)).toBe(true);
    expect(facade.canvasVisibleIds().has(slide2.id)).toBe(true);

    filters.toggleMastery('unsparred');
    expect(facade.canvasVisibleIds().has(slide1.id)).toBe(true);
    filters.resetFilters();

    facade.toggleExpressionKind('presentation');
    expect(facade.canvasVisibleIds().has(pres.id)).toBe(false);
    expect(facade.canvasVisibleIds().has(slide1.id)).toBe(false);
    facade.clearExpressionKinds();

    facade.togglePresentation(pres.id);
    expect(facade.expandedPresentations().has(pres.id)).toBe(false);
    filters.expandContainerForNode(slide1);
    expect(facade.expandedPresentations().has(pres.id)).toBe(true);
  });
});
