import { describe, expect, it } from 'vitest';
import type { GraphNodeDto } from '@askesis/vault-view-data-access';
import {
  buildRenderedEdges,
  buildRenderedNodes,
  computeActiveLineage,
} from './graph-canvas-scene.js';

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

describe('buildRenderedNodes semantic visual grammar', () => {
  it('assigns distinct hub radii, plan tiers, glyphs, child counts, and habit badges', () => {
    const project = makeNode({
      id: '1.Projects/Expo/Expo.md',
      title: 'Expo',
      label: 'Expo',
      bucket: 'projects',
      container: '1.Projects/Expo',
      project: true,
    });
    const ws = makeNode({
      id: '1.Projects/Expo/Workstreams/Cardio.md',
      title: 'Cardio',
      label: 'Cardio',
      bucket: 'projects',
      container: '1.Projects/Expo',
      workstream: true,
      workstreamStatus: 'in-progress',
      habitCount: 2,
    });
    const area = makeNode({
      id: '2.Areas/Health/Health.md',
      title: 'Health',
      label: 'Health',
      bucket: 'areas',
      habitCount: 1,
    });
    const planYear = makeNode({
      id: 'Plans/2026/2026.md',
      title: '2026',
      label: '2026',
      bucket: null,
      plan: true,
      planLevel: 'year',
    });
    const planDay = makeNode({
      id: 'Plans/2026/Daily/2026-12-26.md',
      title: '2026-12-26',
      label: '2026-12-26',
      bucket: null,
      plan: true,
      planLevel: 'day',
    });

    const nodes = [project, ws, area, planYear, planDay];
    const positions = new Map(
      nodes.map((n, i) => [n.id, { x: i * 100, y: 0 }]),
    );
    const rendered = buildRenderedNodes({
      nodes,
      shown: new Set(nodes.map((n) => n.id)),
      positions,
      adj: new Map(),
      selectedId: null,
      hasSelectedPage: false,
      query: '',
      zoom: 1,
      expanded: new Set(),
      readersByBook: new Map(),
      matchesQuery: () => true,
      bookCounts: () => ({ total: 0, complete: 0, progress: 0 }),
    });

    const byId = new Map(rendered.map((r) => [r.node.id, r]));

    expect(byId.get(project.id)).toMatchObject({
      r: 14,
      isProject: true,
      isHub: true,
      projectChildCount: 1,
      labelText: 'Expo  ·  1',
      labelQuiet: false,
      titleTooltip: 'Project · Expo',
    });

    expect(byId.get(ws.id)).toMatchObject({
      r: 9,
      habitCount: 2,
      titleTooltip: 'Habit workstream · Cardio · ↻ 2 habits',
    });

    expect(byId.get(area.id)).toMatchObject({
      r: 13,
      isArea: true,
      isHub: true,
      habitCount: 1,
      labelQuiet: false,
      titleTooltip: 'Habit area · Health · ↻ 1 habit',
    });

    expect(byId.get(planYear.id)).toMatchObject({
      r: 14,
      planGlyph: 'Y',
      titleTooltip: 'Yearly plan · 2026',
    });

    expect(byId.get(planDay.id)).toMatchObject({
      r: 6,
      planGlyph: 'D',
      titleTooltip: 'Daily plan · 2026-12-26',
    });
  });

  it('renders video course hubs with progress arcs and project fold hints', () => {
    const course = makeNode({
      id: '3.Resources/0.Raw/Courses/Signals/index.md',
      title: 'Signals',
      label: 'Signals',
      raw: true,
      rawRole: 'course-index',
      lessonCount: 4,
      lessonsComplete: 2,
    });
    const project = makeNode({
      id: '1.Projects/Expo/Expo.md',
      title: 'Expo',
      label: 'Expo',
      bucket: 'projects',
      container: 'Expo',
      project: true,
    });
    const note = makeNode({
      id: '1.Projects/Expo/Notes.md',
      title: 'Notes',
      label: 'Notes',
      bucket: 'projects',
      container: 'Expo',
      project: false,
    });

    const rendered = buildRenderedNodes({
      nodes: [course, project, note],
      shown: new Set([course.id, project.id]),
      positions: new Map([
        [course.id, { x: 0, y: 0 }],
        [project.id, { x: 200, y: 0 }],
      ]),
      adj: new Map(),
      selectedId: null,
      hasSelectedPage: false,
      query: '',
      zoom: 1,
      expanded: new Set(),
      expandedProjects: new Set(),
      projectNotesByProject: new Map([[project.id, [note]]]),
      readersByBook: new Map(),
      matchesQuery: () => true,
      bookCounts: () => ({ total: 0, complete: 0, progress: 0 }),
      courseCounts: () => ({ total: 4, complete: 2, progress: 0 }),
    });

    const byId = new Map(rendered.map((r) => [r.node.id, r]));
    expect(byId.get(course.id)).toMatchObject({
      r: 15,
      isCourse: true,
      isHub: true,
      labelText: 'Signals  ·  2/4',
      titleTooltip: 'Video course · Signals\nClick to open or close the course',
    });
    expect(byId.get(project.id)).toMatchObject({
      projectFoldedCount: 1,
      projectExpanded: false,
      titleTooltip: 'Project · Expo\nClick to expand or collapse 1 note',
    });
  });

  it('renders expressions as pill nodes, computes active lineage, and trims directed lineage edges', () => {
    const book = makeNode({
      id: '3.Resources/0.Raw/Books/Brown/Make It Stick/text.md',
      title: 'Make It Stick',
      label: 'Make It Stick',
      raw: true,
      rawRole: 'index',
      conceptsFrom: ['3.Resources/Concepts/Retrieval.md'],
      expressionsFrom: ['2.Areas/Writing/Post.md'],
    });
    const concept = makeNode({
      id: '3.Resources/Concepts/Retrieval.md',
      title: 'Retrieval',
      label: 'Retrieval',
      concept: true,
      mastery: 'tier1_passed',
      expressionsFrom: ['2.Areas/Writing/Post.md'],
    });
    const expr = makeNode({
      id: '2.Areas/Writing/Post.md',
      title: 'Post',
      label: 'Post',
      bucket: 'areas',
      expression: true,
      expressionKind: 'blog',
      expressionStatus: 'draft',
      mastery: 'tier2_passed',
      sourceConcepts: [concept.id],
      sourceRawNotes: [book.id],
      directSourceRawNotes: [],
    });

    const nodes = [book, concept, expr];
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const positions = new Map([
      [book.id, { x: 0, y: 0 }],
      [concept.id, { x: 100, y: 0 }],
      [expr.id, { x: 200, y: 0 }],
    ]);
    const activeLineage = computeActiveLineage(
      expr.id,
      byId,
      new Set(),
      new Set(),
    );
    expect(activeLineage).not.toBeNull();
    expect(activeLineage?.nodeIds.has(book.id)).toBe(true);
    expect(activeLineage?.nodeIds.has(concept.id)).toBe(true);
    expect(activeLineage?.nodeIds.has(expr.id)).toBe(true);

    const { edges, adj } = buildRenderedEdges({
      edges: [
        { source: concept.id, target: book.id, kind: 'wikilink' },
        { source: expr.id, target: concept.id, kind: 'wikilink' },
      ],
      byId,
      shown: new Set([book.id, concept.id, expr.id]),
      expanded: new Set(),
      positions,
      readChapters: new Set(),
      query: '',
      activeLineage,
      isReadingEdge: () => false,
      matchesQuery: () => true,
    });

    const conceptToExpr = edges.find(
      (e) =>
        (e.aId === expr.id && e.bId === concept.id) ||
        (e.aId === concept.id && e.bId === expr.id),
    );
    expect(conceptToExpr?.lineage).toBe(true);
    expect(conceptToExpr?.d).toBe('M100,0L183.00,0.00');

    const rendered = buildRenderedNodes({
      nodes,
      shown: new Set([book.id, concept.id, expr.id]),
      positions,
      adj,
      selectedId: expr.id,
      hasSelectedPage: false,
      query: '',
      zoom: 1,
      activeLens: 'expression',
      activeLineage,
      expanded: new Set(),
      readersByBook: new Map(),
      matchesQuery: () => true,
      bookCounts: () => ({ total: 0, complete: 0, progress: 0 }),
    });
    const renderedExpr = rendered.find((r) => r.node.id === expr.id);
    expect(renderedExpr).toMatchObject({
      r: 12,
      isExpression: true,
      isArea: false,
      expressionKind: 'blog',
      expressionDraft: true,
      expressionGlyphInk: 'var(--expression)',
      masteryRingColor: null,
      ariaLabel: 'Post, Blog post, draft',
      titleTooltip: 'Blog post (draft) · Post\n1 concept · 1 raw source',
    });
  });
});
