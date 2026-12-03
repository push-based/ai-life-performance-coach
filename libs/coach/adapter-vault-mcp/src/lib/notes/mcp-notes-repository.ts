import {
  type BookChapter,
  type ClimbRebuild,
  type ConceptClimb,
  type DueReport,
  type NoteDetails,
  type NoteListing,
  type NotesRepository,
} from '@ai-coach/application';
import { isCoachingStyle, type ParaBucket } from '@ai-coach/domain';
import { z } from 'zod';
import type { VaultClient } from '../client/vault-client.js';
import { translate } from '../shared/translate.js';
import type { ReadNoteResult } from './schemas.js';
import { NotesTools } from './tools.js';

const ChapterFrontmatter = z.object({
  book: z.string(),
  part: z.string().optional(),
  chapter: z.number(),
  section: z.string().optional(),
  pages: z.string(),
});

function chapterOf(note: ReadNoteResult): BookChapter | null {
  if (note.rawRole !== 'chapter') return null;
  const parsed = ChapterFrontmatter.safeParse(note.frontmatter);
  if (!parsed.success) return null;
  const { book, part, chapter, section, pages } = parsed.data;
  return { book, part: part ?? null, chapter, section: section ?? null, pages };
}

function details(note: ReadNoteResult): NoteDetails {
  return {
    path: note.path,
    title: note.title,
    bucket: note.bucket,
    container: note.container,
    coachId: note.coachId,
    mastery: note.history.mastery,
    nextReview: note.history.nextReview,
    body: note.body,
    raw: note.raw,
    rawRole: note.rawRole,
    chapter: chapterOf(note),
    concept: note.concept
      ? {
          assertions: note.concept.coreAssertions,
          buzzwords: note.concept.forbiddenBuzzwords,
          passages: note.concept.passages.map((p) => ({
            quote: p.quote,
            note: p.note,
            pages: p.pages ?? null,
            found: p.found,
          })),
          problems: note.concept.problems,
        }
      : null,
    style: isCoachingStyle(note.frontmatter['style'])
      ? note.frontmatter['style']
      : null,
    sessions: note.history.entries.map((e) => ({
      sessionId: e.session_id,
      tier: e.tier,
      date: e.date,
      verdict: e.verdict,
      gaps: e.gaps,
      nextReview: e.next_review,
      ...(e.style ? { style: e.style } : {}),
    })),
  };
}

export class McpNotesRepository implements NotesRepository {
  private readonly tools: NotesTools;

  constructor(client: VaultClient) {
    this.tools = new NotesTools(client);
  }

  async listNotes(
    filter: { bucket?: ParaBucket | 'out_of_place' } = {},
  ): Promise<NoteListing> {
    const result = await this.tools.listNotes(filter).catch(translate);
    return {
      counts: result.counts,
      notes: result.notes,
      invalidSessions: result.invalidSessions,
    };
  }

  async rebuildClimb(
    execute: boolean,
    versions?: Record<string, string>,
  ): Promise<ClimbRebuild> {
    const result = await this.tools
      .rebuildClimb({ execute, ...(versions ? { versions } : {}) })
      .catch(translate);
    return {
      climbs: result.climbs.map((c) => c.path),
      versions: result.versions,
      executed: result.executed,
    };
  }

  async climb(note?: string): Promise<ConceptClimb[]> {
    return this.tools
      .climb(note === undefined ? {} : { note })
      .catch(translate);
  }

  async readNote(path: string): Promise<NoteDetails> {
    return details(await this.tools.readNote(path).catch(translate));
  }

  async dueForReview(today: string): Promise<DueReport> {
    return this.tools.dueForReview({ today }).catch(translate);
  }
}
