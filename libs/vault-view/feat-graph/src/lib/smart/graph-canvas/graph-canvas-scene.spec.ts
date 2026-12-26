import { describe, expect, it } from 'vitest';
import type { GraphNodeDto } from '@ai-coach/vault-view-data-access';
import { buildRenderedNodes } from './graph-canvas-scene.js';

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
    chapterCount: null,
    stage: null,
    readOn: null,
    chaptersComplete: null,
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
});
