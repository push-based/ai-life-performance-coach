import { describe, it, expect } from 'vitest';
import {
  bucketOfNode,
  entityKindLabelOf,
  fillOfNode,
  kindOfNode,
  nodeMatchesLens,
  planGlyphOf,
  planRadiusOf,
  type GraphNodeLike,
} from './graph.js';

const base = (overrides: Partial<GraphNodeLike> = {}): GraphNodeLike => ({
  bucket: 'resources',
  project: false,
  workstream: false,
  workstreamStatus: null,
  plan: false,
  planLevel: null,
  raw: false,
  rawRole: null,
  concept: false,
  stage: null,
  distill: null,
  ...overrides,
});

describe('graph util', () => {
  it('categorizes buckets and kinds accurately', () => {
    expect(bucketOfNode(base({ bucket: 'projects', project: true }))).toBe(
      'projects',
    );
    expect(bucketOfNode(base({ bucket: 'projects', project: false }))).toBe(
      'project-notes',
    );
    expect(bucketOfNode(base({ bucket: 'projects', workstream: true }))).toBe(
      'workstreams',
    );
    expect(bucketOfNode(base({ bucket: 'archive', workstream: true }))).toBe(
      'archive',
    );
    expect(bucketOfNode(base({ bucket: null, plan: true }))).toBe('plans');
    expect(kindOfNode(base({ concept: true }))).toBe('concept');
    expect(kindOfNode(base({ plan: true }))).toBe('plan');
  });

  it('computes node fill colours for workstream states and plan levels', () => {
    expect(
      fillOfNode(
        base({
          bucket: 'projects',
          workstream: true,
          workstreamStatus: 'finished',
        }),
      ),
    ).toBe('var(--ws-finished)');
    expect(fillOfNode(base({ plan: true, planLevel: 'week' }))).toBe(
      'var(--plan-week)',
    );
  });

  it('returns tiered plan radii, level glyphs, and entity kind labels', () => {
    expect(planRadiusOf('year')).toBe(14);
    expect(planRadiusOf('quarter')).toBe(12);
    expect(planRadiusOf('month')).toBe(10);
    expect(planRadiusOf('week')).toBe(8);
    expect(planRadiusOf('day')).toBe(6);

    expect(planGlyphOf('year')).toBe('Y');
    expect(planGlyphOf('quarter')).toBe('Q');
    expect(planGlyphOf('month')).toBe('M');
    expect(planGlyphOf('week')).toBe('W');
    expect(planGlyphOf('day')).toBe('D');

    expect(entityKindLabelOf(base({ raw: true, rawRole: 'index' }))).toBe(
      'Book',
    );
    expect(entityKindLabelOf(base({ bucket: 'projects', project: true }))).toBe(
      'Project',
    );
    expect(entityKindLabelOf(base({ bucket: 'areas' }))).toBe('Area');
    expect(entityKindLabelOf(base({ bucket: 'areas', habitCount: 2 }))).toBe(
      'Habit area',
    );
    expect(
      entityKindLabelOf(
        base({ bucket: 'projects', workstream: true, habitCount: 3 }),
      ),
    ).toBe('Habit workstream');
    expect(entityKindLabelOf(base({ plan: true, planLevel: 'quarter' }))).toBe(
      'Quarterly plan',
    );
  });

  it('filters nodes accurately for All, Learning, and Execution lenses', () => {
    const book = base({ raw: true, rawRole: 'index' });
    const concept = base({ concept: true });
    const project = base({ bucket: 'projects', project: true });
    const area = base({ bucket: 'areas' });
    const plan = base({ bucket: null, plan: true, planLevel: 'week' });
    const habitNote = base({ bucket: 'inbox', habitCount: 1 });

    expect(nodeMatchesLens(book, 'all')).toBe(true);
    expect(nodeMatchesLens(book, 'learning')).toBe(true);
    expect(nodeMatchesLens(book, 'execution')).toBe(false);

    expect(nodeMatchesLens(concept, 'learning')).toBe(true);
    expect(nodeMatchesLens(concept, 'execution')).toBe(false);

    expect(nodeMatchesLens(project, 'learning')).toBe(false);
    expect(nodeMatchesLens(project, 'execution')).toBe(true);

    expect(nodeMatchesLens(area, 'execution')).toBe(true);
    expect(nodeMatchesLens(plan, 'execution')).toBe(true);
    expect(nodeMatchesLens(habitNote, 'execution')).toBe(true);
    expect(nodeMatchesLens(project, 'learning', true)).toBe(true);
  });

  it('classifies expressions, colors, labels, and expression lens membership', () => {
    const blog = base({
      bucket: 'areas',
      expression: true,
      expressionKind: 'blog',
      expressionStatus: 'published',
    });
    const linkedin = base({
      bucket: 'areas',
      expression: true,
      expressionKind: 'linkedin',
      expressionStatus: 'draft',
    });
    const xPost = base({
      bucket: 'areas',
      expression: true,
      expressionKind: 'x',
    });
    const article = base({
      bucket: 'areas',
      expression: true,
      expressionKind: 'article',
    });
    const presentation = base({
      bucket: 'areas',
      expression: true,
      expressionKind: 'presentation',
    });
    const concept = base({ concept: true });

    expect(kindOfNode(blog)).toBe('expression');
    expect(fillOfNode(blog)).toBe('var(--expression)');
    expect(entityKindLabelOf(blog)).toBe('Blog post');
    expect(entityKindLabelOf(linkedin)).toBe('LinkedIn post');
    expect(entityKindLabelOf(xPost)).toBe('X post');
    expect(entityKindLabelOf(article)).toBe('Article');
    expect(entityKindLabelOf(presentation)).toBe('Presentation');

    expect(nodeMatchesLens(blog, 'all')).toBe(true);
    expect(nodeMatchesLens(blog, 'learning')).toBe(true);
    expect(nodeMatchesLens(blog, 'expression')).toBe(true);
    expect(nodeMatchesLens(blog, 'execution')).toBe(false);

    expect(nodeMatchesLens(concept, 'expression', false, false)).toBe(false);
    expect(nodeMatchesLens(concept, 'expression', false, true)).toBe(true);
  });

  it('classifies slides, presentation project independence, fills, and lens membership', () => {
    const presInProject = base({
      bucket: 'projects',
      project: false,
      expression: true,
      expressionKind: 'presentation',
    });
    const slideIdea = base({
      bucket: 'projects',
      project: false,
      slide: true,
      slideStatus: 'idea',
    });
    const slidePrompted = base({
      bucket: 'areas',
      slide: true,
      slideStatus: 'prompted',
    });
    const slideReady = base({
      bucket: 'areas',
      slide: true,
      slideStatus: 'ready',
    });

    expect(bucketOfNode(presInProject)).toBe('projects');
    expect(bucketOfNode(slideIdea)).toBe('projects');
    expect(kindOfNode(slideIdea)).toBe('expression');
    expect(entityKindLabelOf(slideIdea)).toBe('Slide');

    expect(fillOfNode(slideIdea)).toBe('var(--expression)');
    expect(fillOfNode(slidePrompted)).toBe('var(--bold)');
    expect(fillOfNode(slideReady)).toBe('var(--complete)');

    expect(nodeMatchesLens(slideIdea, 'all')).toBe(true);
    expect(nodeMatchesLens(slideIdea, 'learning')).toBe(true);
    expect(nodeMatchesLens(slideIdea, 'expression')).toBe(true);
    expect(nodeMatchesLens(slideIdea, 'execution')).toBe(false);
  });
});
