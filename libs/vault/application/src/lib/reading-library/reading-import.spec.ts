import {
  type FrontmatterParser,
  noteFromContent,
  VaultTree,
} from '@askesis/vault-domain';
import { planImportReading } from './reading-import.js';

const parse: FrontmatterParser = (content) => {
  const end = content.indexOf('\n---', 4);
  if (!content.startsWith('---\n') || end < 0) return { data: {}, content };
  const data: Record<string, unknown> = {};
  const lines = content.slice(4, end).split('\n');
  for (const line of lines) {
    const m = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (!m) continue;
    const raw = m[2].trim();
    if (raw === 'true' || raw === 'false') data[m[1]] = raw === 'true';
    else if (/^-?\d+$/.test(raw)) data[m[1]] = Number(raw);
    else if (raw !== '' && raw !== '[]') data[m[1]] = raw.replace(/^"|"$/g, '');
  }
  return { data, content: content.slice(end + 4) };
};

const mkTree = (files: Record<string, string>) =>
  new VaultTree(
    Object.entries(files).map(([path, text]) => ({
      path,
      kind: 'file' as const,
      text,
    })),
    parse,
  );

describe('planImportReading', () => {
  it('deduplicates against existing vault reading notes, intra-batch duplicates, and path collisions', () => {
    const existingPath = '2.Areas/Reading/Library/Dune.md';
    const existingContent = [
      '---',
      'title: "Dune"',
      'type: "reading"',
      'author: "Frank Herbert"',
      'track: "fun"',
      'format: "book"',
      'status: "read"',
      '---',
      '# Dune',
    ].join('\n');
    const collidingPath = '2.Areas/Reading/Library/Solaris.md';
    const collidingContent = '---\ntitle: "Solaris"\n---\n# Solaris\n';

    const files = {
      [existingPath]: existingContent,
      [collidingPath]: collidingContent,
    };
    const tree = mkTree(files);
    const notes = Object.entries(files).map(([p, c]) =>
      noteFromContent(p, c, parse),
    );

    const plan = planImportReading(
      tree,
      notes,
      {
        format: 'json',
        records: [
          {
            title: 'Dune!',
            author: 'Frank Herbert',
            shelf: 'Przeczytane',
            rating: 10,
            ratingScale: 10,
          },
          {
            title: 'Solaris',
            author: 'Stanisław Lem',
            shelf: 'Przeczytane',
          },
          {
            title: 'Refactoring',
            author: 'Martin Fowler',
            shelf: 'Teraz czytam',
            categories: ['software'],
          },
          {
            title: 'refactoring',
            author: 'Martin Fowler',
            shelf: 'Chcę przeczytać',
          },
        ],
      },
      '2026-06-01',
    );

    expect(plan.errors).toEqual([]);
    expect(plan.toCreate).toHaveLength(1);
    expect(plan.toCreate[0]).toMatchObject({
      path: '2.Areas/Reading/Library/Refactoring.md',
      title: 'Refactoring',
      track: 'growth',
      status: 'reading',
    });
    expect(plan.skippedDuplicates).toEqual([
      {
        title: 'Dune!',
        author: 'Frank Herbert',
        reason: 'existing',
        existingPath,
      },
      {
        title: 'Solaris',
        author: 'Stanisław Lem',
        reason: 'path-collision',
        existingPath: collidingPath,
      },
      {
        title: 'refactoring',
        author: 'Martin Fowler',
        reason: 'duplicate-in-batch',
      },
    ]);
    expect(plan.created).toEqual(['2.Areas/Reading/Library/Refactoring.md']);
  });

  it('imports Goodreads CSV and Markdown reading lists', () => {
    const tree = mkTree({});
    const csvPlan = planImportReading(
      tree,
      [],
      {
        format: 'goodreads-csv',
        content: [
          'Title,Author,My Rating,Number of Pages,Date Read,Bookshelves,Exclusive Shelf',
          'Clean Code,Robert C. Martin,4,464,2024/05/10,"software, programming",read',
        ].join('\n'),
      },
      '2026-06-01',
    );

    expect(csvPlan.errors).toEqual([]);
    expect(csvPlan.toCreate).toHaveLength(1);
    expect(csvPlan.writes['2.Areas/Reading/Library/Clean Code.md']).toContain(
      'finished_year: 2024',
    );

    const mdPlan = planImportReading(
      tree,
      [],
      {
        format: 'markdown',
        content: '- [x] Foundation — Isaac Asimov (2025) 5/5 [sci-fi]',
      },
      '2026-06-01',
    );
    expect(mdPlan.errors).toEqual([]);
    expect(mdPlan.toCreate).toHaveLength(1);
    expect(mdPlan.toCreate[0].track).toBe('fun');
  });

  it('reports validation errors for bad format or invalid JSON', () => {
    const tree = mkTree({});
    const badJson = planImportReading(
      tree,
      [],
      { format: 'json', content: '{not-json' },
      '2026-06-01',
    );
    expect(badJson.errors.length).toBeGreaterThan(0);
  });
});
