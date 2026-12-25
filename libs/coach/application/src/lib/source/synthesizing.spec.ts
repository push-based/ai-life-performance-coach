import { DomainError, WHY_IT_MATTERS, sparringRules } from '@ai-coach/domain';
import type { BookProgress } from '../ports/library.js';
import {
  InMemoryLibrary,
  InMemoryVault,
  ScriptedSynthesisPartner,
  unusable,
} from '../../testing/index.js';
import { NotFoundError, VaultRefusedError } from '../shared/errors.js';
import { Synthesizing } from './synthesizing.js';

const FOLDER = '3.Resources/0.Raw/Books/Tiago Forte/Building a Second Brain';
const CH5 = `${FOLDER}/chapters/05 Distill.md`;
const CH6 = `${FOLDER}/chapters/06 Express.md`;
const CH7 = `${FOLDER}/chapters/07 Untouched.md`;
const READING = '0.Inbox/Second Brain reading.md';

const BOOK: BookProgress = {
  index: `${FOLDER}/text.md`,
  folder: FOLDER,
  title: 'Building a Second Brain',
  author: 'Tiago Forte',
  stage: 'distilling',
  notes: [READING],
  chapters: [
    { path: CH5, title: 'Distill', summary: true, state: 'complete' },
    { path: CH6, title: 'Express', summary: false, state: 'in_progress' },
    { path: CH7, title: 'Untouched', summary: false, state: 'untouched' },
  ],
};

function setup() {
  const vault = new InMemoryVault();
  vault.put(
    CH5,
    [
      '> [!summary]',
      '> Layers make a note quick to grasp later.',
      '',
      '## Page 98',
      'Notes need **discoverability for the future of every note** above all.',
      'Then ==highlight the best of what is bolded== on a later pass.',
    ].join('\n'),
    { rawRole: 'chapter' },
  );
  vault.put(
    CH6,
    '## Page 120\nShare **intermediate packets** with others early.',
    { rawRole: 'chapter' },
  );
  vault.put(CH7, '## Page 140\n**Never read.**', { rawRole: 'chapter' });
  vault.put(READING, 'Express means   sharing small pieces\nearly.');
  const library = new InMemoryLibrary(
    vault,
    [BOOK],
    [
      {
        note: CH6,
        title: 'Express',
        page: 120,
        snippet: '… Share intermediate packets with others early. Then …',
      },
    ],
  );
  const partner = new ScriptedSynthesisPartner();
  const synthesizing = new Synthesizing({
    notes: vault,
    library,
    partner,
    rules: sparringRules(),
  });
  return { vault, library, partner, synthesizing };
}

describe('Synthesizing', () => {
  it('finds a book by folder, index or title and names the known books otherwise', async () => {
    const { synthesizing } = setup();
    await expect(synthesizing.book(`${FOLDER}/`)).resolves.toBe(BOOK);
    await expect(synthesizing.book('building a second brain')).resolves.toBe(
      BOOK,
    );
    await expect(synthesizing.book('Atomic Habits')).rejects.toThrow(
      new NotFoundError(
        'No converted book matches "Atomic Habits"; known books: Building a Second Brain',
      ),
    );
  });

  it('gathers marks from touched chapters and the reading notes, numbered', async () => {
    const { synthesizing } = setup();
    const material = await synthesizing.gather(BOOK);
    expect(material.map((m) => [m.id, m.kind, m.text, m.page])).toEqual([
      [1, 'summary', 'Layers make a note quick to grasp later.', null],
      [2, 'highlight', 'highlight the best of what is bolded', 98],
      [3, 'bold', 'discoverability for the future of every note', 98],
      [4, 'bold', 'intermediate packets', 120],
      [5, 'note', 'Express means sharing small pieces early.', null],
    ]);
    expect(material[4]!.note).toBe(READING);
  });

  it('keeps proposed ideas that point at known material and falls back to chapters', async () => {
    const { synthesizing, partner } = setup();
    const material = await synthesizing.gather(BOOK);
    partner.ideas = [
      { title: ' Layers ', items: [2, 3, 3, 99] },
      { title: 'Nothing real', items: [42] },
      { title: '', items: [1] },
    ];
    const ideas = await synthesizing.ideas(material);
    expect(ideas.map((i) => [i.title, i.items.map((m) => m.id)])).toEqual([
      ['Layers', [2, 3]],
    ]);

    partner.ideas = unusable();
    const fallback = await synthesizing.ideas(material);
    expect(fallback.map((i) => [i.title, i.items.map((m) => m.id)])).toEqual([
      ['Distill', [1, 2, 3]],
      ['Express', [4]],
      ['Second Brain reading', [5]],
    ]);
  });

  it('asks at most two gap questions and always why the idea matters, and drafts at most six assertions', async () => {
    const { synthesizing, partner } = setup();
    const idea = (
      await synthesizing.ideas(await synthesizing.gather(BOOK))
    )[0]!;
    partner.questions = ['Why bold first?', ' ', 'What then?', 'And then?'];
    await expect(synthesizing.questions(idea, 'My summary.')).resolves.toEqual([
      'Why bold first?',
      'What then?',
      WHY_IT_MATTERS,
    ]);
    partner.questions = unusable();
    await expect(synthesizing.questions(idea, 'My summary.')).resolves.toEqual([
      WHY_IT_MATTERS,
    ]);

    partner.assertions = Array.from({ length: 8 }, (_, i) => `Claim ${i}.`);
    const answers = [{ question: 'Why bold first?', answer: 'To skim.' }];
    await expect(
      synthesizing.assertions(idea, 'My summary.', answers),
    ).resolves.toHaveLength(6);
    expect(partner.seen.at(-1)).toEqual({ summary: 'My summary.', answers });

    partner.buzzwords = ['layers', 'layers', ' distill ', ''];
    await expect(synthesizing.buzzwords(idea)).resolves.toEqual([
      'layers',
      'distill',
    ]);
  });

  it('quotes marked passages, and searches the book for an idea that only has notes', async () => {
    const { synthesizing, library } = setup();
    const material = await synthesizing.gather(BOOK);
    await expect(
      synthesizing.passages(
        { title: 'Layers', items: material.slice(0, 3) },
        BOOK,
      ),
    ).resolves.toEqual([
      { note: CH5, quote: 'highlight the best of what is bolded', pages: '98' },
      {
        note: CH5,
        quote: 'discoverability for the future of every note',
        pages: '98',
      },
    ]);

    await expect(
      synthesizing.passages({ title: 'Express', items: [material[4]!] }, BOOK),
    ).resolves.toEqual([
      {
        note: CH6,
        quote: 'Share intermediate packets with others early.',
        pages: '120',
      },
    ]);
    expect(library.searches).toEqual([
      { query: 'Express means sharing small pieces early.', within: FOLDER },
    ]);
  });

  it('previews without writing, then creates the concept', async () => {
    const { synthesizing, library, vault } = setup();
    const draft = {
      title: 'Progressive Summarization',
      summary: 'Layers make a note quick to grasp later.',
      assertions: ['Each layer is smaller than the one before.'],
      buzzwords: [],
      passages: [
        {
          note: CH5,
          quote: 'highlight the best of what is bolded',
          pages: '98',
        },
      ],
      fromNotes: [READING],
    };
    const preview = await synthesizing.preview(draft);
    expect(preview).toMatchObject({
      path: '3.Resources/Concepts/Progressive Summarization.md',
      executed: false,
    });
    expect(preview.passages[0]).toMatchObject({ found: true });
    expect(library.created).toEqual([]);

    await expect(synthesizing.create(draft)).resolves.toMatchObject({
      executed: true,
    });
    expect(
      vault.notes.get('3.Resources/Concepts/Progressive Summarization.md')
        ?.concept?.assertions,
    ).toEqual(['Each layer is smaller than the one before.']);
  });

  it('refuses an invalid draft before calling the vault, and passes on a vault refusal', async () => {
    const { synthesizing, library } = setup();
    const draft = {
      title: 'X',
      summary: 'S.',
      assertions: [],
      buzzwords: [],
      passages: [{ note: CH5, quote: 'not in the chapter at all' }],
      fromNotes: [],
    };
    await expect(synthesizing.preview(draft)).rejects.toThrow(DomainError);
    await expect(
      synthesizing.preview({ ...draft, assertions: ['A claim.'] }),
    ).rejects.toThrow(VaultRefusedError);
    expect(library.created).toEqual([]);
  });

  it('turns a chapter read with coach read into the same quotes as one marked in Obsidian', async () => {
    const { vault, synthesizing } = setup();
    const chapter = `${FOLDER}/chapters/08 Read.md`;
    const notes = '3.Resources/Reading notes/Building a Second Brain/Read.md';
    vault.put(
      chapter,
      [
        '> [!summary]',
        '> Read slowly and keep little.',
        '',
        '## Page 150',
        'A design system starts from named values for colour, spacing and type, and grows from there.',
      ].join('\n'),
      { rawRole: 'chapter' },
    );
    vault.put(
      notes,
      [
        '# Reading notes: Read',
        '',
        `From [[${chapter.replace(/\.md$/, '')}|Building a Second Brain, Read]].`,
        '',
        '## Page 150',
        `- 2026-11-09 · one source of truth for every layer — [[${chapter.replace(/\.md$/, '')}#Page 150|p. 150]]`,
        `- 2026-11-09 · “named values for colour, spacing and type” (quote) — [[${chapter.replace(/\.md$/, '')}#Page 150|p. 150]]`,
        `- 2026-11-09 · “a quote that is nowhere in the book at all” (quote) — [[${chapter.replace(/\.md$/, '')}#Page 150|p. 150]]`,
      ].join('\n'),
    );
    const book: BookProgress = {
      ...BOOK,
      notes: [notes],
      chapters: [
        { path: chapter, title: 'Read', summary: true, state: 'complete' },
      ],
    };
    const material = await synthesizing.gather(book);
    expect(material.map((m) => [m.kind, m.text, m.note, m.page])).toEqual([
      ['summary', 'Read slowly and keep little.', chapter, null],
      ['note', 'one source of truth for every layer', notes, 150],
      ['highlight', 'named values for colour, spacing and type', chapter, 150],
      ['note', 'a quote that is nowhere in the book at all', notes, 150],
    ]);
    const passages = await synthesizing.passages(
      { title: 'Tokens', items: material },
      book,
    );
    expect(passages).toEqual([
      {
        note: chapter,
        quote: 'named values for colour, spacing and type',
        pages: '150',
      },
    ]);
    const check = await synthesizing.preview(
      synthesizing.draft({
        title: 'Tokens',
        summary: 'Named values are the base layer.',
        assertions: ['Every layer takes its values from tokens.'],
        buzzwords: [],
        passages,
        fromNotes: [notes],
      }),
    );
    expect(check.passages.every((p) => p.found)).toBe(true);
  });

  it('finds the chapter of a quote kept in a paper reading note', async () => {
    const { vault, synthesizing } = setup();
    vault.put(
      READING,
      [
        '- "Share intermediate packets with others early."',
        '- my own take on **packets**',
      ].join('\n'),
    );
    const material = await synthesizing.gather(BOOK);
    expect(
      material.slice(4).map((m) => [m.kind, m.text, m.note, m.page]),
    ).toEqual([
      ['highlight', 'Share intermediate packets with others early.', CH6, 120],
      ['note', 'packets', READING, null],
      ['note', 'my own take on packets', READING, null],
    ]);
  });

  it('scopes gatherReport to one chapter and throws NotFoundError on unknown chapter', async () => {
    const { synthesizing } = setup();
    const report = await synthesizing.gatherReport(BOOK, 'Express');
    expect(report.items.map((m) => [m.kind, m.note])).toEqual([['bold', CH6]]);
    await expect(
      synthesizing.gatherReport(BOOK, 'Nonexistent'),
    ).rejects.toThrow(NotFoundError);
  });

  it('filters already-quoted passages and surfaces skippedMarks in gatherReport', async () => {
    const { vault, library, synthesizing } = setup();
    const conceptPath = '3.Resources/Concepts/Discoverability.md';
    vault.put(conceptPath, 'Summary.', {
      rawRole: null,
      concept: {
        assertions: ['Notes must be discoverable.'],
        buzzwords: ['discoverability'],
        passages: [
          {
            note: CH5,
            quote:
              'Notes need discoverability for the future of every note above all.',
            pages: '98',
            found: true,
          },
        ],
        problems: [],
      },
    });
    library.skippedMarks.push({
      note: CH5,
      chapter: 'Distill',
      page: 98,
      quote: 'Too short.',
      reason: 'the quote is shorter than 12 characters',
    });
    const bookWithConcepts: BookProgress = {
      ...BOOK,
      concepts: [conceptPath],
    };
    const report = await synthesizing.gatherReport(bookWithConcepts, 'Distill');
    expect(report.alreadyQuoted).toBe(1);
    expect(report.skippedMarks).toHaveLength(1);
    expect(report.items.map((m) => m.text)).not.toContain(
      'discoverability for the future of every note',
    );
  });

  it('previews and executes extend_concept with versions', async () => {
    const { library, synthesizing } = setup();
    const input = {
      note: '3.Resources/Concepts/Layers.md',
      passages: [
        {
          note: CH6,
          quote: 'Share intermediate packets with others early.',
          pages: '120',
        },
      ],
      coreAssertions: ['Share small reusable units early.'],
    };
    const preview = await synthesizing.previewExtend(input);
    expect(preview.executed).toBe(false);
    const done = await synthesizing.extend(input, preview.versions);
    expect(done.executed).toBe(true);
    expect(library.extended).toHaveLength(2);
  });
});
