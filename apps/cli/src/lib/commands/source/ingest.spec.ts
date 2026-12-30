import {
  Ingesting,
  type ConvertSourceInput,
  type ConvertSourceResult,
  type Library,
  type RawSource,
} from '@askesis/application';
import type { Coach } from '../../composition.js';
import type { Terminal } from '../../terminal/index.js';
import { ingest } from './ingest.js';

function fakeTerm(answers: (string | null)[]): {
  term: Terminal;
  out: string[];
} {
  let index = 0;
  const out: string[] = [];
  return {
    out,
    term: {
      print(text = '') {
        out.push(text);
      },
      async ask(prompt: string) {
        out.push(prompt);
        return index < answers.length ? answers[index++]! : null;
      },
    },
  };
}

function makeCoach(rawSources: RawSource[]): {
  coach: Coach;
  conversions: { input: ConvertSourceInput; execute: boolean }[];
} {
  const conversions: { input: ConvertSourceInput; execute: boolean }[] = [];
  const library = {
    async listRaw(): Promise<RawSource[]> {
      return rawSources;
    },
    async convertRaw(
      input: ConvertSourceInput,
      execute: boolean,
    ): Promise<ConvertSourceResult> {
      conversions.push({ input, execute });
      const base = input.path.replace(/\.[^.]+$/, '');
      return {
        source: input.path,
        move: null,
        to: `${base}/text.md`,
        chapters: [
          {
            path: `${base}/chapters/01 Intro.md`,
            title: 'Chapter 1: Intro',
            pages: '1-5',
            chars: 4200,
          },
        ],
        assets: [],
        skipped: [],
        byPages: false,
        collisions: [],
        errors: [],
        pages: 5,
        chars: 4200,
        executed: execute,
      };
    },
  } as unknown as Library;
  const coach = {
    ingesting: () => new Ingesting({ library }),
  } as unknown as Coach;
  return { coach, conversions };
}

describe('coach source ingest', () => {
  it('US-01: lists unconverted raw books, previews, confirms, and writes chapters', async () => {
    const { coach, conversions } = makeCoach([
      {
        path: '3.Resources/0.Raw/Books/Deep Work.epub',
        kind: 'Books',
        author: 'Cal Newport',
        work: 'Deep Work',
        note: null,
        convertible: true,
      },
    ]);
    const { term, out } = fakeTerm(['1', 'y']);

    await ingest(coach, term, []);

    expect(conversions).toEqual([
      {
        input: { path: '3.Resources/0.Raw/Books/Deep Work.epub' },
        execute: false,
      },
      {
        input: { path: '3.Resources/0.Raw/Books/Deep Work.epub' },
        execute: true,
      },
    ]);
    const text = out.join('\n');
    expect(text).toContain('Ingest: 3.Resources/0.Raw/Books/Deep Work.epub');
    expect(text).toContain('Converted 1 chapter(s)');
    expect(text).toContain('askesis vault view');
  });

  it('aborts without executing when the user declines confirmation', async () => {
    const { coach, conversions } = makeCoach([
      {
        path: '3.Resources/0.Raw/Books/Book.pdf',
        kind: 'Books',
        author: null,
        work: 'Book',
        note: null,
        convertible: true,
      },
    ]);
    const { term, out } = fakeTerm(['n']);

    await ingest(coach, term, ['Book.pdf']);

    expect(conversions).toHaveLength(1);
    expect(conversions[0]?.execute).toBe(false);
    expect(out.join('\n')).toContain('Nothing was written.');
  });

  it('reports when no unconverted raw books exist', async () => {
    const { coach, conversions } = makeCoach([]);
    const { term, out } = fakeTerm([]);

    await ingest(coach, term, []);

    expect(conversions).toHaveLength(0);
    expect(out.join('\n')).toContain('No unconverted PDF or EPUB files found');
  });

  it('forwards --author, --title, and --max-chars options to preview and execute', async () => {
    const { coach, conversions } = makeCoach([
      {
        path: '3.Resources/0.Raw/Books/Book.pdf',
        kind: 'Books',
        author: null,
        work: 'Book',
        note: null,
        convertible: true,
      },
    ]);
    const { term } = fakeTerm(['y']);

    await ingest(coach, term, ['Book.pdf'], {
      author: 'Jane Doe',
      title: 'Custom Title',
      maxChars: 15000,
    });

    expect(conversions).toEqual([
      {
        input: {
          path: '3.Resources/0.Raw/Books/Book.pdf',
          author: 'Jane Doe',
          title: 'Custom Title',
          maxChars: 15000,
        },
        execute: false,
      },
      {
        input: {
          path: '3.Resources/0.Raw/Books/Book.pdf',
          author: 'Jane Doe',
          title: 'Custom Title',
          maxChars: 15000,
        },
        execute: true,
      },
    ]);
  });

  it('prompts for author when metadata is missing and retries preview', async () => {
    const conversions: { input: ConvertSourceInput; execute: boolean }[] = [];
    const library = {
      async listRaw(): Promise<RawSource[]> {
        return [
          {
            path: '3.Resources/0.Raw/Books/Scan.pdf',
            kind: 'Books',
            author: null,
            work: 'Scan',
            note: null,
            convertible: true,
          },
        ];
      },
      async convertRaw(
        input: ConvertSourceInput,
        execute: boolean,
      ): Promise<ConvertSourceResult> {
        conversions.push({ input, execute });
        if (!input.author) {
          return {
            source: input.path,
            move: null,
            to: null,
            chapters: [],
            assets: [],
            skipped: [],
            byPages: false,
            collisions: [],
            errors: [
              '3.Resources/0.Raw/Books/Scan.pdf names no author in its metadata; pass author',
            ],
            pages: 5,
            chars: 4200,
            executed: false,
          };
        }
        return {
          source: input.path,
          move: null,
          to: '3.Resources/0.Raw/Books/Jane Doe/Scan/text.md',
          chapters: [
            {
              path: '3.Resources/0.Raw/Books/Jane Doe/Scan/chapters/01 Intro.md',
              title: 'Intro',
              pages: '1-5',
              chars: 4200,
            },
          ],
          assets: [],
          skipped: [],
          byPages: false,
          collisions: [],
          errors: [],
          pages: 5,
          chars: 4200,
          executed: execute,
        };
      },
    } as unknown as Library;
    const coach = {
      ingesting: () => new Ingesting({ library }),
    } as unknown as Coach;
    const { term } = fakeTerm(['Jane Doe', 'y']);

    await ingest(coach, term, ['Scan.pdf']);

    expect(conversions).toEqual([
      { input: { path: '3.Resources/0.Raw/Books/Scan.pdf' }, execute: false },
      {
        input: { path: '3.Resources/0.Raw/Books/Scan.pdf', author: 'Jane Doe' },
        execute: false,
      },
      {
        input: { path: '3.Resources/0.Raw/Books/Scan.pdf', author: 'Jane Doe' },
        execute: true,
      },
    ]);
  });
});
