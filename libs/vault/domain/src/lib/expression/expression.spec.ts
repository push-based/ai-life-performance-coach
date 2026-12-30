import { noteFromContent, type VaultNote } from '../note/note.js';
import {
  EXPRESSION_KINDS,
  EXPRESSION_STATUSES,
  expressionOf,
  expressionSourcesOf,
  isExpressionKind,
  isExpressionStatus,
  renderExpression,
} from './expression.js';

function makeNote(
  path: string,
  frontmatter: Record<string, unknown>,
  body = '',
): VaultNote {
  const content = Object.keys(frontmatter).length
    ? `---\nplaceholder: true\n---\n${body}`
    : body;
  return noteFromContent(path, content, () => ({
    data: frontmatter,
    content: body,
  }));
}

describe('expression domain model', () => {
  it('validates expression kinds and statuses against closed enums', () => {
    for (const kind of EXPRESSION_KINDS) {
      expect(isExpressionKind(kind)).toBe(true);
    }
    expect(isExpressionKind('podcast')).toBe(false);
    expect(isExpressionKind(null)).toBe(false);

    for (const status of EXPRESSION_STATUSES) {
      expect(isExpressionStatus(status)).toBe(true);
    }
    expect(isExpressionStatus('archived')).toBe(false);
    expect(isExpressionStatus(undefined)).toBe(false);
  });

  it('parses expression frontmatter fields and reports schema problems', () => {
    const valid = makeNote('2.Areas/Writing/My Post.md', {
      type: 'expression',
      expression_kind: 'blog',
      status: 'published',
      url: 'https://example.com/post',
      repo_path: 'docs/blog/2026-01-01-post.md',
      published_on: '2026-01-01',
      from_concepts: ['3.Resources/Concepts/Spacing.md'],
      from_notes: ['3.Resources/0.Raw/Make It Stick/01-Ch1.md'],
    });
    const parsed = expressionOf(valid);
    expect(parsed).toEqual({
      fields: {
        kind: 'blog',
        status: 'published',
        url: 'https://example.com/post',
        repoPath: 'docs/blog/2026-01-01-post.md',
        publishedOn: '2026-01-01',
        fromConcepts: ['3.Resources/Concepts/Spacing.md'],
        fromNotes: ['3.Resources/0.Raw/Make It Stick/01-Ch1.md'],
      },
      problems: [],
    });

    const invalid = makeNote('2.Areas/Writing/Bad.md', {
      type: 'expression',
      expression_kind: 'video',
      status: 'unknown',
      from_concepts: 'not-a-list',
    });
    const badParsed = expressionOf(invalid);
    expect(badParsed?.fields.kind).toBeNull();
    expect(badParsed?.fields.status).toBe('draft');
    expect(badParsed?.problems.length).toBeGreaterThanOrEqual(3);

    const regular = makeNote('2.Areas/Writing/Plain.md', { type: 'concept' });
    expect(expressionOf(regular)).toBeNull();
  });

  it('classifies expression notes without colliding with raw, rawRole, or concept flags', () => {
    const underRaw = makeNote('3.Resources/0.Raw/Accidental.md', {
      title: 'Accidental Expression',
      type: 'expression',
      expression_kind: 'article',
      status: 'draft',
      raw_role: 'chapter',
      url: 'https://example.com/article',
      repo_path: 'docs/blog/article.md',
      published_on: '2026-02-01',
    });
    expect(underRaw.expression).toBe(true);
    expect(underRaw.expressionKind).toBe('article');
    expect(underRaw.expressionStatus).toBe('draft');
    expect(underRaw.expressionUrl).toBe('https://example.com/article');
    expect(underRaw.repoPath).toBe('docs/blog/article.md');
    expect(underRaw.publishedOn).toBe('2026-02-01');
    expect(underRaw.raw).toBe(false);
    expect(underRaw.rawRole).toBeNull();
    expect(underRaw.concept).toBe(false);
  });

  it('renders expression markdown with frontmatter and source links', () => {
    const concept = makeNote('3.Resources/Concepts/Retrieval.md', {
      title: 'Retrieval Practice',
      type: 'concept',
    });
    const raw = makeNote('3.Resources/0.Raw/Book/01.md', {
      title: 'Chapter 1',
      raw_role: 'chapter',
    });
    const rendered = renderExpression(
      {
        title: 'Why Retrieval Works',
        expression_kind: 'blog',
        status: 'published',
        from_concepts: [concept.path],
        from_notes: [raw.path],
        url: 'https://example.com/retrieval',
        repo_path: 'docs/blog/2026-03-01-retrieval.md',
        published_on: '2026-03-01',
        body: 'Main thesis.',
      },
      '2026-03-01',
      [concept, raw],
    );
    expect(rendered).toContain('type: "expression"');
    expect(rendered).toContain('expression_kind: "blog"');
    expect(rendered).toContain('status: "published"');
    expect(rendered).toContain('url: "https://example.com/retrieval"');
    expect(rendered).toContain(
      'repo_path: "docs/blog/2026-03-01-retrieval.md"',
    );
    expect(rendered).toContain('published_on: "2026-03-01"');
    expect(rendered).toContain('# Why Retrieval Works');
    expect(rendered).toContain('Main thesis.');
    expect(rendered).toContain(
      '[[3.Resources/Concepts/Retrieval|Retrieval Practice]]',
    );
    expect(rendered).toContain('[[3.Resources/0.Raw/Book/01|Chapter 1]]');
  });

  it('resolves direct concepts, direct raw notes, and 1-hop transitive raw notes without self-links or duplicates', () => {
    const ch1 = makeNote('3.Resources/0.Raw/Book/01.md', {
      title: 'Chapter 1',
      raw_role: 'chapter',
    });
    const ch2 = makeNote('3.Resources/0.Raw/Book/02.md', {
      title: 'Chapter 2',
      raw_role: 'chapter',
    });
    const directRaw = makeNote('3.Resources/0.Raw/Article.md', {
      title: 'Standalone Article',
    });
    const concept = makeNote('3.Resources/Concepts/Spacing.md', {
      title: 'Spacing',
      type: 'concept',
      core_assertions: ['Spacing improves retention'],
      source_passages: [{ quote: 'Long enough quote here', note: ch1.path }],
      from_notes: [ch2.path],
    });
    const expr = makeNote(
      '2.Areas/Writing/Spacing Post.md',
      {
        title: 'Spacing Post',
        type: 'expression',
        expression_kind: 'linkedin',
        status: 'published',
        from_concepts: [concept.path, '2.Areas/Writing/Spacing Post.md'],
        from_notes: [directRaw.path, ch1.path],
      },
      'See [[Spacing]] and [[Article]] and [[Spacing Post]].',
    );

    const sources = expressionSourcesOf(expr, [
      ch1,
      ch2,
      directRaw,
      concept,
      expr,
    ]);
    expect(sources.sourceConcepts).toEqual([concept.path]);
    expect(sources.directSourceRawNotes).toEqual([directRaw.path, ch1.path]);
    expect(sources.sourceRawNotes).toEqual([
      directRaw.path,
      ch1.path,
      ch2.path,
    ]);
  });
});
