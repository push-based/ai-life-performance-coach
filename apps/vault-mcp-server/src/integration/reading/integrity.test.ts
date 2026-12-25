import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { Vault } from '@ai-coach/vault-application';
import { createVault } from '../fixtures.js';

let dir: string;
let vault: Vault;

function put(rel: string, content: string): void {
  const abs = join(dir, rel);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, content);
}

const WORK = '3.Resources/0.Raw/Books/Jane Doe/Notes That Work';
const INDEX = `${WORK}/text.md`;
const CH1 = `${WORK}/chapters/01 Capture.md`;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'vault-integrity-'));
  put(
    INDEX,
    '---\ntitle: "Notes That Work"\nraw_role: "index"\nauthor: "Jane Doe"\n---\n# Notes That Work\n',
  );
  put(
    CH1,
    [
      '---',
      'title: "Chapter 1: Capture"',
      'raw_role: "chapter"',
      'book: "Notes That Work"',
      'pages: "1-2"',
      '---',
      '',
      '# Chapter 1: Capture',
      '',
      '## Page 1',
      '',
      'Keep what resonates with you.',
      '',
    ].join('\n'),
  );
  vault = createVault(dir);
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('reading integrity check', () => {
  it('returns ok: true when all reading, concept, and structure references are valid', async () => {
    const rn = await vault.addReadingNotes(
      { chapter: CH1, page: 1, notes: ['Keep only ideas that resonate.'] },
      true,
    );
    const c1 = await vault.createConcept(
      {
        title: 'Resonance',
        summary: 'Save what resonates.',
        core_assertions: ['Capture only what resonates.'],
        forbidden_buzzwords: ['resonance'],
        passages: [{ note: CH1, quote: 'Keep what resonates with you.' }],
        from_notes: [rn.path!],
      },
      true,
    );
    const c2 = await vault.createConcept(
      {
        title: 'Selectivity',
        summary: 'Leave out noise.',
        core_assertions: ['Filtering reduces noise.'],
        forbidden_buzzwords: ['filter'],
        passages: [],
        from_notes: [rn.path!],
      },
      true,
    );
    const st = await vault.writeStructure(
      {
        book: 'Notes That Work',
        groups: [
          { name: 'Filters', concepts: [c1.path!] },
          { name: 'Habits', concepts: [c2.path!] },
        ],
      },
      true,
    );
    expect(st.executed).toBe(true);

    const report = await vault.readingIntegrity();
    expect(report).toEqual({ ok: true, issues: [] });
  });

  it('detects broken source_passages, from_notes, reading-notes.chapter, structure concepts, and ungrouped book concepts', async () => {
    put(
      '3.Resources/Reading notes/Notes That Work/Broken.md',
      '---\ntype: "reading-notes"\nchapter: "3.Resources/0.Raw/Books/Jane Doe/Notes That Work/chapters/99 Missing.md"\n---\n# Broken\n',
    );
    put(
      '3.Resources/Concepts/Broken Concept.md',
      [
        '---',
        'type: "concept"',
        'core_assertions:',
        '  - "One claim."',
        'source_passages:',
        `  - note: "${CH1}"`,
        '    quote: "Keep what resonates with you."',
        '  - note: "3.Resources/0.Raw/Books/Jane Doe/Notes That Work/chapters/99 Missing.md"',
        '    quote: "Missing chapter quote."',
        'from_notes:',
        '  - "0.Inbox/Deleted note.md"',
        '---',
        '',
        'Summary.',
        '',
      ].join('\n'),
    );
    put(
      '3.Resources/Concepts/Structures/Notes That Work.md',
      [
        '---',
        'type: "structure"',
        'book: "Notes That Work"',
        'date: "2026-10-24"',
        'groups:',
        '  - name: "Group A"',
        '    concepts:',
        '      - "3.Resources/Concepts/Missing Concept.md"',
        'builds_on: []',
        '---',
        '',
        '# Structure: Notes That Work',
        '',
      ].join('\n'),
    );

    const report = await vault.readingIntegrity();
    expect(report.ok).toBe(false);
    expect(report.issues.map((i) => [i.kind, i.path, i.target])).toEqual([
      [
        'broken_structure_concept',
        '3.Resources/Concepts/Structures/Notes That Work.md',
        '3.Resources/Concepts/Missing Concept.md',
      ],
      [
        'broken_reading_notes_chapter',
        '3.Resources/Reading notes/Notes That Work/Broken.md',
        '3.Resources/0.Raw/Books/Jane Doe/Notes That Work/chapters/99 Missing.md',
      ],
      [
        'broken_source_passage',
        '3.Resources/Concepts/Broken Concept.md',
        '3.Resources/0.Raw/Books/Jane Doe/Notes That Work/chapters/99 Missing.md',
      ],
      [
        'broken_from_note',
        '3.Resources/Concepts/Broken Concept.md',
        '0.Inbox/Deleted note.md',
      ],
      [
        'ungrouped_book_concept',
        '3.Resources/Concepts/Broken Concept.md',
        'Notes That Work',
      ],
    ]);
  });
});
