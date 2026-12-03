import {
  TEACH_STYLES,
  type CoachingStyle,
  type Note,
  type Passage,
  type SparringRules,
  type Tier2Outcome,
} from '@ai-coach/domain';
import { NotFoundError } from './errors.js';
import type { StyleClassifier } from '../ports/models.js';
import type {
  ConceptClimb,
  NoteDetails,
  NotesRepository,
} from '../ports/vault.js';

export function tier2History(note: NoteDetails): Tier2Outcome[] {
  return note.sessions
    .filter((s) => s.tier === 2)
    .map((s) => ({ verdict: s.verdict, gaps: s.gaps.length }));
}

export const JUDGE_FAILED =
  'The judge failed the latest round on this concept: spar it and pass again before teaching';

export function needsTwoStyles(styles: readonly CoachingStyle[]): string {
  const passed = styles.length
    ? `passed so far in ${styles.join(', ')}`
    : 'none passed so far';
  return `Teach needs spaced passes in ${TEACH_STYLES} different styles (${passed}): spar it again after a gap, and coach spar picks the other style`;
}

export function teachGate(climb: ConceptClimb): ConceptClimb['teach'] {
  if (!climb.teach.ok) return climb.teach;
  if (climb.spacedStyles.length >= TEACH_STYLES) return climb.teach;
  return { ok: false, reason: needsTwoStyles(climb.spacedStyles) };
}

export function judgeFailedLatest(note: NoteDetails): boolean {
  const latest = note.sessions.at(-1);
  return latest?.tier === 2 && latest.verdict === 'fail';
}

export async function resourcesByCoachId(
  notes: NotesRepository,
): Promise<Map<string, string>> {
  const { notes: resources } = await notes.listNotes({ bucket: 'resources' });
  return new Map(
    resources
      .filter((n) => n.coachId)
      .map((n) => [n.coachId!, n.path] as const),
  );
}

export async function resolveStyle(
  note: NoteDetails,
  rules: SparringRules,
  classifier: StyleClassifier,
  explicit?: CoachingStyle,
): Promise<CoachingStyle> {
  if (explicit) return explicit;
  if (note.style) return note.style;
  if (rules.style !== 'auto') return rules.style;
  return classifier.classify({ title: note.title, body: note.body }, rules);
}

export interface Reference {
  note: Note;
  text: string;
  assertions: string[];
  buzzwords: string[];
  passages: Passage[];
  sources: string[];
}

function firstPage(pages: string | null): number | null {
  const match = pages ? /\d+/.exec(pages) : null;
  return match ? Number(match[0]) : null;
}

export function referenceOf(note: NoteDetails): Reference {
  if (!note.concept) {
    return {
      note: { title: note.title, body: note.body },
      text: note.body,
      assertions: [],
      buzzwords: [],
      passages: [],
      sources: [],
    };
  }
  const found = note.concept.passages.filter((p) => p.found);
  const passages = found.map((p) => ({
    text: p.quote,
    page: firstPage(p.pages),
  }));
  const text = [
    ...note.concept.assertions,
    ...passages.map((p) => p.text),
    note.body,
  ].join('\n\n');
  return {
    note: { title: note.title, body: text },
    text,
    assertions: note.concept.assertions,
    buzzwords: note.concept.buzzwords,
    passages,
    sources: [...new Set(found.map((p) => p.note))],
  };
}

export async function notePath(
  notes: NotesRepository,
  ref: string,
): Promise<string> {
  if (ref.endsWith('.md')) return ref;
  const { notes: resources } = await notes.listNotes({ bucket: 'resources' });
  const title = ref.trim().toLowerCase();
  const matches = resources.filter(
    (n) => n.coachId === ref || n.title.toLowerCase() === title,
  );
  if (!matches.length)
    throw new NotFoundError(`No Resources note matches "${ref}"`);
  if (matches.length > 1) {
    throw new NotFoundError(
      `"${ref}" matches ${matches.length} notes, give its path: ${matches.map((n) => n.path).join(', ')}`,
    );
  }
  return matches[0]!.path;
}
