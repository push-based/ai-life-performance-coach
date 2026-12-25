import {
  type BookProgress,
  type ConceptCheck,
  type ConvertSourceInput,
  type ConvertSourceResult,
  type ExtendConceptCheck,
  type ExtendConceptInput,
  type GuidelineCheck,
  type GuidelineInput,
  type Library,
  type MarkedPassagesCheck,
  type PassageHit,
  type RawSource,
  type ReadingNotesCheck,
  type ReadingNotesInput,
  type StructureCheck,
  type StructureInput,
  type SummaryCheck,
} from '@ai-coach/application';
import { type ConceptDraft } from '@ai-coach/domain';
import type { VaultClient } from '../client/vault-client.js';
import { translate } from '../shared/translate.js';
import { LibraryTools } from './tools.js';

export class McpLibrary implements Library {
  private readonly tools: LibraryTools;

  constructor(client: VaultClient) {
    this.tools = new LibraryTools(client);
  }

  async listRaw(): Promise<RawSource[]> {
    return this.tools.listRaw().catch(translate);
  }

  async convertRaw(
    input: ConvertSourceInput,
    execute: boolean,
  ): Promise<ConvertSourceResult> {
    return this.tools
      .convertRaw({
        path: input.path,
        ...(input.author ? { author: input.author } : {}),
        ...(input.title ? { title: input.title } : {}),
        ...(input.maxChars !== undefined ? { max_chars: input.maxChars } : {}),
        execute,
      })
      .catch(translate);
  }

  async readingProgress(book?: string): Promise<BookProgress[]> {
    const books = await this.tools
      .readingProgress(book ? { book } : {})
      .catch(translate);
    return books.map((b) => ({
      index: b.index,
      folder: b.index.replace(/\/[^/]+$/, ''),
      title: b.title,
      author: b.author,
      stage: b.stage,
      notes: b.steps.notes,
      concepts: b.steps.concepts,
      chapters: b.chapters.map(({ path, title, summary, state, concepts }) => ({
        path,
        title,
        summary,
        state,
        concepts,
      })),
    }));
  }

  async addReadingNotes(
    input: ReadingNotesInput,
    execute: boolean,
    versions?: Record<string, string>,
  ): Promise<ReadingNotesCheck> {
    const result = await this.tools
      .addReadingNotes({
        chapter: input.chapter,
        ...(input.page !== null ? { page: input.page } : {}),
        notes: input.notes,
        execute,
        ...(versions ? { versions } : {}),
      })
      .catch(translate);
    return {
      path: result.path,
      entries: result.entries,
      warnings: result.warnings,
      climbs: result.climbs.map((c) => c.path),
      versions: result.versions,
      executed: result.executed,
    };
  }

  async writeSummary(
    chapter: string,
    text: string,
    execute: boolean,
  ): Promise<SummaryCheck> {
    const result = await this.tools
      .writeSummary({ path: chapter, text, execute })
      .catch(translate);
    return { warnings: result.warnings, executed: result.executed };
  }

  async saveGuideline(
    input: GuidelineInput,
    execute: boolean,
  ): Promise<GuidelineCheck> {
    const result = await this.tools
      .saveGuideline({
        session_id: input.sessionId,
        note: input.note,
        title: input.title,
        folder: input.folder,
        execute,
      })
      .catch(translate);
    return {
      path: result.path,
      warnings: result.warnings,
      executed: result.executed,
    };
  }

  async writeStructure(
    input: StructureInput,
    execute: boolean,
    versions?: Record<string, string>,
  ): Promise<StructureCheck> {
    const result = await this.tools
      .writeStructure({
        book: input.book,
        groups: input.groups,
        builds_on: input.buildsOn,
        execute,
        ...(versions ? { versions } : {}),
      })
      .catch(translate);
    return {
      path: result.path,
      warnings: result.warnings,
      climbs: result.climbs.map((c) => c.path),
      versions: result.versions,
      executed: result.executed,
    };
  }

  async findPassages(
    query: string,
    options: { within?: string; limit?: number } = {},
  ): Promise<PassageHit[]> {
    const hits = await this.tools
      .findPassages({ query, ...options })
      .catch(translate);
    return hits.map(({ note, title, page, snippet }) => ({
      note,
      title,
      page,
      snippet,
    }));
  }

  async markedPassages(
    target: string,
    depth?: 'bold' | 'highlight',
  ): Promise<MarkedPassagesCheck> {
    return this.tools
      .markedPassages({ note: target, ...(depth ? { depth } : {}) })
      .catch(translate);
  }

  async createConcept(
    draft: ConceptDraft,
    execute: boolean,
  ): Promise<ConceptCheck> {
    const result = await this.tools
      .createConcept({
        title: draft.title,
        summary: draft.summary,
        core_assertions: draft.assertions,
        ...(draft.buzzwords.length
          ? { forbidden_buzzwords: draft.buzzwords }
          : {}),
        passages: draft.passages,
        ...(draft.fromNotes.length ? { from_notes: draft.fromNotes } : {}),
        execute,
      })
      .catch(translate);
    return {
      path: result.path,
      collisions: result.collisions,
      warnings: result.warnings,
      passages: result.passages.map((p) => ({
        note: p.note,
        quote: p.quote,
        pages: p.pages ?? null,
        found: p.found,
        problem: p.problem ?? null,
      })),
      executed: result.executed,
    };
  }

  async extendConcept(
    input: ExtendConceptInput,
    execute: boolean,
    versions?: Record<string, string>,
  ): Promise<ExtendConceptCheck> {
    const result = await this.tools
      .extendConcept({
        note: input.note,
        ...(input.passages?.length ? { passages: input.passages } : {}),
        ...(input.fromNotes?.length ? { from_notes: input.fromNotes } : {}),
        ...(input.coreAssertions?.length
          ? { core_assertions: input.coreAssertions }
          : {}),
        execute,
        ...(versions ? { versions } : {}),
      })
      .catch(translate);
    return {
      path: result.path,
      warnings: result.warnings,
      climbs: result.climbs.map((c) => c.path),
      versions: result.versions,
      executed: result.executed,
    };
  }
}
