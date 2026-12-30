import type { VaultClient } from '../client/vault-client.js';
import { WriteStructureResult } from '../shared/schemas.js';
import {
  ConvertRawResult,
  CreateConceptResult,
  ExtendConceptResult,
  FindPassagesResult,
  ListRawResult,
  MarkedPassagesResult,
  ReadingNotesResult,
  ReadingProgressResult,
  SaveGuidelineResult,
  WriteSummaryResult,
} from './schemas.js';

export class LibraryTools {
  constructor(private readonly client: VaultClient) {}

  addReadingNotes(args: {
    chapter: string;
    page?: number;
    notes: string[];
    execute?: boolean;
    versions?: Record<string, string>;
  }): Promise<ReadingNotesResult> {
    return this.client.call('add_reading_notes', args, ReadingNotesResult);
  }

  writeSummary(args: {
    path: string;
    text: string;
    page?: number;
    execute?: boolean;
  }): Promise<WriteSummaryResult> {
    return this.client.call('write_summary', args, WriteSummaryResult);
  }

  saveGuideline(args: {
    session_id: string;
    note?: string;
    title: string;
    folder: string;
    execute?: boolean;
  }): Promise<SaveGuidelineResult> {
    return this.client.call('save_guideline', args, SaveGuidelineResult);
  }

  writeStructure(args: {
    book: string;
    groups: { name: string; concepts: string[] }[];
    builds_on?: { from: string; to: string }[];
    execute?: boolean;
    versions?: Record<string, string>;
  }): Promise<WriteStructureResult> {
    return this.client.call('write_structure', args, WriteStructureResult);
  }

  listRaw(): Promise<ListRawResult> {
    return this.client.call('list_raw', {}, ListRawResult);
  }

  convertRaw(args: {
    path: string;
    author?: string;
    title?: string;
    max_chars?: number;
    execute?: boolean;
  }): Promise<ConvertRawResult> {
    return this.client.call('convert_raw', args, ConvertRawResult);
  }

  readingProgress(
    args: { book?: string; chapters?: boolean } = {},
  ): Promise<ReadingProgressResult> {
    return this.client.call('reading_progress', args, ReadingProgressResult);
  }

  findPassages(args: {
    query: string;
    within?: string;
    limit?: number;
  }): Promise<FindPassagesResult> {
    return this.client.call('find_passages', args, FindPassagesResult);
  }

  markedPassages(args: {
    note: string;
    depth?: 'bold' | 'highlight';
  }): Promise<MarkedPassagesResult> {
    return this.client.call('marked_passages', args, MarkedPassagesResult);
  }

  createConcept(args: {
    title: string;
    summary: string;
    core_assertions: string[];
    forbidden_buzzwords?: string[];
    passages: { note: string; quote: string; pages?: string }[];
    from_notes?: string[];
    folder?: string;
    execute?: boolean;
  }): Promise<CreateConceptResult> {
    return this.client.call('create_concept', args, CreateConceptResult);
  }

  extendConcept(args: {
    note: string;
    passages?: { note: string; quote: string; pages?: string }[];
    from_notes?: string[];
    core_assertions?: string[];
    execute?: boolean;
    versions?: Record<string, string>;
  }): Promise<ExtendConceptResult> {
    return this.client.call('extend_concept', args, ExtendConceptResult);
  }
}
