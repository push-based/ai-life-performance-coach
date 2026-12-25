import { extractMarks, type ConceptDraft } from '@ai-coach/domain';
import { VaultRefusedError } from '../lib/shared/errors.js';
import type {
  BookProgress,
  ConceptCheck,
  ConvertSourceInput,
  ConvertSourceResult,
  ExtendConceptCheck,
  ExtendConceptInput,
  Library,
  MarkedPassageItem,
  MarkedPassagesCheck,
  PassageHit,
  RawSource,
  GuidelineCheck,
  GuidelineInput,
  ReadingNotesCheck,
  ReadingNotesInput,
  SkippedMarkItem,
  StructureCheck,
  StructureInput,
  SummaryCheck,
} from '../lib/ports/library.js';
import { InMemoryVault } from './vault.js';

export class InMemoryLibrary implements Library {
  readonly created: ConceptDraft[] = [];
  readonly searches: { query: string; within?: string }[] = [];

  constructor(
    private readonly vault: InMemoryVault,
    readonly books: BookProgress[] = [],
    readonly hits: PassageHit[] = [],
  ) {}

  readonly readingNotes: { input: ReadingNotesInput; execute: boolean }[] = [];
  readonly summaries: { chapter: string; text: string; execute: boolean }[] =
    [];
  readonly structures: { input: StructureInput; execute: boolean }[] = [];
  readonly structureWarnings: string[] = [];
  readonly rawSources: RawSource[] = [];
  readonly conversions: { input: ConvertSourceInput; execute: boolean }[] = [];
  readonly extended: { input: ExtendConceptInput; execute: boolean }[] = [];
  readonly skippedMarks: SkippedMarkItem[] = [];
  readonly conceptWarnings: string[] = [];

  async listRaw(): Promise<RawSource[]> {
    return this.rawSources;
  }

  async convertRaw(
    input: ConvertSourceInput,
    execute: boolean,
  ): Promise<ConvertSourceResult> {
    this.conversions.push({ input: structuredClone(input), execute });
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
  }

  async readingProgress(book?: string): Promise<BookProgress[]> {
    return this.books.filter((b) => !book || b.folder === book);
  }

  async addReadingNotes(
    input: ReadingNotesInput,
    execute: boolean,
    versions?: Record<string, string>,
  ): Promise<ReadingNotesCheck> {
    this.readingNotes.push({ input: structuredClone(input), execute });
    if (execute && !versions)
      throw new VaultRefusedError('add_reading_notes: versions missing');
    const body = this.vault.notes.get(input.chapter)?.body ?? '';
    return {
      path: `3.Resources/Reading notes/${input.chapter.split('/').pop()}`,
      entries: input.notes.map((text) => ({
        text,
        quote: body.toLowerCase().includes(text.toLowerCase()),
      })),
      warnings: [],
      climbs: [],
      versions: { 'reading.md': `v${this.readingNotes.length}` },
      executed: execute,
    };
  }

  async writeSummary(
    chapter: string,
    text: string,
    execute: boolean,
  ): Promise<SummaryCheck> {
    this.summaries.push({ chapter, text, execute });
    return { warnings: [], executed: execute };
  }

  readonly guidelines: { input: GuidelineInput; execute: boolean }[] = [];

  async saveGuideline(
    input: GuidelineInput,
    execute: boolean,
  ): Promise<GuidelineCheck> {
    this.guidelines.push({ input: structuredClone(input), execute });
    return {
      path: `${input.folder}/${input.title}.md`,
      warnings: [],
      executed: execute,
    };
  }

  async writeStructure(
    input: StructureInput,
    execute: boolean,
    versions?: Record<string, string>,
  ): Promise<StructureCheck> {
    this.structures.push({ input: structuredClone(input), execute });
    if (execute && !versions)
      throw new VaultRefusedError('write_structure: versions missing');
    return {
      path: `3.Resources/Concepts/Structures/${input.book}.md`,
      warnings: [...this.structureWarnings],
      climbs: input.groups.flatMap((g) => g.concepts),
      versions: { 'structure.md': 'v1' },
      executed: execute,
    };
  }

  async findPassages(
    query: string,
    options: { within?: string; limit?: number } = {},
  ): Promise<PassageHit[]> {
    this.searches.push({ query, within: options.within });
    return this.hits
      .filter((h) => !options.within || h.note.startsWith(options.within))
      .slice(0, options.limit ?? 10);
  }

  async markedPassages(
    target: string,
    depth?: 'bold' | 'highlight',
  ): Promise<MarkedPassagesCheck> {
    const clean = target.replace(/\/+$/, '');
    const chapters = this.books.flatMap((b) =>
      b.folder === clean || b.index === clean
        ? b.chapters.filter((c) => c.state !== 'untouched')
        : b.chapters.filter((c) => c.path === clean),
    );
    const passages: MarkedPassageItem[] = [];
    for (const ch of chapters) {
      const note = this.vault.notes.get(ch.path);
      if (!note) continue;
      for (const m of extractMarks(note.body)) {
        if (m.kind !== 'bold' && m.kind !== 'highlight') continue;
        if (depth === 'highlight' && m.kind !== 'highlight') continue;
        passages.push({
          note: ch.path,
          chapter: ch.title,
          page: m.page ?? 1,
          quote: m.within ?? m.text,
          depth: m.kind,
          marked: [{ mark: m.kind, text: m.text }],
        });
      }
    }
    return { passages, skipped: [...this.skippedMarks] };
  }

  async createConcept(
    draft: ConceptDraft,
    execute: boolean,
  ): Promise<ConceptCheck> {
    const fold = (text: string) =>
      text
        .replace(/==|\*\*|__/g, '')
        .replace(/\s+/g, ' ')
        .toLowerCase();
    const path = `3.Resources/Concepts/${draft.title}.md`;
    const passages = draft.passages.map((p) => {
      const body = this.vault.notes.get(p.note)?.body;
      const found = !!body && fold(body).includes(fold(p.quote));
      return {
        note: p.note,
        quote: p.quote,
        pages: p.pages ?? null,
        found,
        problem: found ? null : 'not found in the note',
      };
    });
    if (passages.some((p) => !p.found)) {
      throw new VaultRefusedError(
        'create_concept refused: a quote was not found',
      );
    }
    const collisions = this.vault.notes.has(path) ? [path] : [];
    const executed = execute && !collisions.length;
    if (executed) {
      this.created.push(draft);
      this.vault.put(path, draft.summary, {
        rawRole: null,
        concept: {
          assertions: draft.assertions,
          buzzwords: draft.buzzwords,
          passages: draft.passages.map((p) => ({
            note: p.note,
            quote: p.quote,
            pages: p.pages ?? null,
            found: true,
          })),
          problems: [],
        },
      });
    }
    return {
      path,
      collisions,
      warnings: [...this.conceptWarnings],
      passages,
      executed,
    };
  }

  async extendConcept(
    input: ExtendConceptInput,
    execute: boolean,
    versions?: Record<string, string>,
  ): Promise<ExtendConceptCheck> {
    this.extended.push({ input: structuredClone(input), execute });
    if (execute && !versions)
      throw new VaultRefusedError('extend_concept: versions missing');
    return {
      path: input.note,
      warnings: [],
      climbs: [],
      versions: { [input.note]: `v${this.extended.length}` },
      executed: execute,
    };
  }
}
