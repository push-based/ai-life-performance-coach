import {
  type ExpressionInput,
  type FrontmatterParser,
  VaultTree,
} from '@askesis/vault-domain';
import { planSession } from '../climb/record-session.js';
import type { NoteStore } from '../ports/note-store.js';
import {
  executeExpression,
  listExpressions,
  planExpression,
} from './expression-plan.js';

function makeParser(
  meta: Record<string, Record<string, unknown>>,
): FrontmatterParser {
  return (content) => {
    const match = content.match(/^---\nkey: (.+)\n---\n([\s\S]*)$/);
    if (!match) return { data: {}, content };
    return { data: meta[match[1]] ?? {}, content: match[2] };
  };
}

function makeFixture() {
  const meta: Record<string, Record<string, unknown>> = {
    ch1: { title: 'Chapter 1', raw_role: 'chapter' },
    rawArticle: { title: 'Raw Article' },
    concept: {
      title: 'Spacing',
      type: 'concept',
      core_assertions: ['Spacing improves retention'],
      source_passages: [
        {
          quote: 'Long enough passage quote here',
          note: '3.Resources/0.Raw/Book/01.md',
        },
      ],
    },
    plain: { title: 'Plain Note' },
    exprBlog: {
      title: 'Spacing Blog',
      type: 'expression',
      expression_kind: 'blog',
      status: 'published',
      url: 'https://example.com/spacing',
      published_on: '2026-04-01',
      from_concepts: ['3.Resources/Concepts/Spacing.md'],
      from_notes: [],
    },
    exprLinkedIn: {
      title: 'Quick Take',
      type: 'expression',
      expression_kind: 'linkedin',
      status: 'draft',
      from_concepts: [],
      from_notes: ['3.Resources/0.Raw/Article.md'],
    },
    exprInResources: {
      title: 'Resource Expression',
      type: 'expression',
      expression_kind: 'article',
      status: 'draft',
    },
  };
  const parse = makeParser(meta);
  const tree = new VaultTree(
    [
      { path: '3.Resources', kind: 'dir' },
      { path: '3.Resources/0.Raw', kind: 'dir' },
      { path: '3.Resources/0.Raw/Book', kind: 'dir' },
      {
        path: '3.Resources/0.Raw/Book/01.md',
        kind: 'file',
        text: '---\nkey: ch1\n---\nLong enough passage quote here',
      },
      {
        path: '3.Resources/0.Raw/Article.md',
        kind: 'file',
        text: '---\nkey: rawArticle\n---\nArticle body',
      },
      { path: '3.Resources/Concepts', kind: 'dir' },
      {
        path: '3.Resources/Concepts/Spacing.md',
        kind: 'file',
        text: '---\nkey: concept\n---\nSpacing body',
      },
      {
        path: '3.Resources/Resource Expression.md',
        kind: 'file',
        text: '---\nkey: exprInResources\n---\nOutput body',
      },
      { path: '2.Areas', kind: 'dir' },
      { path: '2.Areas/Writing', kind: 'dir' },
      {
        path: '2.Areas/Writing/Plain.md',
        kind: 'file',
        text: '---\nkey: plain\n---\nPlain body',
      },
      {
        path: '2.Areas/Writing/Spacing Blog.md',
        kind: 'file',
        text: '---\nkey: exprBlog\n---\nBlog body',
      },
      {
        path: '2.Areas/Writing/Quick Take.md',
        kind: 'file',
        text: '---\nkey: exprLinkedIn\n---\nLinkedIn body',
      },
    ],
    parse,
  );
  return { tree, notes: tree.notes() };
}

describe('expression-plan', () => {
  it('lists and filters expressions by kind, status, and direct or transitive source', () => {
    const { notes } = makeFixture();
    expect(listExpressions(notes).map((e) => e.path)).toEqual([
      '2.Areas/Writing/Quick Take.md',
      '2.Areas/Writing/Spacing Blog.md',
      '3.Resources/Resource Expression.md',
    ]);
    expect(
      listExpressions(notes, { expression_kind: 'blog' }).map((e) => e.path),
    ).toEqual(['2.Areas/Writing/Spacing Blog.md']);
    expect(
      listExpressions(notes, { status: 'draft' }).map((e) => e.path),
    ).toEqual([
      '2.Areas/Writing/Quick Take.md',
      '3.Resources/Resource Expression.md',
    ]);
    expect(
      listExpressions(notes, {
        source: '3.Resources/Concepts/Spacing.md',
      }).map((e) => e.path),
    ).toEqual(['2.Areas/Writing/Spacing Blog.md']);
    expect(
      listExpressions(notes, {
        source: '3.Resources/0.Raw/Book/01.md',
      }).map((e) => e.path),
    ).toEqual(['2.Areas/Writing/Spacing Blog.md']);
    expect(
      listExpressions(notes, {
        source: '3.Resources/0.Raw/Article.md',
      }).map((e) => e.path),
    ).toEqual(['2.Areas/Writing/Quick Take.md']);
  });

  it('rejects invalid kinds, statuses, dates, folders, collisions, unresolved links, non-concepts, and self-links', () => {
    const { tree, notes } = makeFixture();
    const bad = planExpression(
      tree,
      notes,
      {
        title: '   ',
        expression_kind: 'podcast' as ExpressionInput['expression_kind'],
        status: 'archived' as ExpressionInput['status'],
        published_on: '2026/01/01',
        folder: '../outside',
        from_concepts: [
          '3.Resources/Concepts/Missing.md',
          '2.Areas/Writing/Plain.md',
        ],
        from_notes: ['3.Resources/0.Raw/Missing.md'],
      },
      '2026-04-02',
    );
    expect(bad.errors.length).toBeGreaterThanOrEqual(7);
    expect(bad.content).toBeNull();

    const collision = planExpression(
      tree,
      notes,
      {
        title: 'Spacing Blog',
        expression_kind: 'blog',
        from_concepts: ['3.Resources/Concepts/Spacing.md'],
      },
      '2026-04-02',
    );
    expect(collision.errors).toEqual([]);
    expect(collision.collisions).toEqual(['2.Areas/Writing/Spacing Blog.md']);

    const selfLink = planExpression(
      tree,
      notes,
      {
        title: 'Self Ref',
        expression_kind: 'x',
        from_notes: ['2.Areas/Writing/Self Ref.md'],
      },
      '2026-04-02',
    );
    expect(selfLink.errors).toContain(
      'from_notes: 2.Areas/Writing/Self Ref.md cannot link to itself',
    );
  });

  it('allows standalone expressions with zero sources and emits a non-blocking warning', () => {
    const { tree, notes } = makeFixture();
    const plan = planExpression(
      tree,
      notes,
      {
        title: 'Standalone Note',
        expression_kind: 'x',
        status: 'draft',
      },
      '2026-04-02',
    );
    expect(plan.errors).toEqual([]);
    expect(plan.collisions).toEqual([]);
    expect(plan.warnings.length).toBe(1);
    expect(plan.path).toBe('2.Areas/Writing/Standalone Note.md');
    expect(plan.content).toContain('type: "expression"');
  });

  it('writes only on valid executeExpression and refuses plans with errors or collisions', async () => {
    const { tree, notes } = makeFixture();
    const writes: { path: string; text: string }[] = [];
    const store = {
      writeText: async (path: string, text: string) => {
        writes.push({ path, text });
      },
    } as unknown as NoteStore;

    const valid = planExpression(
      tree,
      notes,
      {
        title: 'New Post',
        expression_kind: 'blog',
        from_concepts: ['3.Resources/Concepts/Spacing.md'],
      },
      '2026-04-02',
    );
    await executeExpression(store, valid);
    expect(writes).toHaveLength(1);
    expect(writes[0].path).toBe('2.Areas/Writing/New Post.md');

    const invalid = planExpression(
      tree,
      notes,
      {
        title: 'Spacing Blog',
        expression_kind: 'blog',
      },
      '2026-04-02',
    );
    await expect(executeExpression(store, invalid)).rejects.toThrow(/refusing/);
    expect(writes).toHaveLength(1);
  });

  it('rejects sparring an expression note even when placed under 3.Resources', () => {
    const { tree, notes } = makeFixture();
    const plan = planSession(
      {
        tier: 1,
        date: '2026-04-02',
        items: [
          {
            note: '3.Resources/Resource Expression.md',
            challenge: 'Explain it',
            answer: 'An answer',
            verdict: 'pass',
            next_review: '2026-04-09',
          },
        ],
      },
      {
        tree,
        notes,
        sessions: [],
        now: new Date('2026-04-02T12:00:00Z'),
        newSessionId: () => '2026-04-02-01',
        newCoachId: () => 'ask-test1',
        exists: (rel) => tree.exists(rel),
      },
    );
    expect(plan.errors.some((e) => e.includes('expression note'))).toBe(true);
    expect(plan.newIds).toEqual([]);
    expect(plan.record).toBeNull();
  });
});
