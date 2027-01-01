import { noteFromContent, VaultTree } from '@askesis/vault-domain';
import type { FrontmatterParser } from '@askesis/vault-domain';
import { planSession } from '../climb/record-session.js';
import { listRaw } from '../reading/convert-units.js';
import { listReading, planUpsertReading } from './reading-library.js';
import { buildReadingLibraryView } from './reading-library-view.js';

const parse: FrontmatterParser = (content) => {
  const end = content.indexOf('\n---', 4);
  if (!content.startsWith('---\n') || end < 0) return { data: {}, content };
  const data: Record<string, unknown> = {};
  const lines = content.slice(4, end).split('\n');
  let activeListKey: string | null = null;
  for (const line of lines) {
    if (!line.trim()) continue;
    const listItem = line.match(/^\s+-\s+(.*)$/);
    if (listItem && activeListKey) {
      (data[activeListKey] as string[]).push(
        listItem[1].trim().replace(/^"|"$/g, ''),
      );
      continue;
    }
    const m = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (!m) continue;
    const key = m[1];
    const raw = m[2].trim();
    if (raw === '') {
      data[key] = [];
      activeListKey = key;
    } else if (raw === '[]') {
      data[key] = [];
      activeListKey = null;
    } else if (raw === 'true' || raw === 'false') {
      data[key] = raw === 'true';
      activeListKey = null;
    } else if (/^-?\d+$/.test(raw)) {
      data[key] = Number(raw);
      activeListKey = null;
    } else {
      data[key] = raw.replace(/^"|"$/g, '');
      activeListKey = null;
    }
  }
  return { data, content: content.slice(end + 4) };
};

const mkNote = (path: string, content: string) =>
  noteFromContent(path, content, parse);

const mkTree = (files: Record<string, string>) =>
  new VaultTree(
    Object.entries(files).map(([path, text]) => ({
      path,
      kind: 'file' as const,
      text,
    })),
    parse,
  );

describe('reading-library application', () => {
  it('lists reading items with resolved raw_source, skills, concepts, expressions, and filters', () => {
    const rawBook = mkNote(
      '3.Resources/0.Raw/Books/Kleppmann/DDIA/index.md',
      '---\ntitle: "DDIA Raw"\nraw_role: "index"\n---\n# DDIA Raw\n',
    );
    const chapter = mkNote(
      '3.Resources/0.Raw/Books/Kleppmann/DDIA/ch1.md',
      '---\ntitle: "Chapter 1"\nraw_role: "chapter"\n---\n# Chapter 1\n',
    );
    const concept = mkNote(
      '3.Resources/Concepts/Replication.md',
      '---\ntitle: "Replication"\ntype: "concept"\nfrom_notes:\n  - "3.Resources/0.Raw/Books/Kleppmann/DDIA/ch1.md"\n---\n# Replication\n',
    );
    const expression = mkNote(
      '3.Resources/Expressions/Replication Post.md',
      '---\ntitle: "Replication Post"\ntype: "expression"\nexpression_kind: "blog"\nstatus: "published"\n---\n# Replication Post\nSee [[3.Resources/Concepts/Replication.md]]\n',
    );
    const skill = mkNote(
      '2.Areas/Learning/Skills/Distributed Systems.md',
      '---\ntitle: "Distributed Systems"\ntype: "skill"\ntrack: "Backend"\n---\n# Distributed Systems\n',
    );
    const area = mkNote(
      '2.Areas/Engineering/Engineering.md',
      '---\ntitle: "Engineering"\n---\n# Engineering\n',
    );
    const profile = mkNote(
      '2.Areas/Reading/Profile.md',
      '---\ntitle: "Reading Profile"\ntype: "area-profile"\narea: "Reading"\nfocus_horizon: "2026"\npriorities:\n  - "Distributed Systems"\n---\n# Reading Profile\n',
    );
    const growthBook = mkNote(
      '2.Areas/Reading/Library/Designing Data-Intensive Applications.md',
      [
        '---',
        'title: "Designing Data-Intensive Applications"',
        'type: "reading"',
        'author: "Martin Kleppmann"',
        'track: "growth"',
        'format: "book"',
        'status: "reading"',
        'categories:',
        '  - "Distributed Systems"',
        'target_year: 2026',
        'rating: 5',
        'current_page: 280',
        'total_pages: 560',
        'distill_candidate: true',
        'raw_source: "3.Resources/0.Raw/Books/Kleppmann/DDIA/index.md"',
        'skills:',
        '  - "2.Areas/Learning/Skills/Distributed Systems.md"',
        'areas:',
        '  - "2.Areas/Engineering/Engineering.md"',
        '---',
        '# Designing Data-Intensive Applications',
        '',
        'Clear mental models for reliability and replication.',
      ].join('\n'),
    );
    const funComic = mkNote(
      '2.Areas/Reading/Library/Saga Vol 1.md',
      [
        '---',
        'title: "Saga Vol 1"',
        'type: "reading"',
        'author: "Brian K. Vaughan"',
        'track: "fun"',
        'format: "comic"',
        'status: "read"',
        'categories:',
        '  - "Sci-Fi"',
        'finished_year: 2025',
        'rating: 4',
        'distill_candidate: false',
        '---',
        '# Saga Vol 1',
        '',
        'Great worldbuilding.',
      ].join('\n'),
    );

    const notes = [
      rawBook,
      chapter,
      concept,
      expression,
      skill,
      area,
      profile,
      growthBook,
      funComic,
    ];

    const all = listReading(notes, []);
    expect(all).toHaveLength(2);
    const ddia = all.find((i) => i.title.includes('Data-Intensive'))!;
    expect(ddia.progressPercent).toBe(50);
    expect(ddia.distillCandidate).toBe(true);
    expect(ddia.rawSource).toEqual({
      path: rawBook.path,
      title: 'DDIA Raw',
    });
    expect(ddia.linkedSkills).toHaveLength(1);
    expect(ddia.linkedSkills[0].path).toBe(skill.path);
    expect(ddia.linkedAreas).toEqual([
      { path: area.path, title: 'Engineering' },
    ]);
    expect(ddia.concepts).toHaveLength(1);
    expect(ddia.concepts[0].path).toBe(concept.path);
    expect(ddia.expressions).toHaveLength(1);
    expect(ddia.expressions[0].path).toBe(expression.path);
    expect(ddia.takeaways).toBe(
      'Clear mental models for reliability and replication.',
    );
    expect(ddia.inGraph).toBe(false);

    expect(listReading(notes, [], { track: 'fun' })).toHaveLength(1);
    expect(listReading(notes, [], { format: 'comic' })).toHaveLength(1);
    expect(listReading(notes, [], { year: 2026 })).toHaveLength(1);
    expect(listReading(notes, [], { category: 'sci-fi' })).toHaveLength(1);
    expect(listReading(notes, [], { distill_candidate: true })).toHaveLength(1);

    const view = buildReadingLibraryView(
      notes,
      [],
      new Date('2026-12-31T12:00:00Z'),
    );
    expect(view.profile?.area).toBe('Reading');
    expect(view.items).toHaveLength(2);
  });

  it('plans preview-then-confirm upsert with validation', () => {
    const skill = mkNote(
      '2.Areas/Learning/Skills/TypeScript.md',
      '---\ntitle: "TypeScript"\ntype: "skill"\n---\n# TypeScript\n',
    );
    const tree = mkTree({ [skill.path]: skill.body });

    const invalid = planUpsertReading(
      tree,
      [skill],
      {
        title: 'Bad Item',
        rating: 9,
        current_page: 200,
        total_pages: 100,
        skills: ['Missing Skill'],
      },
      '2026-12-31',
    );
    expect(invalid.path).toBeNull();
    expect(invalid.errors.length).toBeGreaterThanOrEqual(3);

    const valid = planUpsertReading(
      tree,
      [skill],
      {
        title: 'Effective TypeScript',
        author: 'Dan Vanderkam',
        track: 'growth',
        format: 'book',
        status: 'planned',
        categories: ['TypeScript'],
        target_year: 2026,
        skills: ['2.Areas/Learning/Skills/TypeScript.md'],
        distill_candidate: true,
        body: 'Sharpen type-level thinking.',
      },
      '2026-12-31',
    );
    expect(valid.errors).toEqual([]);
    expect(valid.path).toBe('2.Areas/Reading/Library/Effective TypeScript.md');
    expect(valid.created).toEqual([
      '2.Areas/Reading/Library/Effective TypeScript.md',
    ]);
    expect(valid.edits.length).toBeGreaterThan(0);
  });

  it('excludes reading items from recordSession and listRaw', () => {
    const readingInRaw = mkNote(
      '3.Resources/0.Raw/Books/Some Book.md',
      '---\ntitle: "Some Book"\ntype: "reading"\ntrack: "fun"\n---\n# Some Book\n',
    );
    const tree = mkTree({
      [readingInRaw.path]:
        '---\ntitle: "Some Book"\ntype: "reading"\ntrack: "fun"\n---\n# Some Book\n',
    });

    expect(listRaw(tree, [readingInRaw])).toEqual([]);

    const sessionPlan = planSession(
      {
        tier: 1,
        kind: 'spar',
        items: [{ note: readingInRaw.path, verdict: 'pass' }],
      },
      {
        tree,
        notes: [readingInRaw],
        sessions: [],
        now: new Date('2026-12-31T12:00:00Z'),
        newSessionId: () => '2026-12-31-01',
        newCoachId: () => 'c1',
        exists: (rel) => tree.exists(rel),
      },
    );
    expect(sessionPlan.errors).toEqual([
      `items[0]: ${readingInRaw.path} is a reading item note; reading items are not sparred`,
    ]);
  });
});
