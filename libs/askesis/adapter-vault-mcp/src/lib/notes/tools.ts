import type { VaultClient } from '../client/vault-client.js';
import { type BucketFilter, type ParaBucket } from '../shared/schemas.js';
import {
  ClimbResult,
  DueForReviewResult,
  ListNotesResult,
  ReadNoteResult,
  RebuildClimbResult,
  SearchResult,
  VaultGraphResult,
} from './schemas.js';

export class NotesTools {
  constructor(private readonly client: VaultClient) {}

  listNotes(
    args: { bucket?: BucketFilter; container?: string } = {},
  ): Promise<ListNotesResult> {
    return this.client.call('list_notes', args, ListNotesResult);
  }

  readNote(path: string): Promise<ReadNoteResult> {
    return this.client.call('read_note', { path }, ReadNoteResult);
  }

  search(args: {
    query: string;
    bucket?: ParaBucket;
    limit?: number;
  }): Promise<SearchResult> {
    return this.client.call('search', args, SearchResult);
  }

  vaultGraph(args: { bucket?: ParaBucket } = {}): Promise<VaultGraphResult> {
    return this.client.call('vault_graph', args, VaultGraphResult);
  }

  dueForReview(args: { today?: string } = {}): Promise<DueForReviewResult> {
    return this.client.call('due_for_review', args, DueForReviewResult);
  }

  rebuildClimb(args: {
    execute?: boolean;
    versions?: Record<string, string>;
  }): Promise<RebuildClimbResult> {
    return this.client.call('rebuild_climb', args, RebuildClimbResult);
  }

  climb(args: { note?: string } = {}): Promise<ClimbResult> {
    return this.client.call('climb', args, ClimbResult);
  }
}
